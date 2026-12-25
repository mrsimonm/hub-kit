#!/usr/bin/env node
/* Checks Exam mode content (format: hub-kit/EXAMMODE.md).
   Usage: node exammode-check.js <courses/x/exammode folder> [u01.json ...] */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const dir = path.resolve(process.argv[2] || "."), only = process.argv.slice(3);
const course = path.dirname(dir), root = path.resolve(course, "..", "..");
let bad = 0, warn = 0;
const err = (w, m) => { bad++; console.log("  ERROR   " + w + ": " + m); };
const wrn = (w, m) => { warn++; console.log("  warning " + w + ": " + m); };
const strip = (s) => String(s == null ? "" : s).replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
const count = (s) => strip(s).split(/\s+/).filter(Boolean).length;
const isS = (x) => typeof x === "string" && x.trim() !== "";
const uniq = (a) => new Set(a.map((x) => String(x).toLowerCase().trim())).size === a.length;

/* the words the hub already explains: data lectures, old JS topics, lib/words.js */
const local = path.join(root, "tools", "wordcheck.js");
const WC = require(fs.existsSync(local) ? local : path.join(__dirname, "wordcheck.js"));
function known() {
  const Ls = [];
  try { (JSON.parse(fs.readFileSync(path.join(course, "course.json"), "utf8")).lectures || []).forEach((p) => Ls.push(JSON.parse(fs.readFileSync(path.join(course, p, "lecture.json"), "utf8")))); } catch (e) {}
  const td = path.join(root, "topics");
  if (fs.existsSync(td)) {
    const by = {}, win = { GEO: { byId: by, register: (t) => { by[t.id] = t; } } };
    win.window = win; win.document = { getElementById: () => null, createElement: () => ({}) }; vm.createContext(win);
    fs.readdirSync(td).filter((f) => /^t\d+\.js$/.test(f)).forEach((f) => { try { vm.runInContext(fs.readFileSync(path.join(td, f), "utf8"), win); } catch (e) {} });
    Object.keys(by).forEach((k) => Ls.push({ vocab: by[k].VOC || [], explain: by[k].EXPL || {} }));
  }
  return Ls;
}
/* more everyday words that need no explanation in Exam mode */
const EVERYDAY = new Set(("finally finished gaining gain gains profit sentence spend spends spent spending actually afterwards again ago alone already anywhere apart arrive arrives asked asks away backwards badly basic belong belongs better bigger biggest bite bites bits blank borrow bring brings brought build builds built busy buy careful carefully catch catches caught cheap choose chooses chosen clean clever clue coat comes copy copies cover covers crowd cut cuts daily describe describes direct directly dress drink drinks drop drops dry earn earned easier easiest empty enemy enemies everyone exam exams explain extra eye eyes fact facts faster favourite feet fight finger fingers finish finishes fits flap flaps fold folded follow forward forwards gap gaps gently giant glue goal grab grabs guard guards guess habit half hang hangs hates heavy helper helpers hide hides hold holds hungry hurry idea ideas job jobs jump jumps keep keeper kind knife ladder lazy leak leaks leave leaves lends letter letters lie list lists loses lucky luck machine makes meal meals messy missing mix mixes nearly neighbour neighbours nobody noise obvious order orders owner owners paddle pair pairs partner partners picture pictures piece place places plan player playing practise prepare prepares puzzle question questions quick quickly quite reason reasons refuse remember repeat repeats replace right round row rows rush safe safely sells sentence sentences share shares shop sorted sort sorts spare speaks split splits stand stands steal steals step steps stick sticks strange sweet swim swims swimming tail tap taps teacher tells tidy tiny together tongue tool tools topic true trick tricky truly twins useful usually visit wait waits wake wakes walk walks wash waste watch wear wears whole wins wrap wraps wrong").split(" "));
const LECTURES = known(), WORDS = WC.loadWords(root);

