#!/usr/bin/env node
/* Hub Kit build: copies the shared hub shell (hub-kit/shell/) into a family hub and fills in its own values.

   node tools/build.js <hubDir>          build one hub (e.g. ../margo-hub), then run its `tools/hub.js sync`
   node tools/build.js all               build every hub listed in hubs.json
   node tools/build.js <hubDir|all> --check [--diff]
                                         report which shell files would change (and show the diff); writes nothing

   Each hub needs hub.json (name, short, prefix, ...) and subjects.json next to its index.html.
   Placeholders like {{HUB_NAME}} in shell files are filled from hub.json. Lists generated from
   subjects.json (between HUB:BEGIN / HUB:END markers) are left to the hub's own `tools/hub.js sync`. */
"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const { translate } = require("./translate.js");
const KIT = path.resolve(__dirname, "..");
const SHELL = path.join(KIT, "shell");
const HEADER = "Generated from hub-kit/shell, edit there (then run: node ~/Projects/hub-kit/tools/build.js all).";
const TEXT_EXT = new Set([".js", ".html", ".webmanifest", ".json", ".rules", ".md", ""]);
const BAD_CHARS = /["<>\\`]/;

function walk(dir, base = dir, out = []) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((ent) => {
    if (ent.name === ".DS_Store" || /\.(orig|rej|bak)$|~$/.test(ent.name)) return; // skip editor/patch leftovers
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, base, out);
    else if (ent.isFile()) out.push(path.relative(base, full).split(path.sep).join("/"));
  });
  return out.sort();
}

function readJson(p) {
  try { return JSON.parse(fs.readFileSync(p, "utf8")); }
  catch (e) { throw new Error("Cannot read " + p + ": " + e.message); }
}

function placeholders(hub) {
  const need = ["id", "name", "short", "prefix", "description", "tagline", "school"];
  need.forEach((k) => {
    if (typeof hub[k] !== "string" || !hub[k]) throw new Error('hub.json is missing "' + k + '"');
    if (BAD_CHARS.test(hub[k])) throw new Error('hub.json "' + k + '" must not contain " < > \\ or `');
  });
  if (!/^[a-z][A-Za-z0-9]*$/.test(hub.prefix)) throw new Error('hub.json "prefix" must look like "studyHub"');
  if (!/^[a-z0-9-]+$/.test(hub.id)) throw new Error('hub.json "id" must look like "study-hub"');
  const colors = hub.colors || {};
  return {
    HUB_NAME: hub.name,
    HUB_SHORT: hub.short,
    PREFIX: hub.prefix,
    ID: hub.id,
    DESCRIPTION: hub.description,
    TAGLINE: hub.tagline,
    SCHOOL: hub.school,
    BG_COLOR: colors.background || "#10161A",
    THEME_COLOR: colors.theme || colors.background || "#10161A",
    LANG: hub.lang || "",
    EXP_HASH: /^[0-9a-f]{64}$/.test(hub.experimentalHash || "") ? hub.experimentalHash : ""
  };
}

function fill(text, vals, rel) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (!(k in vals)) throw new Error("Unknown placeholder " + m + " in shell/" + rel);
    return vals[k];
  });
}

/* Put the "generated" note on the first line (after a shebang or doctype), in the file's own comment style. */
function addHeader(text, rel) {
  const ext = path.extname(rel);
  let note;
  if (ext === ".js") note = "/* " + HEADER + " */";
  else if (ext === ".html") note = "<!-- " + HEADER + " -->";
  else if (ext === ".rules") note = "// " + HEADER;
  else if (rel === ".gitignore") note = "# " + HEADER;
  else return text; // JSON and empty marker files cannot hold a comment
  const lines = text.split("\n");
  const at = (lines[0].startsWith("#!") || /^<!doctype/i.test(lines[0])) ? 1 : 0;
  lines.splice(at, 0, note);
  return lines.join("\n");
}

