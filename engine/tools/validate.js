#!/usr/bin/env node
/* Validate data lectures before they reach the app.
   Usage:
     node tools/validate.js                       checks every course in courses/ and the template
     node tools/validate.js courses/geology       checks one course folder (or a course.json)
     node tools/validate.js templates/lecture     checks one lecture folder
   Exit code 1 if any error is found. Warnings never fail the run. */
"use strict";
const fs = require("fs");
const path = require("path");
const lib = require("../lib/lecture-lib.js");
const words = require("./wordcheck.js");
const root = path.resolve(__dirname, "..");

let errors = 0, warnings = 0;
const seenIds = {};

function readJSON(p) {
  try { return JSON.parse(fs.readFileSync(p, "utf8")); }
  catch (e) { return { __error: e.message }; }
}
function report(label, res) {
  const bad = res.errors.length, warn = res.warnings.length;
  errors += bad; warnings += warn;
  console.log((bad ? "✗ " : "✓ ") + label + (bad ? "  (" + bad + " error" + (bad > 1 ? "s" : "") + ")" : "") + (warn ? "  [" + warn + " warning" + (warn > 1 ? "s" : "") + "]" : ""));
  res.errors.forEach(m => console.log("    ERROR   " + m));
  res.warnings.forEach(m => console.log("    warning " + m));
}
function checkLecture(dir, courseKey) {
  const lp = path.join(dir, "lecture.json"), sp = path.join(dir, "steps.md");
  const label = path.relative(root, dir) || ".";
  if (!fs.existsSync(lp) || !fs.existsSync(sp)) {
    report(label, { errors: ["needs both lecture.json and steps.md in this folder."], warnings: [] }); return;
  }
  const L = readJSON(lp);
  if (L.__error) { report(label, { errors: ["lecture.json is not valid JSON: " + L.__error], warnings: [] }); return; }
  const res = lib.validate(L, fs.readFileSync(sp, "utf8"));
  /* ids must be unique across one course */
  if (courseKey) {
    const bag = seenIds[courseKey] = seenIds[courseKey] || { lectures: {}, questions: {} };
    const id = L.id || "t" + L.num;
    if (bag.lectures[id]) res.errors.push('lecture id "' + id + '" is already used by ' + bag.lectures[id]);
    bag.lectures[id] = label;
    (L.questions || []).forEach(q => {
      if (!q || !q.id) return;
      if (bag.questions[q.id]) res.errors.push('question id "' + q.id + '" is already used in ' + bag.questions[q.id]);
      else bag.questions[q.id] = label;
    });
  }
  report(label, res);
  return L;
}
/* Rule: every word a student reads in a question, an option, a drill or a flashcard is explained on tap
   (lib/wordhelp.js). A word must be a vocabulary term, in the lecture's "explain" list, in lib/words.js,
   or everyday English (the shared list in tools/wordcheck.js, or "plain" in lib/words.js).
   Errors once lib/words.js exists; until then only warnings. */
function checkWords(lectures) {
  const W = words.loadWords(root), dict = words.buildDict(lectures, W);
  let n = 0;
  lectures.forEach((L) => {
    const miss = words.uncovered(L, dict, W);
    if (!miss.length) return;
    n += miss.length;
    const id = L.id || "t" + L.num;
    if (!W) {
      report("words " + id, { errors: [], warnings: [miss.length + " word(s) have no explanation yet, e.g. " + miss.slice(0, 12).join(", ") + ". Create lib/words.js to turn this into a rule."] });
      return;
    }
    report("words " + id, { errors: ["no explanation for: " + miss.join(", ") + '. Add each to lib/words.js under "' + id + '" (or "plain" if it is everyday English).'], warnings: [] });
  });
  if (!n) console.log("✓ every word in questions, drills and flashcards has an explanation");
}
function checkCourse(file) {
  const C = readJSON(file), base = path.dirname(file);
  console.log("\nCourse: " + path.relative(root, file));
  if (C.__error) { errors++; console.log("✗ course.json is not valid JSON: " + C.__error); return; }
  if (!Array.isArray(C.lectures)) { errors++; console.log('✗ "lectures" must be a list of folder paths.'); return; }
  if (!C.lectures.length) console.log("  (no data lectures listed yet)");
  const Ls = C.lectures.map(p => checkLecture(path.join(base, p), file)).filter(L => L && !L.__error);
  /* tick-all drills live in one course file: their questions and options count for their lecture */
  const tk = C.tickall && readJSON(path.join(base, C.tickall));
  if (Array.isArray(tk)) tk.forEach((k) => {
    const L = Ls.find((x) => (x.id || "t" + x.num) === k.t);
    if (L) (L._extra = L._extra || []).push(k.q, ...(k.right || []), ...(k.wrong || []), k.why);
  });
  if (Ls.length) checkWords(Ls);
}

const args = process.argv.slice(2);
if (!args.length) {
  const cdir = path.join(root, "courses");
  if (fs.existsSync(cdir)) fs.readdirSync(cdir).forEach(d => {
    const f = path.join(cdir, d, "course.json");
    if (fs.existsSync(f)) checkCourse(f);
  });
  console.log("\nTemplate");
  checkLecture(path.join(root, "templates", "lecture"));
} else {
  args.forEach(a => {
    const p = path.resolve(a);
    if (fs.existsSync(p) && fs.statSync(p).isFile() && /course\.json$/.test(p)) checkCourse(p);
    else if (fs.existsSync(path.join(p, "course.json"))) checkCourse(path.join(p, "course.json"));
    else checkLecture(p);
  });
}
console.log("\n" + (errors ? "FAILED: " + errors + " error(s)" : "OK: no errors") + (warnings ? ", " + warnings + " warning(s)" : ""));
process.exit(errors ? 1 : 0);
