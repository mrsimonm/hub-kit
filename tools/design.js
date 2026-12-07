#!/usr/bin/env node
/* Stamps hub-kit/design.css into every hub page, between the DESIGN:BEGIN / DESIGN:END markers.
   Run: node tools/design.js   (then build.js engines and build.js all) */
"use strict";
const fs = require("fs");
const path = require("path");

const KIT = path.resolve(__dirname, "..");
const PAGES = [
  "engine/index.html", "shell/index.html", "base/index.html",
  "../bio-hub/index.html", "../geo-hub/index.html", "../stats-hub/index.html",
  "../micro-hub/index.html", "../opman-hub/index.html", "../stats-hub/simple.html", "../study-hub/memo/index.html"
];
const BEGIN = "/* DESIGN:BEGIN: generated from hub-kit/design.css, edit there */";
const END = "/* DESIGN:END */";

const block = BEGIN + "\n" + fs.readFileSync(path.join(KIT, "design.css"), "utf8").trim() + "\n" + END;

PAGES.forEach((rel) => {
  const file = path.join(KIT, rel);
  const html = fs.readFileSync(file, "utf8");
  let out;
  if (html.includes(BEGIN)) {
    out = html.slice(0, html.indexOf(BEGIN)) + block + html.slice(html.indexOf(END) + END.length);
  } else {
    /* the engine template keeps it inside the css region so it reaches the subjects */
    const mark = rel.startsWith("engine/") ? "/* ENGINE:END css */" : "</style>";
    if (!html.includes(mark)) throw new Error(rel + ": no " + mark);
    out = html.replace(mark, () => block + "\n" + mark);
  }
  out = out.replace("&family=Fraunces:opsz,wght@9..144,600;9..144,700", "");
  if (out !== html) fs.writeFileSync(file, out);
  console.log((out === html ? "same  " : "wrote ") + rel);
});
