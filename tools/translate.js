/* Interface translation for hubs with "lang" set (hub.json or engine.json). Source files stay English;
   build.js translates the copies. Only visible text is touched: whole text segments of string literals
   and HTML, looked up in lang/<code>.json. Anything not in the table is left alone.
   node tools/translate.js missing <file...>   lists segments with no translation yet */
"use strict";
const fs = require("fs"), path = require("path");
const ATTRS = /\b(title|aria-label|placeholder|alt|content|data-tip)=(\\?["'])((?:(?!\2).)*)\2/g;

/* Split JS into code / string tokens (comments and regex literals are code). */
function tokens(src) {
  const out = []; let i = 0, last = 0, prev = "";
  const push = (a, b) => { out.push({ s: false, t: src.slice(last, a) }); out.push({ s: true, t: src.slice(a, b) }); last = b; };
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === "/" && n === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
    if (c === "/" && n === "*") { const e = src.indexOf("*/", i + 2); i = e < 0 ? src.length : e + 2; continue; }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1; while (j < src.length && src[j] !== c) j += src[j] === "\\" ? 2 : 1;
      push(i + 1, j); i = j + 1; prev = "a"; continue;
    }
    if (c === "/" && (/^[(,=:\[!&|?{};+\-*%<>~^]?$/.test(prev) || /(return|typeof)\s*$/.test(src.slice(Math.max(0, i - 8), i)))) {
      let j = i + 1, cls = false;
      while (j < src.length && src[j] !== "\n" && (cls || src[j] !== "/")) { if (src[j] === "\\") j++; else if (src[j] === "[") cls = true; else if (src[j] === "]") cls = false; j++; }
      i = j + 1; prev = "a"; continue;
    }
    if (!/\s/.test(c)) prev = /[\w$)\]]/.test(c) ? "a" : c;
    i++;
  }
  out.push({ s: false, t: src.slice(last) });
  return out;
}

/* Visit every visible segment inside a piece of text that may hold HTML. */
function segments(text, fn) {
  return text.split(/(<[^<>]*>?|^[^<>]*"\s*>)/).map((part, i) => {
    if (i % 2) return part.replace(ATTRS, (m, a, q, v) => a + "=" + q + one(v, fn) + q);
    return one(part, fn);
  }).join("");
}
function one(part, fn) {
  const m = /^((?:\s|\\n|&nbsp;)*)([\s\S]*?)((?:\s|\\n|&nbsp;)*)$/.exec(part);
  if (!m || !/[A-Za-z]{2}|^(a|of|I)$/.test(m[2])) return part;
  return m[1] + fn(m[2], m[1] !== "") + m[3];
}

function js(src, fn) {
  return tokens(src).map((k) => (k.s ? segments(k.t, fn) : k.t)).join("");
}
function html(src, fn) {
  return src.split(/(<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->)/).map((p, i) => {
    if (i % 2) return p.startsWith("<script") ? p.replace(/^(<script\b[^>]*>)([\s\S]*)(<\/script>)$/, (m, a, b, c) => a + js(b, fn) + c) : p;
    return segments(p, fn);
  }).join("");
}

function table(lang) {
  const dir = path.resolve(__dirname, "..", "lang");
  const t = new Map();
  fs.readdirSync(dir).filter((f) => f.startsWith(lang) && f.endsWith(".json")).sort()
    .forEach((f) => Object.entries(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))).forEach(([k, v]) => t.set(k, v)));
  return t;
}

function rules(lang) {
  const p = path.resolve(__dirname, "..", "lang", lang + ".rules");
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : [];
}

function run(text, rel, fn) {
  if (rel.endsWith(".js")) return js(text, fn);
  if (rel.endsWith(".html")) return html(text, fn).replace(/<html lang="en">/, '<html lang="cs">');
  return text;
}
function translate(text, rel, lang) {
  if (!lang) return text;
  const t = table(lang);
  if (rel.endsWith(".js")) rules(lang).forEach(([re, to]) => { text = text.replace(new RegExp(re, "g"), to); });
  /* a key starting with a space applies only to a fragment that follows a space, e.g. n + " stars" */
  return run(text, rel, (s, spaced) => (spaced && t.has(" " + s) ? esc(t.get(" " + s)) : t.has(s) ? esc(t.get(s)) : s));
}
/* Translations are written plainly; keep them safe inside either kind of quote. */
function esc(v) { return v.replace(/(^|[^\\])(['"])/g, (m, a, q) => a + (q === "'" ? "’" : "”")); }

module.exports = { translate, run, table };

if (require.main === module && process.argv[2] === "missing") {
  const t = table("cs"), seen = new Map();
  process.argv.slice(3).forEach((f) => run(fs.readFileSync(f, "utf8"), f, (s) => { if (!t.has(s) && !seen.has(s)) seen.set(s, path.basename(f)); return s; }));
  /* hide obvious code: ids, class lists, selectors, urls, css */
  const code = (s) => /^[a-z0-9_.\-#\[\]=:\/]+$/.test(s) || /^[.#\[]/.test(s) || /[{};]\s*$|^https?:|px\b|var\(--|^[a-z]+[A-Z]\w*$|^[A-Za-z0-9_-]+\.[a-z]+$/.test(s);
  [...seen].filter(([s]) => !code(s)).forEach(([s, f]) => console.log(f + "\t" + s));
}