/* For --check: keep the hub's current generated lists and cache version, so only real shell changes show. */
function keepGenerated(fresh, current) {
  const re = /(\/\* HUB:BEGIN \*\/|<!-- HUB:BEGIN -->)[\s\S]*?(\/\* HUB:END \*\/|<!-- HUB:END -->)/g;
  const blocks = current.match(re) || [];
  let i = 0;
  let out = fresh.replace(re, (m) => (i < blocks.length ? blocks[i++] : m));
  const v = /^const V = "[^"]*";/m.exec(current);
  if (v) out = out.replace(/^const V = "[^"]*";/m, v[0]);
  return out;
}

function render(rel, vals) {
  const src = path.join(SHELL, rel);
  if (!TEXT_EXT.has(path.extname(rel))) return fs.readFileSync(src); // icons: copied as they are
  let text = fill(fs.readFileSync(src, "utf8"), vals, rel);
  if (!rel.startsWith("tools/")) text = translate(text, rel, vals.LANG); // only hubs with "lang"
  return Buffer.from(addHeader(text, rel), "utf8");
}

function buildHub(hubDir, opts) {
  const dir = path.resolve(hubDir);
  const label = path.basename(dir);
  ["hub.json", "subjects.json"].forEach((f) => {
    if (!fs.existsSync(path.join(dir, f))) throw new Error(label + ": missing " + f);
  });
  const vals = placeholders(readJson(path.join(dir, "hub.json")));
  readJson(path.join(dir, "subjects.json"));

  const changed = [];
  walk(SHELL).forEach((rel) => {
    const dest = path.join(dir, rel);
    const exists = fs.existsSync(dest);
    let want = render(rel, vals);
    const have = exists ? fs.readFileSync(dest) : null;
    if (opts.check && have && TEXT_EXT.has(path.extname(rel))) {
      want = Buffer.from(keepGenerated(want.toString("utf8"), have.toString("utf8")), "utf8");
    }
    if (have && have.equals(want)) return;
    changed.push(rel);
    if (opts.check) {
      if (opts.diff) showDiff(rel, have, want);
      return;
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, want);
    if (rel.startsWith("tools/")) fs.chmodSync(dest, 0o755);
  });

  if (opts.check) {
    console.log((changed.length ? "⚠ " : "✓ ") + label + ": " + (changed.length
      ? changed.length + " shell file(s) would change: " + changed.join(", ")
      : "matches the shell"));
    return changed.length;
  }

  console.log("✓ " + label + ": wrote " + changed.length + " shell file(s)" + (changed.length ? " (" + changed.join(", ") + ")" : ""));
  const res = spawnSync(process.execPath, [path.join(dir, "tools", "hub.js"), "sync"], { cwd: dir, stdio: "inherit" });
  if (res.status !== 0) throw new Error(label + ": tools/hub.js sync failed");
  return changed.length;
}