function texts(it) {
  switch (it.t) {
    case "sort": return [it.q, it.why, ...it.bins, ...it.items.map((x) => x[0])];
    case "order": return [it.q, it.why, ...it.items];
    case "match": return [it.q, it.why, ...it.pairs.flat()];
    case "pick": return [it.q, it.why, it.a, ...it.w];
    case "lie": return [it.q, it.why, it.lie, ...it.true];
    case "fill": return [it.q.replace(/[{}]/g, " "), it.why, ...it.extra];
    case "label": return [it.q, it.why, ...it.spots.map((x) => x[0])];
    case "type": return [it.q, it.why, it.a, it.hint];
  }
  return [];
}
function checkItem(it, w, U) {
  if (!it || typeof it !== "object") return err(w, "not an object");
  const n = (a, lo, hi, what) => { if (!Array.isArray(a) || a.length < lo || a.length > hi) { err(w, what + " needs " + lo + " to " + hi + " entries"); return false; } return true; };
  if (it.art && !(U.art && U.art[it.art])) err(w, 'art "' + it.art + '" is not in this unit');
  if (it.t !== "learn" && !isS(it.q)) return err(w, "q is missing");
  switch (it.t) {
    case "learn":
      if (!isS(it.h)) err(w, "h is missing");
      if (it.pts) { if (n(it.pts, 1, 3, "pts")) it.pts.forEach((p) => { if (!Array.isArray(p) || p.length !== 2) err(w, "each pts entry is [name, line]"); }); }
      else if (!isS(it.b)) err(w, "b or pts is missing");
      { const c = count(it.b) + (it.pts || []).reduce((a, p) => a + count(p.join(" ")), 0); if (c > 60) err(w, "card has " + c + " words, split it"); else if (c > 48) wrn(w, "card has " + c + " words"); }
      return;
    case "sort":
      if (!n(it.bins, 2, 3, "bins") || !n(it.items, 4, 8, "items")) return;
      it.items.forEach((x) => { if (!Array.isArray(x) || !isS(x[0]) || !(x[1] >= 0 && x[1] < it.bins.length)) err(w, "bad item " + JSON.stringify(x)); });
      it.bins.forEach((b, i) => { if (!it.items.some((x) => x[1] === i)) err(w, 'nothing belongs in "' + b + '"'); });
      if (!uniq(it.items.map((x) => x[0]))) err(w, "duplicate items"); break;
    case "order": if (!n(it.items, 3, 7, "items")) return; if (!uniq(it.items)) err(w, "duplicate items"); break;
    case "match": if (!n(it.pairs, 3, 5, "pairs")) return;
      if (it.pairs.some((p) => !Array.isArray(p) || p.length !== 2 || !isS(p[0]) || !isS(p[1]))) return err(w, "each pair is [left, right]");
      if (!uniq(it.pairs.map((p) => p[0])) || !uniq(it.pairs.map((p) => p[1]))) err(w, "pairs are not unique"); break;
    case "pick": if (!isS(it.a) || !n(it.w, 2, 3, "w")) return isS(it.a) || err(w, "a is missing");
      if (!uniq([it.a, ...it.w])) err(w, "duplicate options");
      if (it.a.length > 1.6 * Math.max(...it.w.map((x) => x.length)) && it.a.length > 25) wrn(w, "the right answer is much longer than the others"); break;
    case "lie": if (!n(it.true, 2, 3, "true")) return; if (!isS(it.lie) || !isS(it.why)) return err(w, "lie and why are needed"); break;
    case "fill": { const g = it.q.match(/\{[^{}]+\}/g) || []; if (g.length < 1 || g.length > 4) return err(w, "q needs 1 to 4 {gaps}"); if (!n(it.extra, 1, 3, "extra")) return;
      if (!uniq(g.map((x) => x.slice(1, -1)).concat(it.extra))) err(w, "duplicate words in the bank"); break; }
    case "label": if (!it.art) return err(w, "art is missing"); if (!n(it.spots, 2, 6, "spots")) return;
      it.spots.forEach((s) => { if (!isS(s[0]) || !(s[1] >= 0 && s[1] <= 100 && s[2] >= 0 && s[2] <= 100)) err(w, "bad spot " + JSON.stringify(s)); });
      { const plain = strip(String(U.art[it.art]).replace(/<title>.*?<\/title>/g, "")).toLowerCase(); it.spots.forEach((s) => { if (plain.includes(String(s[0]).toLowerCase())) err(w, 'the drawing shows the answer "' + s[0] + '"'); }); } break;
    case "type": if (!isS(it.a)) return err(w, "a is missing"); if (count(it.a) > 3) wrn(w, "long answer to type: " + it.a);
      if (strip(it.q).toLowerCase().includes(it.a.toLowerCase())) err(w, "the question contains the answer"); break;
    default: return err(w, "unknown type " + it.t);
  }
}
const idx = path.join(dir, "index.json");
let files = only;
if (!files.length) {
  try { const I = JSON.parse(fs.readFileSync(idx, "utf8")); files = I.units; if (!isS(I.title) || !Array.isArray(files)) err("index.json", "needs title and units"); } catch (e) { err("index.json", e.message); files = []; }
}
const totals = {}; let cards = 0, tasks = 0, lessons = 0;
files.forEach((f) => {
  let U; try { U = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); } catch (e) { return err(f, e.message); }
  if (U.id + ".json" !== f) err(f, "id must match the file name");
  ["title", "big"].forEach((k) => { if (!isS(U[k])) err(f, k + " is missing"); });
  Object.keys(U.art || {}).forEach((k) => { const s = U.art[k]; if (!/^<svg[^>]*viewBox=/.test(s)) err(f, "art " + k + " must be an svg with a viewBox"); if (/<script|href=|url\(|on\w+=|#[0-9a-f]{3,6}\b/i.test(s)) err(f, "art " + k + ": no scripts, links or fixed colours"); });
  const Ls = U.lessons || []; if (Ls.length < 2 || Ls.length > 11) err(f, "needs 2 to 11 lessons"); if (!uniq(Ls.map((l) => l.id))) err(f, "lesson ids repeat");
  if (!Ls.length || !Ls[Ls.length - 1].check) err(f, 'the last lesson needs "check": true');
  const extra = [];
  Ls.forEach((l) => {
    const w = f + " " + l.id, items = l.items || []; lessons++;
    if (!isS(l.title)) err(w, "title is missing"); if (!l.check && !isS(l.src)) err(w, "src is missing");
    if (items.length < 3 || items.length > 12) err(w, "needs 3 to 12 items, has " + items.length);
    items.forEach((it, i) => {
      const before = bad; checkItem(it, w + " #" + (i + 1) + " " + (it && it.t), U); if (!it || bad > before) return;
      totals[it.t] = (totals[it.t] || 0) + 1; if (it.t === "learn") cards++; else { tasks++; texts(it).forEach((t) => t && extra.push(strip(t))); }
      if (it.t === "learn") { if (l.check) err(w, "no cards in a check"); if (!items[i + 1] || items[i + 1].t === "learn") err(w, "card #" + (i + 1) + " must be followed by an activity"); }
      if (/[—–] |\p{Extended_Pictographic}/u.test(JSON.stringify(it).replace(/[™®©↔]/g, ""))) wrn(w, "#" + (i + 1) + ": no emoji, and no dash as punctuation");
    });
    if (l.check && items.filter((x) => x.t === "type").length < 3) err(w, "a unit check needs at least 3 type items");
  });
  const L = { vocab: [], explain: U.words || {}, _extra: extra }, miss = WC.uncovered(L, WC.buildDict(LECTURES.concat([L]), WORDS), WORDS).filter((x) => !EVERYDAY.has(x));
  if (miss.length) err(f, 'no explanation for: ' + miss.join(", ") + '. Add each to "words" in this unit.');
});
/* the study path ("fast" in index.json): every reference must exist */
if (!only.length) {
  let I = {}; try { I = JSON.parse(fs.readFileSync(idx, "utf8")); } catch (e) {}
  const F = I.fast, U = {}; files.forEach((f) => { try { const u = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); U[u.id] = u; } catch (e) {} });
  if (F) {
    const W = "index.json fast", seen = {}, ids = {}, get = (k) => { const [u, l] = String(k).split("-"); return U[u] && U[u].lessons.find((x) => x.id === l); };
    if (!Array.isArray(F.chapters) || !F.chapters.length || !Array.isArray(F.checks) || !F.checks.length) err(W, "needs chapters and checks");
    (F.chapters || []).forEach((c) => {
      if (!isS(c.id) || !isS(c.title) || ids[c.id]) err(W, "a chapter needs its own id and a title: " + c.id); ids[c.id] = 1;
      (c.steps || []).forEach((x) => { const l = get(x[0]); if (!l) err(W, "no lesson " + x[0]); else if (l.check) err(W, x[0] + " is a unit check: it also asks what the path leaves out"); if (seen[x[0]]) err(W, x[0] + " is there twice"); seen[x[0]] = 1; if (!isS(x[1])) err(W, x[0] + " needs a reason"); });
    });
    (F.memo || []).forEach((m) => (m.from || []).forEach((k) => { const l = get(k), it = l && l.items[+String(k).split("-")[2]]; if (!it || !(it.t === "order" || it.t === "match" || it.t === "learn" && it.pts)) err(W, "memo " + m.id + ": " + k + " is not an order, a match or a card with pts"); }));
    (F.checks || []).forEach((c) => { if (!isS(c.id) || !isS(c.title) || !(c.n > 0) || !(c.pass > 0)) err(W, "a check needs id, title, n and pass"); (c.units || []).forEach((u) => { if (!U[u]) err(W, "check " + c.id + ": no unit " + u); }); if (c.tick ? !F.tick : !Array.isArray(c.kinds)) err(W, "check " + c.id + " needs kinds, or tick with fast.tick"); });
    if (F.tick) { try { JSON.parse(fs.readFileSync(path.join(dir, F.tick.file), "utf8")).forEach((q) => { if (!U[F.tick.units[q.t]]) err(W, "tick: no unit for " + q.t); }); } catch (e) { err(W, "tick: " + e.message); } }
    console.log("Study path: " + Object.keys(seen).length + " lessons in " + F.chapters.length + " parts");
  }
}
console.log(files.length + " unit(s), " + lessons + " lessons, " + cards + " cards, " + tasks + " activities " + JSON.stringify(totals));
console.log(bad ? "FAILED: " + bad + " error(s), " + warn + " warning(s)" : "OK" + (warn ? ", " + warn + " warning(s)" : ""));
process.exit(bad ? 1 : 0);