function showDiff(rel, have, want) {
  if (!have) { console.log("--- new file: " + rel); return; }
  if (!TEXT_EXT.has(path.extname(rel))) { console.log("--- binary differs: " + rel); return; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hubkit-"));
  const a = path.join(tmp, "current"), b = path.join(tmp, "shell");
  fs.writeFileSync(a, have);
  fs.writeFileSync(b, want);
  const r = spawnSync("diff", ["-u", "--label", "hub/" + rel, "--label", "shell/" + rel, a, b], { encoding: "utf8" });
  process.stdout.write(r.stdout);
  fs.rmSync(tmp, { recursive: true, force: true });
}

/* ---------- Lesson engine (hub-kit/engine/) -> subject repos ----------
   Each subject repo has engine.json: { prefix, modules, course, levels, exam, mockPoints, text, html }.
   JS files get {{PREFIX}} and /*{{CFG}}*\/{} filled in and a "Generated" first line.
   index.html: only the text between the ENGINE:BEGIN <name> / ENGINE:END <name> marker lines is replaced. */
const ENGINE = path.join(KIT, "engine");
const ENGINE_HEADER = "Generated from hub-kit/engine, edit there (then run: node ~/Projects/hub-kit/tools/build.js engines).";
const ENGINE_CORE = ["app.js", "lib/lecture-lib.js", "lib/cat.js", "lib/focus.js", "lib/wordhelp.js", "lib/firebase-sync.js", "tools/validate.js", "tools/wordcheck.js"];
const ENGINE_MODULES = { path: ["lib/path.js"], apply: ["lib/apply.js"], formulas: ["lib/formulas.js"], tickall: ["lib/tickall.js"] };
const ENGINE_REGIONS = ["head", "css", "body", "scripts", "boot"];
const HTML_KEYS = ["BRAND_T", "BRAND_S", "EXAM_H1", "EXAM_LEDE", "EXAM_BTN", "EXAM_NOTE", "SHEET_LEDE"];

function engineSubjects() {
  const out = [];
  readJson(path.join(KIT, "hubs.json")).forEach((h) => {
    const hubDir = path.resolve(KIT, h);
    readJson(path.join(hubDir, "subjects.json")).forEach((s) => out.push(path.resolve(hubDir, s.src)));
  });
  out.push(path.join(KIT, "base"));
  return out;
}

function engineConfig(dir) {
  const p = path.join(dir, "engine.json");
  if (!fs.existsSync(p)) return null;
  const e = readJson(p);
  if (typeof e.prefix !== "string" || !/^[a-z][A-Za-z0-9]*$/.test(e.prefix)) throw new Error(p + ': "prefix" must look like "statsHub"');
  (e.modules || []).forEach((m) => { if (!ENGINE_MODULES[m]) throw new Error(p + ': unknown module "' + m + '"'); });
  const html = e.html || {};
  const vals = { PREFIX: e.prefix };
  HTML_KEYS.forEach((k) => {
    const key = k.toLowerCase().replace(/_([a-z])/g, (m, c) => c.toUpperCase()); // BRAND_T -> brandT
    if (typeof html[key] !== "string") throw new Error(p + ': "html.' + key + '" is missing');
    vals[k] = html[key];
  });
  const cfg = {};
  ["course", "levels", "exam", "mockPoints", "text"].forEach((k) => { if (e[k] !== undefined) cfg[k] = e[k]; });
  /* lib/words.js is the subject's own word explanations (optional, never generated) */
  return { modules: e.modules || [], vals, cfg, lang: e.lang || "", words: fs.existsSync(path.join(dir, "lib", "words.js")) };
}

function engineFill(text, ec, rel) {
  return text
    .replace("/*{{CFG}}*/{}", () => JSON.stringify(ec.cfg))
    .replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
      if (!(k in ec.vals)) throw new Error("Unknown placeholder " + m + " in engine/" + rel);
      return ec.vals[k];
    });
}

function engineScripts(modules, words) {
  const has = (m) => modules.includes(m);
  const s = (src) => '<script src="' + src + '"></script>';
  return [
    s("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"),
    s("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"),
    s("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"),
    s("lib/firebase-config.js"),
    s("lib/firebase-sync.js"),
    s("lib/lecture-lib.js"),
    ...(has("formulas") ? [s("lib/formulas-data.js"), s("lib/formulas.js")] : []),
    ...(has("apply") ? [s("lib/apply.js")] : []),
    ...(has("path") ? [s("lib/path.js")] : []),
    s("app.js"),
    s("lib/cat.js"),
    s("lib/focus.js"),
    ...(words ? [s("lib/words.js")] : []),
    s("lib/wordhelp.js"),
    ...(has("tickall") ? [s("lib/tickall.js")] : [])
  ].join("\n");
}

function engineRegions(ec) {
  const tpl = fs.readFileSync(path.join(ENGINE, "index.html"), "utf8");
  const out = {};
  ENGINE_REGIONS.forEach((name) => {
    if (name === "scripts") { out[name] = engineScripts(ec.modules, ec.words); return; }
    const m = new RegExp("ENGINE:BEGIN " + name + "\\b[^\\n]*\\n([\\s\\S]*?)\\n[^\\n]*ENGINE:END " + name + "\\b").exec(tpl);
    if (!m) throw new Error("engine/index.html has no " + name + " region");
    out[name] = engineFill(m[1], ec, "index.html");
  });
  return out;
}

function engineIndex(html, ec, label) {
  const regions = engineRegions(ec);
  const lines = html.split("\n");
  ENGINE_REGIONS.forEach((name) => {
    const b = lines.findIndex((l) => new RegExp("ENGINE:BEGIN " + name + "\\b").test(l));
    const e = lines.findIndex((l) => new RegExp("ENGINE:END " + name + "\\b").test(l));
    if (b < 0 || e < b) throw new Error(label + "/index.html: missing ENGINE:BEGIN/END " + name + " markers");
    const css = name === "css";
    const open = css ? "/* ENGINE:BEGIN css: generated from hub-kit/engine/index.html, edit there */" : "<!-- ENGINE:BEGIN " + name + ": generated from hub-kit/engine/index.html, edit there -->";
    const close = css ? "/* ENGINE:END css */" : "<!-- ENGINE:END " + name + " -->";
    lines.splice(b, e - b + 1, open, ...regions[name].split("\n"), close);
  });
  return lines.join("\n");
}

function buildEngine(dir, opts) {
  const label = path.basename(dir);
  const ec = engineConfig(dir);
  if (!ec) { console.log("· " + label + ": no engine.json yet, skipped"); return 0; }
  const files = ENGINE_CORE.concat(...ec.modules.map((m) => ENGINE_MODULES[m]));
  const changed = [];
  const put = (rel, want) => {
    const dest = path.join(dir, rel);
    const have = fs.existsSync(dest) ? fs.readFileSync(dest) : null;
    if (have && have.equals(want)) return;
    changed.push(rel);
    if (opts.check) { if (opts.diff) showDiff(rel, have, want); return; }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, want);
    if (rel.startsWith("tools/")) fs.chmodSync(dest, 0o755);
  };
  files.forEach((rel) => {
    const text = engineFill(fs.readFileSync(path.join(ENGINE, rel), "utf8"), ec, rel);
    const lines = (rel.startsWith("tools/") ? text : translate(text, rel, ec.lang)).split("\n");
    lines.splice(lines[0].startsWith("#!") ? 1 : 0, 0, "/* " + ENGINE_HEADER + " */");
    put(rel, Buffer.from(lines.join("\n"), "utf8"));
  });
  const idx = path.join(dir, "index.html");
  let page = engineIndex(fs.readFileSync(idx, "utf8"), ec, label);
  /* engineFill's pattern skips names with digits; filled here only for translated hubs so others stay as they are */
  if (ec.lang) page = page.split("{{EXAM_H1}}").join(ec.vals.EXAM_H1);
  put("index.html", Buffer.from(translate(page, "index.html", ec.lang), "utf8"));
  console.log((opts.check ? (changed.length ? "⚠ " : "✓ ") : "✓ ") + label + ": " + (changed.length
    ? (opts.check ? changed.length + " engine file(s) would change: " : "wrote ") + changed.join(", ")
    : "matches the engine"));
  return changed.length;
}

function main() {
  const args = process.argv.slice(2);
  const opts = { check: args.includes("--check"), diff: args.includes("--diff") };
  const target = args.find((a) => !a.startsWith("--"));
  if (!target) {
    console.error("Usage: node tools/build.js <hubDir|all> [--check [--diff]]\n       node tools/build.js engines [subjectDir] [--check [--diff]]");
    process.exit(1);
  }
  if (target === "engines") {
    const one = args.filter((a) => !a.startsWith("--"))[1];
    const dirs = one ? [path.resolve(one)] : engineSubjects();
    let pend = 0;
    try { dirs.forEach((d) => { pend += buildEngine(d, opts); }); }
    catch (e) { console.error("✗ " + e.message); process.exit(1); }
    if (opts.check && pend) process.exit(2);
    return;
  }
  const dirs = target === "all"
    ? readJson(path.join(KIT, "hubs.json")).map((d) => path.resolve(KIT, d))
    : [path.resolve(target)];

  let pending = 0;
  try {
    dirs.forEach((d) => { pending += buildHub(d, opts); });
  } catch (e) {
    console.error("✗ " + e.message);
    process.exit(1);
  }
  if (opts.check && pending) process.exit(2);
}

main();
