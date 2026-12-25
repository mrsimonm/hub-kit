/* Copy of hub-kit/engine/lib/exammode.js: edit there, then copy here (same file in every subject).
   Exam mode (#exammode): its own page for passing the exam from zero. Tiny cards, an activity straight after each
   card, mistakes come back at the end of the lesson, and one progress bar for the whole subject.
   With "fast" in index.json the page opens as the study path instead: one continuous line of must-know lessons,
   Words, Mistakes, Memorise and an "Am I ready?" check.
   Content: courses/<course>/exammode/ (format: hub-kit/EXAMMODE.md). Needs app.js (window.GEO); no other wiring:
     <script src="lib/exammode.js" data-dir="courses/x/exammode/" data-key="xHub"></script>   after app.js and lib/path.js */
(function () {
  "use strict";
  var TAG = document.currentScript, DIR = TAG.getAttribute("data-dir"), PRE = TAG.getAttribute("data-key"), HASH = "exammode";
  var KEY = PRE + ".exammode", LKEY = PRE + ".exammode.local";
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  /* content may use a few tags; everything else is shown as text */
  function rich(t) { return esc(t).replace(/&lt;(\/?(?:b|sub|sup)|br)&gt;/g, "<$1>"); }
  function plain(t) { return String(t || "").replace(/<[^>]+>/g, " "); }
  function shuffle(a) { return GEO.shuffle(a); }
  function mixed(a) { /* shuffled, but never left in the right order */ var s, n = 0; do { s = shuffle(a); n++; } while (n < 9 && a.length > 1 && s.every(function (x, i) { return x === a[i]; })); return s; }
  function el(tag, cls, html) { var d = document.createElement(tag); if (cls) d.className = cls; if (html != null) d.innerHTML = html; return d; }

  /* ---- progress: { done: { "xm-u01-l1": 1, "xm-u01-l1-3": 1 } }, synced in the cloud field "pt" ----
     Hubs with the study path (lib/path.js) already own that field, so there the same store is shared. */
  var OWN = { done: {}, cur: {} }, LOC = { miss: {}, seen: {}, k: 0, day: "", n: 0 };
  function read(k) { try { var o = JSON.parse(localStorage.getItem(k) || "null"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var shared = !!(window.GEOPath && GEOPath.store);
  (function () { var o = read(KEY); if (o.done && typeof o.done === "object") OWN.done = o.done; var l = read(LKEY); if (l.miss && typeof l.miss === "object") LOC = Object.assign({}, l, { miss: l.miss, seen: l.seen && typeof l.seen === "object" ? l.seen : {}, k: +l.k || 0, day: l.day || "", n: +l.n || 0 });
    ["box", "bad", "chk"].forEach(function (f) { if (!LOC[f] || typeof LOC[f] !== "object") LOC[f] = {}; }); if (!Array.isArray(LOC.todo)) LOC.todo = []; if (!LOC.rd || typeof LOC.rd !== "object") LOC.rd = { ms: 0, last: 0, n: 0, day: "" }; })();
  function done() { return shared ? GEOPath.store().done : OWN.done; }
  function saveP() { if (shared) { GEOPath.save(); return; } write(KEY, OWN); if (window.GEOSync && GEOSync.touch) GEOSync.touch(); }
  if (!shared && window.GEOSync && GEOSync.register) GEOSync.register({
    key: "pt", get: function () { return OWN; },
    set: function (m) { OWN.done = (m && m.done) || {}; OWN.cur = (m && m.cur) || {}; write(KEY, OWN); },
    merge: function (a, b) {
      a = a || {}; b = b || {}; var cur = Object.assign({}, b.cur || {}, a.cur || {}), xm = xmMerge(a.cur && a.cur.xm, b.cur && b.cur.xm); if (xm) cur.xm = xm;
      return { done: Object.assign({}, b.done || {}, a.done || {}), cur: cur };
    }
  });
  /* Words, mistakes and check results travel in pt.cur.xm as one JSON text { key: [value, second of the last change] }; for each key the
     newest change wins. LOC stays the working copy on the device and LOC.syn remembers what it held at the last sync. Exam prep only (F).
     Keys: b = word or list card (box, + 10 when missed), m = missed activity, c = check results, t = weak topics, p = weekly points. */
  function xmRead(t) { try { var o = JSON.parse(t || "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function xmText(o) { var t = {}; Object.keys(o).sort().forEach(function (k) { t[k] = o[k]; }); return JSON.stringify(t); }
  function xmMerge(a, b) {
    if (!a || !b || a === b) return a || b || "";
    var x = xmRead(a), y = xmRead(b);
    Object.keys(y).forEach(function (k) { var m = x[k], n = y[k]; if (!Array.isArray(n)) return; if (!Array.isArray(m) || n[1] > m[1] || n[1] === m[1] && JSON.stringify(n[0]) > JSON.stringify(m[0])) x[k] = n; });
    return xmText(x);
  }
  window.GEOXM = { merge: xmMerge }; /* lib/path.js uses it where it owns the field "pt" */
  function cur() { return shared ? GEOPath.store().cur : OWN.cur; }
  function xmFlat() {
    var o = {};
    Object.keys(LOC.box).forEach(function (k) { o["b" + k] = LOC.box[k]; }); Object.keys(LOC.bad).forEach(function (k) { o["b" + k] = (LOC.box[k] || 0) + 10; });
    Object.keys(LOC.miss).forEach(function (k) { o["m" + k] = 1; }); Object.keys(LOC.chk).forEach(function (k) { o["c" + k] = LOC.chk[k]; });
    if (LOC.todo.length) o.t = LOC.todo; if (LOC.pts) o.p = LOC.pts;
    return o;
  }
  /* takes in what other devices did; with push also sends what changed here. True when something here changed. */
  function xmSync(push) {
    if (!F) return false;
    var S = xmRead(LOC.syn), f = xmFlat(), t = Math.floor(Date.now() / 1000), before = JSON.stringify(f), all, c = cur();
    Object.keys(f).forEach(function (k) { if (!S[k] || JSON.stringify(S[k][0]) !== JSON.stringify(f[k])) S[k] = [f[k], t]; });
    Object.keys(S).forEach(function (k) { if (!(k in f) && S[k][0] !== 0) S[k] = [0, t]; });
    all = xmMerge(xmText(S), c.xm); S = xmRead(all);
    LOC.box = {}; LOC.bad = {}; LOC.miss = {}; LOC.chk = {}; LOC.todo = []; delete LOC.pts;
    Object.keys(S).forEach(function (k) {
      var v = S[k][0], n = k.slice(1); if (!v) return;
      if (k === "t") { if (Array.isArray(v)) LOC.todo = v.slice(); } else if (k === "p") LOC.pts = +v || 0;
      else if (k.charAt(0) === "b") { if (v % 10) LOC.box[n] = v % 10; if (v >= 10) LOC.bad[n] = 1; }
      else if (k.charAt(0) === "m") LOC.miss[n] = 1; else if (k.charAt(0) === "c" && Array.isArray(v)) LOC.chk[n] = v.slice();
    });
    LOC.syn = all; saveL(); if (push) DIRTY = false;
    if (push && all !== "{}" && c.xm !== all) { c.xm = all; saveP(); }
    var now = xmFlat(), a = xmText(now), b = xmText(JSON.parse(before)); return a !== b;
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden && F && DIRTY) xmSync(true); });
  /* progress from another device: redraw an open map, only when the numbers really changed */
  var SHOWN = -1;
  if (window.GEOSync && GEOSync.subscribe) GEOSync.subscribe(function () { var ch = C && xmSync(false); if (C && PLAY === null && on() && !view().hidden && (ch || sum(lessons()).n !== SHOWN) && !PAGE) map(); });
  var DIRTY = false;
  function saveL() { DIRTY = true; write(LKEY, LOC); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function countDay() { if (LOC.day !== today()) { LOC.day = today(); LOC.n = 0; } LOC.n++; }
  /* seen: when each activity was last done (a counter), so practice takes new ones first, then the oldest */
  function saw(k) { LOC.seen[k] = ++LOC.k; }
  function dayN() { return LOC.day === today() ? LOC.n : 0; }

  /* ---- content ---- */
  var C = null, LOADING = null;
  function getJSON(f) { return fetch(DIR + f, { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(f + " (" + r.status + ")"); return r.json(); }); }
  function load() {
    if (C) return Promise.resolve(C);
    return LOADING = LOADING || getJSON("index.json").then(function (I) {
      /* a unit that cannot be fetched (offline, first visit) is left out instead of breaking the page */
      return Promise.all(I.units.map(function (f) { return getJSON(f).catch(function (e) { console.error("Exam mode unit skipped:", e.message); return null; }); })).then(function (us) {
        us = us.filter(Boolean); if (!us.length) throw new Error("no units found");
        var W = window.GEOWords = window.GEOWords || {}, all = W.all = W.all || {};
        us.forEach(function (u) {
          Object.keys(u.words || {}).forEach(function (k) { if (!all[k]) all[k] = u.words[k]; });
          u.lessons.forEach(function (l) { l.u = u; l.key = "xm-" + u.id + "-" + l.id; l.items.forEach(function (it, i) { it.key = l.key + "-" + i; it.l = l; }); });
        });
        if (window.GEOWordHelp && GEOWordHelp.dict) GEOWordHelp.dict();
        I.list = us; C = I; makeBank(us.length === I.units.length); buildPath(); return C;
      });
    }).catch(function (e) { LOADING = null; throw e; });
  }
  function lessons() { return C.list.reduce(function (a, u) { return a.concat(u.lessons); }, []); }
  function lDone(l) { return !!done()[l.key]; }
  function lSteps(l) { if (lDone(l)) return l.items.length; var n = 0; l.items.forEach(function (it) { if (done()[it.key]) n++; }); return n; }
  function uDone(u) { return u.lessons.every(lDone); }
  function sum(ls) { return ls.reduce(function (a, l) { a.n += lSteps(l); a.all += l.items.length; return a; }, { n: 0, all: 0 }); }
  function pct(s) { return s.all ? (s.n === s.all ? 100 : Math.min(99, Math.floor(s.n / s.all * 100))) : 0; }
  /* below 10% the number shows a decimal, so even the first steps are visible */
  function pctTxt(s) { var x = s.all ? s.n / s.all * 100 : 0; return x > 0 && x < 10 ? (Math.max(0.1, Math.floor(x * 10) / 10)).toFixed(1) : String(pct(s)); }
  function nextLesson(after) {
    var ls = lessons(), i = after ? ls.indexOf(after) + 1 : 0, k;
    for (k = i; k < ls.length; k++) if (!lDone(ls[k])) return ls[k];
    for (k = 0; k < i; k++) if (!lDone(ls[k])) return ls[k];
    return null;
  }
  function mins(l) { return Math.max(1, Math.round((l.items.length - lSteps(l)) * 0.35)); }
  function quizzable(it) { return it.t === "pick" || it.t === "lie" || it.t === "fill" || it.t === "type" || !!it.made || !!it.card; }

  /* ---- more activities from the same facts ----
     Lessons stay as written. Practice, review and mock test also use activities made from them, so they do not repeat:
     odd   from a sort: three from one group and one from another
     pair  from a match: one side is shown, pick its partner (both directions)
     next  from an order: which of these comes next after this one?
     swap  from an order: two neighbours are swapped, find them
     cloze from a fill: type the missing word
     calls from sorts and "find the false one": six quick decisions in a row
     No new facts: every text comes from the content files. Keys are fixed ("xm-u01-l1-3~odd2"), because misses are saved by them. */
  var MADE = [], CALLS = [];
  function makeBank(all) {
    MADE = []; CALLS = []; var had = {};
    function add(list, it, tag, o, sig) {
      sig = it.l.u.id + "|" + sig.map(function (x) { return plain(x).toLowerCase().trim(); }).join("|"); if (had[sig]) return; had[sig] = 1; /* a unit check often repeats a fact */
      o.l = it.l; o.src = it.key; o.key = it.key + "~" + tag; o.made = true; if (!o.why) o.why = it.why; list.push(o);
    }
    lessons().forEach(function (l) { l.items.forEach(function (it) {
      if (it.t === "sort") {
        var c = it.q.replace(/^Sort like in the exam[:.]\s*/, "").replace(/^Sort [^?]*\.$/, "Which group is it?"); c = c.charAt(0).toUpperCase() + c.slice(1);
        it.items.forEach(function (x, i) {
          var why = "<b>" + x[0] + "</b> goes under <b>" + it.bins[x[1]] + "</b>.";
          add(CALLS, it, "c" + i, { t: "call", ctx: c, text: x[0], bins: it.bins, i: x[1], why: why }, ["call", x[0], it.bins[x[1]]]);
          it.bins.forEach(function (b, k) {
            var same = it.items.filter(function (y) { return y[1] === k; }).map(function (y) { return y[0]; });
            if (k !== x[1] && same.length > 2) add(MADE, it, "odd" + i + "." + k, { t: "odd", ctx: c, q: "Three go under <b>" + b + "</b>. Tap the one that does not.", a: x[0], w: same, why: why + (it.why ? " " + it.why : "") }, ["odd", x[0], b]);
          });
        });
      } else if (it.t === "match") it.pairs.forEach(function (p, i) {
        [0, 1].forEach(function (s) {
          add(MADE, it, "pair" + i + "." + s, { t: "pair", ctx: /^Match (them|the pairs|all \w+)\.$/.test(it.q) ? "" : it.q, q: "Which one goes with <b>" + p[s] + "</b>" + (/\?$/.test(p[s]) ? "" : "?"), a: p[1 - s], w: it.pairs.filter(function (y) { return y !== p; }).map(function (y) { return y[1 - s]; }), why: "<b>" + p[0] + "</b> goes with <b>" + p[1] + "</b>." + (it.why ? " " + it.why : "") }, ["pair", p[s], p[1 - s]]);
        });
      });
      else if (it.t === "order" && it.items.length > 3) it.items.slice(0, -1).forEach(function (x, i) {
        var y = it.items[i + 1];
        add(MADE, it, "next" + i, { t: "next", ctx: it.q, art: it.art, q: "Of these, what comes next after <b>" + x + "</b>?", a: y, w: it.items.filter(function (z) { return z !== x && z !== y; }) }, ["next", it.items.join(), x, y]);
        add(MADE, it, "swap" + i, { t: "swap", ctx: it.q, art: it.art, q: "Two neighbours are swapped. Tap both.", items: it.items, at: i }, ["swap", it.items.join(), x]);
      });
      else if (it.t === "fill") it.q.split(/\{([^{}]+)\}/).forEach(function (a, i, parts) {
        if (!(i % 2) || !/^[A-Za-z][A-Za-z -]{3,}$/.test(a)) return;
        var rest = parts.filter(function (_, k) { return k !== i; }).join("").toLowerCase(); if (rest.indexOf(a.toLowerCase()) >= 0) return;
        add(MADE, it, "cloze" + (i - 1) / 2, { t: "cloze", q: parts.map(function (x, k) { return k === i ? "{gap}" : x; }).join(""), a: a }, ["cloze", it.q, a]);
      });
      else if (it.t === "lie") {
        var topic = /(?:about|for) (.+?)(?: is false)?[.?]$/.exec(it.q), odd = /\bnot\b|label/i.test(it.q);
        [it.lie].concat(it["true"]).forEach(function (x, i) {
          if (odd || !topic && /^(it|its|they|their|he|she|this|these|both|each|because)\b/i.test(x)) return; /* needs the question to make sense */
          add(CALLS, it, "c" + i, { t: "call", ctx: topic ? "True or false, about " + topic[1] + "?" : "True or false?", text: x, bins: ["True", "False"], i: i ? 0 : 1, why: i ? "It is <b>true</b>." : "It is <b>false</b>. " + it.why }, ["call", x, i ? "true" : "false"]);
        });
      }
    }); });
    if (all) { var ok = {}; everything().concat(CALLS).forEach(function (it) { ok[it.key] = 1; }); ["miss", "seen"].forEach(function (f) { Object.keys(LOC[f]).forEach(function (k) { if (!ok[k] && k.indexOf("tick-") !== 0) delete LOC[f][k]; }); }); }
  }
  function everything() { return lessons().reduce(function (a, l) { return a.concat(l.items.filter(function (it) { return it.t !== "learn"; })); }, []).concat(MADE); }
  function known() { return everything().filter(function (it) { return lDone(it.l); }); }
  function unitPool(u) { return known().filter(function (it) { return it.l.u === u; }); }
  /* n activities: new ones first, then the ones not seen for longest; different kinds, big ideas and sources in turn.
     even: the big ideas take turns first of all (mock test) */
  function pick(pool, n, even) {
    var left = shuffle(pool), out = [], kind = {}, unit = {}, src = {};
    function rank(it) { var s = LOC.seen[it.key] || 0, u = unit[it.l.u.id] || 0, k = kind[it.t] || 0; return [even ? u : 0, s ? 1 : 0, src[it.src || it.key] || 0, k, u, s]; }
    while (out.length < n && left.length) {
      var best = 0, br = rank(left[0]);
      left.forEach(function (it, i) { var r = rank(it), k = 0; while (k < 5 && r[k] === br[k]) k++; if (r[k] < br[k]) { best = i; br = r; } });
      var it = left.splice(best, 1)[0]; out.push(it); kind[it.t] = (kind[it.t] || 0) + 1; unit[it.l.u.id] = (unit[it.l.u.id] || 0) + 1; src[it.src || it.key] = 1;
    }
    return out;
  }
  /* a practice round: up to half are old misses, one is a run of quick calls, the rest is as new as possible */
  function practiceSet(pool, n, u) {
    var calls = CALLS.filter(function (c) { return lDone(c.l) && (!u || c.l.u === u); }), bad = calls.filter(function (c) { return LOC.miss[c.key]; });
    var run = pick(bad, 6); run = run.concat(pick(calls.filter(function (c) { return bad.indexOf(c) < 0; }), 6 - run.length));
    var m = pick(pool.filter(function (it) { return LOC.miss[it.key]; }), Math.floor(n / 2)), one = run.length > 3 ? 1 : 0;
    var q = shuffle(m.concat(pick(pool.filter(function (it) { return !LOC.miss[it.key]; }), n - one - m.length)));
    if (one) q.splice(Math.min(q.length, 2 + Math.floor(Math.random() * 4)), 0, { t: "calls", calls: shuffle(run), l: run[0].l, key: "calls", made: false });
    return q;
  }

  /* ---- page ---- */
  var box = null, PLAY = null;
  function on() { return location.hash === "#" + HASH; }
  function view() {
    if (box) return box;
    box = el("section", "view xm"); box.id = "v-exammode"; box.hidden = true;
    document.querySelector("main").appendChild(box);
    return box;
  }
  function bar(p, was) { return '<div class="xm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><i style="width:' + (was == null ? p : was) + '%" data-to="' + p + '"></i></div>'; }
  function grow(root) { requestAnimationFrame(function () { requestAnimationFrame(function () { root.querySelectorAll("[data-to]").forEach(function (i) { i.style.width = i.getAttribute("data-to") + "%"; }); }); }); }

  var OPEN = null;
  function practiceBtn(u) {
    var p = unitPool(u); if (!p.length) return "";
    var n = p.filter(function (it) { return !LOC.seen[it.key]; }).length;
    return '<button class="xm-pr" data-p="' + u.id + '"><b>Practise this idea</b><small>' + (n ? n + " new" : "all seen, oldest first") + "</small></button>";
  }
  function map() {
    PLAY = null; EX = null; PAGE = ""; document.body.classList.remove("xm-play");
    if (F && !ALL) { home(); return; }
    var ls = lessons(), s = sum(ls), p = pct(s), nx = nextLesson(LASTL), green = C.list.filter(uDone).length, started = s.n > 0;
    var known = ls.filter(lDone), miss = Object.keys(LOC.miss).length;
    SHOWN = s.n;
    if (OPEN === null) OPEN = nx ? nx.u.id : "";
    var h = '<div class="xm-top"><h1>Exam mode</h1><button class="ghost" data-x="' + (F ? "path" : "exit") + '">' + (F ? "Back to my path" : "Back to all lessons") + '</button></div>' +
      door() + '<div class="card xm-hero"><div class="xm-big"><b>' + pctTxt(s) + '%</b><span>of ' + esc(C.title) + '<br><small>' + s.n + " of " + s.all + " steps</small></span></div>" + bar(p) +
      '<div class="xm-facts"><span><b>' + green + "</b> of " + C.list.length + " big ideas done</span><span><b>" + dayN() + "</b> steps today</span></div>" +
      (nx ? '<button class="btn xm-go" data-l="' + nx.key + '"><b>' + (started ? "Continue" : "Start from zero") + "</b><small>" + esc(nx.u.title) + (nx.u.title === nx.title ? "" : ": " + esc(nx.title)) + " · about " + mins(nx) + " min</small></button>"
        : '<p class="xm-all"><b>Every big idea is done.</b> Keep it fresh with a mixed review or a mock test.</p>') +
      (known.length ? '<div class="xm-two"><button class="btn sec" data-x="review">Mixed review' + (miss ? "<small>" + miss + " to fix</small>" : "<small>8 questions</small>") + '</button><button class="btn sec" data-x="mock">Mock test<small>' + mockN() + " questions</small></button></div>" : "") +
      (C.goal ? '<p class="xm-goal">' + esc(C.goal) + "</p>" : "") + "</div>";
    h += '<ol class="xm-units">' + C.list.map(function (u, i) {
      var us = sum(u.lessons), up = pct(us), d = uDone(u), open = OPEN === u.id;
      return '<li class="xm-unit' + (d ? " done" : up ? " some" : "") + (nx && nx.u === u ? " next" : "") + '"><button class="xm-uh" data-u="' + u.id + '" aria-expanded="' + open + '"><span class="xm-n">' + (d ? "✓" : i + 1) + '</span><span class="xm-ut"><b>' + esc(u.title) + "</b><small>" + esc(u.big) + "</small>" + bar(up) + '</span><span class="xm-p">' + up + "%</span></button>" +
        (open ? '<div class="xm-ls">' + u.lessons.map(function (l) { return '<button data-l="' + l.key + '" class="' + (lDone(l) ? "done" : lSteps(l) ? "some" : "") + '"><span>' + (lDone(l) ? "✓" : "") + "</span>" + esc(l.title) + "<small>" + (lDone(l) ? "again" : mins(l) + " min") + "</small></button>"; }).join("") + practiceBtn(u) + "</div>" : "") + "</li>";
    }).join("") + (C.soon || []).map(function (x) { return '<li class="xm-soon"><b>' + esc(x[0]) + "</b><small>" + esc(x[1]) + "</small></li>"; }).join("") + "</ol>";
    (C.links || []).forEach(function (x) { h += '<p class="xm-link"><a class="btn sec" href="' + esc(x[1]) + '">' + esc(x[0]) + "</a></p>"; });
    box.innerHTML = h;
  }
  function byKey(k) { return lessons().filter(function (l) { return l.key === k; })[0]; }

  /* ---- playing a lesson, a review or a mock test ---- */
  var LASTL = null, COMBO = 0;
  function oldTask(not) {
    var pool = known().filter(function (it) { return quizzable(it) && it.t !== "swap" && it.l.u !== not; });
    var m = pool.filter(function (it) { return LOC.miss[it.key]; });
    return pick(m.length ? m : pool, 1)[0] || null;
  }
  function startLesson(l) {
    var again = lDone(l), from = 0, q = [], w;
    if (!again) { while (from < l.items.length && done()[l.items[from].key]) from++; if (from >= l.items.length) from = 0; if (from && l.items[from - 1].t === "learn") from--; }
    w = !from && !l.check && oldTask(l.u);
    if (w) q.push({ it: w, tag: "Quick one from before" });
    l.items.slice(from).forEach(function (it) { q.push({ it: it }); });
    PLAY = { kind: "lesson", l: l, q: q, i: 0, n: from, total: l.items.length, first: 0, tasks: 0, again: again, xp: 0, was: pct(sum(lessons())), uWas: uDone(l.u) };
    play();
  }
  function startSet(kind, u) {
    var q = kind === "mock" ? pick(everything().filter(function (it) { return quizzable(it) && it.t !== "swap" && it.t !== "cloze"; }), mockN(), true)
      : practiceSet(u ? unitPool(u) : everything().filter(function (it) { return lDone(it.l) || LOC.miss[it.key]; }), u ? 10 : 8, u);
    if (!q.length) return;
    PLAY = { kind: kind, u: u, q: q.map(function (it) { return { it: it, tag: kind === "mock" ? "" : u ? KIND[it.t] : it.l.u.title }; }), i: 0, n: 0, total: q.length, first: 0, tasks: 0, xp: 0, units: {} };
    play();
  }
  function mockN() { return (C.mock && C.mock.n) || 20; }
  function play() { COMBO = 0; document.body.classList.add("xm-play"); step(); }

  function step() {
    var P = PLAY, e = P.q[P.i];
    if (!e) { finish(); return; }
    var it = e.it, segs = "", k; clock();
    for (k = 0; k < P.total; k++) segs += '<i class="' + (k < P.n ? "on" : k === P.n && !e.tag && !e.retry ? "cur" : "") + '"></i>';
    box.innerHTML = '<div class="xm-ph"><button class="xm-x" data-x="stop" aria-label="Stop and save">✕</button><div class="xm-segs" aria-label="' + P.n + " of " + P.total + ' done">' + segs + '</div><span class="xm-combo"' + (COMBO > 1 ? "" : " hidden") + ">" + COMBO + " in a row</span></div>" +
      '<div class="xm-stage"><p class="xm-tag">' + esc(e.retry ? "Try this one again" : e.tag || (it.t === "learn" ? "New" : KIND[it.t])) + '</p><div class="xm-act"></div><div class="fb" hidden aria-live="polite"></div></div><div class="xm-foot"><button class="btn xm-next" disabled>Continue</button></div>';
    var host = box.querySelector(".xm-act"), over = false;
    host._it = it; /* for tests */
    ACT[it.t](host, it, function (ok, msg) { if (over) return; over = true; after(e, ok, msg); });
    box.querySelector(".xm-next").onclick = function () { if (it.t === "learn") { over = true; credit(e, true); P.i++; step(); } else if (over) { P.i++; step(); } };
    if (it.t === "learn") ready();
    window.scrollTo(0, 0);
  }
  function ready() { var b = box.querySelector(".xm-next"); b.disabled = false; b.focus({ preventScroll: true }); }
  /* a step counts once it is behind you, right or wrong: a wrong one comes back before the lesson ends */
  function credit(e, ok) {
    var P = PLAY, it = e.it, g = 0;
    if (!e.retry && !e.tag || P.kind !== "lesson" && !e.retry) P.n++;
    if (P.kind === "lesson" && !e.tag && !e.retry && !done()[it.key]) {
      done()[it.key] = 1; saveP();
      countDay(); saveL();
      g = it.t === "learn" ? 1 : ok ? 4 : 1;
    } else if (it.t !== "learn" && ok && !P.again) g = 2;
    if (P.kind !== "lesson" && !e.retry) { countDay(); saveL(); }
    if (g) { P.xp += g; if (GEO.xp) GEO.xp(g, "exam mode"); }
  }
  function after(e, ok, msg) {
    var P = PLAY, it = e.it, fb = box.querySelector(".fb"); clock();
    if (it.t === "flip") { credit(e, ok); if (!ok) P.q.push({ it: it, retry: true }); saveL(); P.i++; step(); return; } /* graded by its own buttons */
    if (!e.retry) { P.tasks++; if (ok) P.first++; if (P.units) { var u = P.units[it.l.u.title] = P.units[it.l.u.title] || [0, 0]; u[1]++; if (ok) u[0]++; } }
    COMBO = ok ? COMBO + 1 : 0;
    if (it.t !== "calls" && !it.card && !it.cards) { saw(it.key); saveL(); }
    if (it.cards) { if (ok) it.cards.forEach(function (c) { grade(c, true); }); saveL(); }
    else if (it.card) { if (!e.retry || !ok) grade(it.card, ok); saveL(); if (!ok) P.q.push({ it: it, retry: true }); }
    else if (quizzable(it)) { if (ok) { if (LOC.miss[it.key]) { delete LOC.miss[it.key]; saveL(); } } else { LOC.miss[it.key] = 1; saveL(); if (P.kind !== "mock") P.q.push({ it: it, retry: true }); } }
    credit(e, ok);
    box.querySelectorAll(".xm-segs i").forEach(function (s, k) { s.className = k < P.n ? "on" : ""; });
    var c = box.querySelector(".xm-combo"); c.hidden = COMBO < 2; c.textContent = COMBO + " in a row"; if (COMBO > 1 && GEO.fx) GEO.fx(c, "pop");
    if (ok && COMBO && COMBO % 5 === 0 && GEO.toast) GEO.toast(COMBO + " in a row!", true);
    if (ok && navigator.vibrate) try { navigator.vibrate(12); } catch (x) {}
    fb.className = "fb " + (ok ? "good" : "bad"); fb.hidden = false;
    fb.innerHTML = "<b>" + (ok ? shuffle(["Right.", "Yes.", "Got it.", "Exactly."])[0] : "Not quite.") + "</b> " + (msg ? msg + " " : "") + (it.why ? rich(it.why) : "") + (!ok && quizzable(it) && P.kind !== "mock" ? " <span class='xm-back'>It comes back in a moment.</span>" : "");
    ready();
  }
  function finish() {
    var P = PLAY, l = P.l, h; PLAY = P;
    if (P.kind !== "lesson" && (P.mark || P.back || F && !ALL)) { setEnd(P); return; }
    if (P.kind !== "lesson") {
      var sc = Math.round(P.first / P.tasks * 100), pass = (C.mock && C.mock.pass) || 50;
      h = "<h1>" + (P.kind === "mock" ? sc + "%" : P.first + " of " + P.tasks) + "</h1><p>" + (P.kind === "mock" ? (C.mock && C.mock.note ? esc(C.mock.note) + " " : sc >= pass ? "You reached the pass mark (" + pass + "%). " : "The pass mark is " + pass + "%. ") + (sc < 100 ? "Every miss is saved in your mixed review. " : "") + "This is practice: the real questions will differ." : (P.kind === "practice" ? "right the first time in " + esc(P.u.title) + ". The next round brings different ones." : "right the first time. Mixing topics is what makes them stick.")) + "</p>";
      if (P.kind === "mock") h += '<ul class="xm-res">' + Object.keys(P.units).map(function (k) { var u = P.units[k]; return "<li><span>" + esc(k) + "</span><b>" + u[0] + " / " + u[1] + "</b></li>"; }).join("") + "</ul>";
      if (sc >= pass && GEO.confetti) GEO.confetti();
      if (P.kind === "mock") h += '<button class="btn xm-go" data-x="map"><b>Back to the map</b></button>';
      else h += '<button class="btn xm-go" ' + (P.u ? 'data-p="' + P.u.id + '"' : 'data-x="review"') + '><b>Another round</b><small>different activities</small></button><button class="ghost" data-x="map">Stop here, everything is saved</button>';
      box.innerHTML = '<div class="card xm-end">' + h + "</div>"; focusGo(); return;
    }
    var fresh = !lDone(l); done()[l.key] = 1; saveP(); LASTL = l;
    if (fresh) { P.xp += 10; if (GEO.xp) GEO.xp(10, "exam mode lesson"); }
    var green = uDone(l.u) && !P.uWas, all = sum(lessons()), now = pct(all), nx = nextLesson(l), us = sum(l.u.lessons), left = us.all - us.n;
    if (green) { if (GEO.xp) GEO.xp(30, "exam mode unit"); P.xp += 30; if (GEO.confetti) GEO.confetti(); }
    OPEN = nx ? nx.u.id : "";
    if (F && !ALL) { endCard("Step done", '<div class="xm-stats"><span><b>+' + P.xp + "</b>XP</span><span><b>" + P.first + "/" + P.tasks + "</b>first try</span><span><b>" + dayN() + "</b>steps today</span></div>"); return; }
    h = '<div class="xm-tick" aria-hidden="true">✓</div><h1>' + (green ? esc(l.u.title) + ": done" : "Lesson done") + "</h1>" +
      '<div class="xm-stats"><span><b>+' + P.xp + "</b>XP</span><span><b>" + P.first + "/" + P.tasks + "</b>first try</span><span><b>" + dayN() + "</b>steps today</span></div>" +
      "<p>" + (green ? C.list.filter(uDone).length + " of " + C.list.length + " big ideas are green now." : esc(l.u.title) + ": " + left + " steps left.") + "</p>" +
      '<div class="xm-big"><b>' + pctTxt(all) + "%</b><span>of " + esc(C.title) + "</span></div>" + bar(now, Math.min(P.was, now)) +
      (nx ? '<button class="btn xm-go" data-l="' + nx.key + '"><b>Next: ' + esc(nx.title) + "</b><small>" + (nx.u !== l.u ? esc(nx.u.title) + " · " : "") + "about " + mins(nx) + " min</small></button>" : "") +
      '<button class="' + (nx ? "ghost" : "btn") + '" data-x="map">' + (nx ? "Stop here, everything is saved" : "Back to the map") + "</button>";
    box.innerHTML = '<div class="card xm-end">' + h + "</div>"; grow(box); focusGo();
  }
  function focusGo() { window.scrollTo(0, 0); var b = box.querySelector(".xm-go"); if (b) b.focus({ preventScroll: true }); }

  /* ---- the activities: ACT[type](host, item, finished(ok, message)) ---- */
  var KIND = { sort: "Sort", order: "Put in order", match: "Match", pick: "Pick one", lie: "Find the false one", fill: "Fill the gaps", label: "Tap the picture", type: "Type it", odd: "Odd one out", pair: "Which one fits?", next: "What comes next?", swap: "Find the swap", cloze: "Finish the word", calls: "Quick calls", flip: "Flashcard" };
  function art(it) { var s = it.art && it.l.u.art && it.l.u.art[it.art]; return s ? '<div class="xm-art">' + s + "</div>" : ""; }
  function ask(it, secret) { return (it.ctx ? '<p class="xm-ctx">' + rich(it.ctx) + "</p>" : "") + '<div class="qtext">' + rich(it.q).replace("{gap}", '<span class="fhint xm-word">' + (it.t === "cloze" ? esc(it.a.charAt(0) + it.a.slice(1).replace(/[^\s-]/g, " _")) : "") + "</span>") + (secret ? '<span class="cand xm-h">' + esc(secret) + "</span>" : "") + "</div>"; }
  function shake(b) { if (GEO.fx) GEO.fx(b, "shake"); }
  /* while an activity is open, never use .ok / .no / disabled on an .opt: lib/wordhelp.js reads those as "answered",
     explains every option and would catch the next tap */
  function flash(b, cls) { b.classList.add(cls); setTimeout(function () { b.classList.remove(cls); }, 420); }
  var ACT = {
    learn: function (h, it) {
      h.innerHTML = '<div class="xm-card"><h2>' + rich(it.h) + "</h2>" + (it.b ? '<div class="why xm-b">' + rich(it.b) + "</div>" : "") + art(it) +
        (it.pts ? '<div class="xm-pts">' + it.pts.map(function (p, i) { return '<div style="animation-delay:' + i * 0.18 + 's"><b>' + rich(p[0]) + '</b><span class="why xm-b">' + rich(p[1]) + "</span></div>"; }).join("") + "</div>" : "") + "</div>";
    },
    sort: function (h, it, fin) {
      var q = shuffle(it.items), n = q.length, errs = 0, lock = false, left = n;
      var tall = it.bins.length > 2 && it.bins.some(function (b) { return plain(b).split(/[\s-]+/).some(function (w) { return w.length > 12; }); }); /* three long names do not fit side by side on a phone */
      h.innerHTML = ask(it) + '<div class="xm-now qtext"></div><p class="xm-left"></p><div class="opts xm-bins' + (tall ? " xm-tall" : "") + '" style="--n:' + it.bins.length + '">' + it.bins.map(function (b, i) { return '<div><button class="opt" data-b="' + i + '">' + rich(b) + '</button><div class="xm-chips"></div></div>'; }).join("") + "</div>";
      var now = h.querySelector(".xm-now"), cnt = h.querySelector(".xm-left"), bins = h.querySelectorAll("[data-b]");
      function show() { now.innerHTML = q.length ? rich(q[0][0]) : ""; now.classList.toggle("gone", !q.length); cnt.textContent = q.length ? left + " left" : ""; if (q.length && GEO.fx) GEO.fx(now, "pop"); }
      h.onclick = function (e) {
        var b = e.target.closest("[data-b]"); if (!b || lock || !q.length) return;
        var x = q[0], good = +b.getAttribute("data-b") === x[1];
        lock = true; setTimeout(function () { lock = false; }, good ? 120 : 650);
        if (good) { q.shift(); left--; flash(b, "xm-good"); b.nextElementSibling.appendChild(el("span", "", rich(x[0]))); show(); if (!q.length) { bins.forEach(function (k) { k.disabled = true; }); fin(errs === 0, errs ? errs + (errs === 1 ? " slip" : " slips") + ", all sorted now." : ""); } }
        else { errs++; flash(b, "xm-bad"); flash(bins[x[1]], "xm-good"); shake(now); setTimeout(function () { q.push(q.shift()); show(); }, 620); }
      };
      show();
    },
    order: function (h, it, fin) {
      var at = 0, errs = 0, here = 0;
      h.innerHTML = ask(it) + art(it) + '<ol class="xm-chain"></ol><div class="opts xm-bank">' + mixed(it.items).map(function (x) { return '<button class="opt" data-i="' + it.items.indexOf(x) + '">' + rich(x) + "</button>"; }).join("") + "</div>";
      var chain = h.querySelector(".xm-chain");
      h.onclick = function (e) {
        var b = e.target.closest("[data-i]"); if (!b || b.disabled) return;
        if (+b.getAttribute("data-i") === at) { chain.appendChild(el("li", "", rich(it.items[at]))); b.remove(); at++; here = 0; h.querySelectorAll(".xm-tip").forEach(function (x) { x.classList.remove("xm-tip"); }); if (at === it.items.length) fin(errs === 0, errs ? "The order is right now." : ""); }
        else { errs++; here++; flash(b, "xm-bad"); shake(b); if (here > 1) h.querySelector('[data-i="' + at + '"]').classList.add("xm-tip"); }
      };
    },
    match: function (h, it, fin) {
      var sel = null, left = it.pairs.length, errs = 0;
      function col(side) { return "<div>" + (side ? mixed(it.pairs) : shuffle(it.pairs)).map(function (p) { return '<button class="opt" data-s="' + side + '" data-i="' + it.pairs.indexOf(p) + '">' + rich(p[side]) + "</button>"; }).join("") + "</div>"; }
      h.innerHTML = ask(it) + '<div class="opts xm-match">' + col(0) + col(1) + "</div>";
      h.onclick = function (e) {
        var b = e.target.closest("[data-s]"); if (!b || b.classList.contains("xm-paired")) return;
        if (!sel || sel.getAttribute("data-s") === b.getAttribute("data-s")) { if (sel) sel.classList.remove("xm-sel"); sel = sel === b ? null : b; if (sel) b.classList.add("xm-sel"); return; }
        var a = sel; sel = null; a.classList.remove("xm-sel");
        if (a.getAttribute("data-i") === b.getAttribute("data-i")) { left--; [a, b].forEach(function (x) { x.setAttribute("aria-disabled", "true"); x.classList.add("xm-paired"); x.setAttribute("data-n", it.pairs.length - left); }); if (!left) fin(errs === 0, errs ? "All matched now." : ""); }
        else { errs++; [a, b].forEach(function (x) { flash(x, "xm-bad"); shake(x); }); }
      };
    },
    /* the activities made by makeBank */
    odd: function (h, it, fin) { choose(h, it, shuffle([it.a].concat(shuffle(it.w).slice(0, 3))), it.a, fin); },
    pair: function (h, it, fin) { choose(h, it, shuffle([it.a].concat(shuffle(it.w).slice(0, 3))), it.a, fin); },
    next: function (h, it, fin) { choose(h, it, shuffle([it.a].concat(shuffle(it.w).slice(0, 3))), it.a, fin); },
    swap: function (h, it, fin) {
      var list = it.items.slice(), a = it.at, sel = null, over = false; list[a] = it.items[a + 1]; list[a + 1] = it.items[a];
      h.innerHTML = ask(it) + art(it) + '<div class="opts xm-swap">' + list.map(function (x, i) { return '<button class="opt" data-i="' + i + '">' + rich(x) + "</button>"; }).join("") + "</div>";
      h.onclick = function (e) {
        var b = e.target.closest("[data-i]"); if (!b || over) return;
        if (sel === b) { b.classList.remove("xm-sel"); sel = null; return; }
        if (!sel) { sel = b; b.classList.add("xm-sel"); return; }
        var i = +sel.getAttribute("data-i"), j = +b.getAttribute("data-i"), ok = Math.min(i, j) === a && Math.max(i, j) === a + 1, bs = h.querySelectorAll("[data-i]");
        over = true; sel.classList.remove("xm-sel"); if (!ok) shake(b);
        bs[a].innerHTML = rich(it.items[a]); bs[a + 1].innerHTML = rich(it.items[a + 1]);
        bs.forEach(function (x, k) { x.disabled = true; if (k === a || k === a + 1) x.classList.add("ok"); });
        fin(ok, ok ? "Now the order is right." : "<b>" + rich(it.items[a]) + "</b> comes before <b>" + rich(it.items[a + 1]) + "</b>.");
      };
    },
    cloze: function (h, it, fin) { ACT.type(h, it, fin); },
    /* a flashcard: a new one is only shown (known already = skip ahead), an old one is turned and judged by the student */
    flip: function (h, it, fin) {
      var c = it.card, back = c.list ? '<ol class="xm-chain">' + c.list.map(function (x) { return "<li>" + rich(x) + "</li>"; }).join("") + "</ol>" : '<div class="xm-back2">' + rich(c.b) + "</div>";
      function show(open) {
        h.innerHTML = '<div class="xm-card xm-flip">' + (c.ctx ? '<p class="xm-ctx">' + rich(c.ctx) + "</p>" : "") + "<h2>" + rich(c.a) + "</h2>" + (open ? back : "") + "</div>" +
          (!open ? '<button class="btn xm-ok" data-f="open">Turn the card</button>' : it.fresh ? '<div class="xm-two"><button class="btn sec" data-f="knew">I knew this</button><button class="btn" data-f="next">Got it</button></div>'
            : '<div class="xm-two"><button class="btn sec" data-f="no">Not yet</button><button class="btn" data-f="yes">I knew it</button></div>');
        h.querySelector(open ? "[data-f=next],[data-f=yes]" : "[data-f]").focus({ preventScroll: true });
      }
      h.onclick = function (e) {
        var b = e.target.closest("[data-f]"); if (!b) return; b = b.getAttribute("data-f");
        if (b === "open") { show(true); return; }
        h.onclick = null;
        if (b === "knew") LOC.box[c.key] = 2; else if (b === "next") LOC.box[c.key] = Math.max(1, LOC.box[c.key] || 0); else grade(c, b === "yes");
        fin(b !== "no");
      };
      show(!!it.fresh);
    },
    /* six quick decisions in a row, each from another activity; each one is remembered on its own */
    calls: function (h, it, fin) {
      var i = 0, good = 0, wait = false, bad = [];
      function show() {
        var c = it.calls[i];
        h.innerHTML = '<div class="qtext">' + rich(c.ctx) + '</div><div class="xm-now qtext">' + rich(c.text) + '</div><p class="xm-left">' + (i + 1) + " of " + it.calls.length + '</p><div class="opts xm-callb">' + c.bins.map(function (b, k) { return '<button class="opt" data-b="' + k + '">' + rich(b) + "</button>"; }).join("") + "</div>";
        if (GEO.fx) GEO.fx(h.querySelector(".xm-now"), "pop"); wait = false;
      }
      function go() {
        if (++i < it.calls.length) { show(); return; }
        h.onclick = null; h.innerHTML = '<div class="qtext">' + good + " of " + it.calls.length + " right</div>" + (bad.length ? '<ul class="xm-res">' + bad.map(function (c) { return "<li><span>" + rich(c.text) + "</span><b>" + rich(c.bins[c.i]) + "</b></li>"; }).join("") + "</ul>" : "");
        fin(bad.length < 2, bad.length ? "The ones you missed come back in a later round." : "");
      }
      h.onclick = function (e) {
        if (e.target.closest(".xm-ok")) { go(); return; }
        var b = e.target.closest("[data-b]"); if (!b || wait) return;
        var c = it.calls[i], ok = +b.getAttribute("data-b") === c.i, was = i; wait = true; saw(c.key);
        h.querySelector('[data-b="' + c.i + '"]').classList.add("xm-good");
        if (ok) { good++; delete LOC.miss[c.key]; saveL(); setTimeout(function () { if (h.isConnected && i === was) go(); }, 450); }
        else {
          bad.push(c); LOC.miss[c.key] = 1; saveL(); b.classList.add("xm-bad"); shake(b);
          h.appendChild(el("p", "xm-note", (c.why ? rich(c.why) : "It is <b>" + rich(c.bins[c.i]) + "</b>."))); h.appendChild(el("button", "btn xm-ok", i + 1 < it.calls.length ? "Next one" : "See the result")); h.lastChild.focus({ preventScroll: true });
        }
      };
      show();
    },
    pick: function (h, it, fin) { choose(h, it, shuffle([it.a].concat(it.w)), it.a, fin); },
    lie: function (h, it, fin) { choose(h, it, shuffle([it.lie].concat(it["true"])), it.lie, fin); },
    fill: function (h, it, fin) {
      var ans = [], parts = it.q.split(/\{([^{}]+)\}/), html = "", i, put = [], over = false;
      for (i = 0; i < parts.length; i++) if (i % 2) { html += '<button class="xm-gap" data-g="' + ans.length + '"></button>'; ans.push(parts[i]); } else html += rich(parts[i]);
      h.innerHTML = '<div class="qtext xm-fill">' + html + '</div><div class="opts xm-bank">' + shuffle(ans.concat(it.extra)).map(function (w, k) { return '<button class="opt" data-w="' + k + '">' + rich(w) + "</button>"; }).join("") + '</div><button class="btn xm-check" hidden>Check</button>';
      var gaps = h.querySelectorAll(".xm-gap"), chk = h.querySelector(".xm-check");
      function draw() { gaps.forEach(function (g, k) { g.innerHTML = put[k] ? put[k].innerHTML : "&nbsp;"; }); h.querySelectorAll("[data-w]").forEach(function (b) { b.classList.toggle("xm-used", put.indexOf(b) >= 0); }); chk.hidden = over || ans.some(function (_, k) { return !put[k]; }); }
      h.onclick = function (e) {
        if (over) return; var w = e.target.closest("[data-w]"), g = e.target.closest("[data-g]"), k;
        if (w && !w.classList.contains("xm-used")) { for (k = 0; k < ans.length && put[k]; k++); if (k < ans.length) put[k] = w; }
        else if (g) put[+g.getAttribute("data-g")] = null;
        else if (e.target.closest(".xm-check")) {
          over = true; var ok = true; draw();
          gaps.forEach(function (x, n) { var r = put[n].innerHTML === rich(ans[n]); x.classList.add(r ? "ok" : "no"); if (!r) ok = false; });
          fin(ok, ok ? "" : "It should be: " + ans.map(function (a) { return "<b>" + rich(a) + "</b>"; }).join(", ") + "."); return;
        }
        draw();
      };
      draw();
    },
    label: function (h, it, fin) {
      var q = shuffle(it.spots), errs = 0, lock = false;
      h.innerHTML = ask(it) + '<p class="xm-now"></p><div class="xm-pic">' + art(it) + it.spots.map(function (s, i) { return '<button class="xm-spot" data-i="' + i + '" style="left:' + s[1] + "%;top:" + s[2] + '%" aria-label="Place ' + (i + 1) + '">?</button>'; }).join("") + '</div><ol class="xm-key"></ol>';
      var now = h.querySelector(".xm-now");
      function show() { now.innerHTML = q.length ? "Tap: <b>" + rich(q[0][0]) + "</b>" : ""; now.classList.toggle("gone", !q.length); }
      h.onclick = function (e) {
        var b = e.target.closest("[data-i]"); if (!b || b.disabled || lock || !q.length) return;
        var want = it.spots.indexOf(q[0]);
        if (+b.getAttribute("data-i") === want) { b.disabled = true; b.classList.add("ok"); /* number on the picture, name below it: names would cover each other and the spots still open */
          var key = h.querySelector(".xm-key"); key.appendChild(el("li", "", rich(q[0][0]))); b.textContent = key.children.length; b.setAttribute("aria-label", plain(q[0][0])); q.shift(); show(); if (!q.length) fin(errs === 0, errs ? "All found now." : ""); }
        else { errs++; lock = true; flash(b, "no"); shake(b); flash(h.querySelector('[data-i="' + want + '"]'), "hot"); setTimeout(function () { lock = false; q.push(q.shift()); show(); }, 650); }
      };
      show();
    },
    type: function (h, it, fin) {
      var over = false, hints = 0;
      h.innerHTML = ask(it, it.a) + '<form class="typein xm-type"><input type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Your answer" placeholder="Type the answer"><button class="btn">Check</button></form><p class="xm-hint"></p><div class="row"><button type="button" class="ghost" data-h>Give me a hint</button><button type="button" class="ghost" data-no>Show the answer</button></div>';
      var f = h.querySelector("form"), inp = h.querySelector("input");
      function end(ok, msg) { over = true; inp.disabled = true; f.querySelector("button").disabled = true; h.querySelector(".row").hidden = true; inp.classList.add(ok ? "ok" : "no"); inp.blur(); fin(ok, msg); }
      f.onsubmit = function (e) { e.preventDefault(); if (over || !inp.value.trim()) return; var r = typed(inp.value, it); end(r > 0, r === 2 ? "" : r === 1 ? "Spelling: <b>" + rich(it.a) + "</b>." : "The answer is <b>" + rich(it.a) + "</b>."); };
      h.querySelector("[data-no]").onclick = function () { if (!over) end(false, "The answer is <b>" + rich(it.a) + "</b>."); };
      h.querySelector("[data-h]").onclick = function () { hints++; var a = plain(it.a), n = it.hint ? hints - 1 : hints; h.querySelector(".xm-hint").innerHTML = (it.hint ? rich(it.hint) + " " : "") + (n > 0 ? "Starts with <b>" + esc(a.slice(0, Math.min(n, a.length - 1))) + "</b>, " + a.replace(/\s/g, "").length + " letters." : ""); inp.focus(); };
      if (window.matchMedia && matchMedia("(hover: hover)").matches) inp.focus({ preventScroll: true });
    }
  };
  function choose(h, it, list, right, fin) {
    h.innerHTML = ask(it) + art(it) + '<div class="opts">' + list.map(function (o, i) { return '<button class="opt" data-o="' + i + '">' + rich(o) + "</button>"; }).join("") + "</div>";
    h.onclick = function (e) {
      var b = e.target.closest("[data-o]"); if (!b || b.disabled) return; var ok = list[+b.getAttribute("data-o")] === right;
      h.querySelectorAll("[data-o]").forEach(function (x) { x.disabled = true; if (list[+x.getAttribute("data-o")] === right) x.classList.add("ok"); });
      if (!ok) { b.classList.add("no"); shake(b); } fin(ok, "");
    };
  }
  /* typed answers: 2 = right, 1 = small typo, 0 = wrong. Another answer of this subject is never "a typo". */
  function norm(s) { return plain(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[₀-₉]/g, function (d) { return d.charCodeAt(0) - 8320; }).replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9.+]+/g, " ").replace(/^(the|a|an) /, "").trim(); }
  function lev(a, b) { var p = [], i, j, c, t; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { c = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, c + (a[i - 1] === b[j - 1] ? 0 : 1)); c = t; } } return p[b.length]; }
  var ANS = null;
  function typed(v, it) {
    var a = norm(v), want = [it.a].concat(it.alt || []).map(norm);
    if (!a) return 0; if (want.indexOf(a) >= 0) return 2;
    if (want.some(function (w) { return !/\d/.test(w) && w.length > 3 && (a === w + "s" || a === w + "es" || w === a + "s"); })) return 2;
    if (!ANS) { ANS = {}; lessons().forEach(function (l) { l.items.forEach(function (x) { if (x.t === "type") ANS[norm(x.a)] = 1; if (x.t === "sort") x.items.forEach(function (y) { ANS[norm(y[0])] = 1; }); if (x.t === "order") x.items.forEach(function (y) { ANS[norm(y)] = 1; });
      if (x.t === "match") x.pairs.forEach(function (y) { ANS[norm(y[0])] = ANS[norm(y[1])] = 1; }); if (x.t === "fill") (x.q.match(/\{[^{}]+\}/g) || []).concat(x.extra).forEach(function (y) { ANS[norm(y.replace(/[{}]/g, ""))] = 1; }); }); }); }
    if (ANS[a]) return 0;
    return want.some(function (w) { return !/\d/.test(w) && w.length > 3 && lev(a, w) <= (w.length <= 6 ? 1 : 2); }) ? 1 : 0;
  }

  /* ---- the study path ("fast" in index.json) ----
     One continuous line through the must-know lessons. The same lesson keys as the full map, so nothing is lost or done twice.
     Steps: lesson | mix (what this part taught, mixed with older things) | try (a few questions in the real exam's form) | link.
     In LOC: words and lists (box, bad), check results (chk), synced by xmSync; on this device only: the round clock (rd), the break (brk) and an open check (ex). */
  var F = null, STEPS = [], ALL = false, PAGE = "", EX = null, MODE = "mix";
  /* "password" in "fast" keeps the path closed until it is typed once on this device (a door sign, not real protection).
     Without it everybody keeps the normal Exam mode map. Take "password" out of index.json to open the path for all. */
  var PKEY = "hubKit.examprep";
  function unlocked() { try { return localStorage.getItem(PKEY) === "1"; } catch (e) { return false; } }
  function buildPath() {
    F = C.fast && (!C.fast.password || unlocked()) ? C.fast : null; STEPS = [];
    if (!F) return;
    F.chapters.forEach(function (c) {
      var ls = [];
      c.steps.forEach(function (x) { var l = byKey("xm-" + x[0]); if (!l) return; ls.push(l); STEPS.push({ k: "lesson", l: l, key: l.key, title: l.title, why: x[1], hint: !!x[2], c: c }); });
      c.ls = ls; if (!ls.length) return;
      STEPS.push({ k: "mix", key: "xm-mix-" + c.id, title: "Mix it up", why: "Everything from this part, in new ways", c: c });
      if (F.tickTry) STEPS.push({ k: "try", key: "xm-try-" + c.id, title: "Try it like in the exam", why: F.tickTry + " questions with ticks", c: c });
      if (c.link) STEPS.push({ k: "link", key: "xm-link-" + c.link.id, title: c.link.title, why: "Like in the exam", hint: true, c: c });
    });
  }
  function door() {
    return C.fast && !F ? '<div class="xm-door"><button class="xm-row" data-k="door"><span><b>New: Exam prep</b><small>one path to a pass, words, mistakes and a check</small></span><span>Open</span></button><form class="xm-type" hidden><input type="password" autocomplete="off" aria-label="Password" placeholder="Password"><button class="btn">Open</button></form></div>' : "";
  }
  function doorForm(e) {
    var f = e.target.closest(".xm-door form"); if (!f) return; e.preventDefault(); var i = f.querySelector("input");
    if (i.value.trim().toLowerCase() !== C.fast.password) { i.value = ""; i.placeholder = "That is not it, try again"; shake(i); return; }
    try { localStorage.setItem(PKEY, "1"); } catch (x) {} ALL = false; LOC.open = 1; saveL(); buildPath(); route(); map(); window.scrollTo(0, 0);
  }
  function sDone(s) { return !!done()[s.key]; }
  function sMins(s) { return s.k === "lesson" ? mins(s.l) : s.k === "link" ? 5 : 3; }
  function pathSum() { return STEPS.reduce(function (a, s) { var n = s.k === "lesson" ? s.l.items.length : 8; a.all += n; a.n += s.k === "lesson" ? lSteps(s.l) : sDone(s) ? n : 0; return a; }, { n: 0, all: 0 }); }

  /* what the one big button does: the path first, then what the last check showed, then mistakes, then a check */
  function upNext() {
    var s = STEPS.filter(function (x) { return !sDone(x); })[0], l, u, c, x = exSaved(), xs = x && x.mark && STEPS.filter(function (y) { return y.key === x.mark; })[0], xc = x && !x.mark && F.checks.filter(function (y) { return y.id === x.id; })[0];
    if (xs || xc) return { t: "Finish: " + (xs || xc).title, sub: "You stopped at question " + (x.i + 1), m: 5, go: function () { if (xs) runStep(xs); else startCheck(xc); } };
    if (s) return { t: s.title, sub: s.c.title, m: sMins(s), go: function () { runStep(s); } };
    while (LOC.todo.length) {
      l = LOC.todo[0].charAt(0) === "x" && byKey(LOC.todo[0]); u = !l && C.list.filter(function (x) { return x.id === LOC.todo[0]; })[0];
      if (l && !lDone(l)) return { t: l.title, sub: "Your last check was weak here", m: mins(l), go: function () { startLesson(l); } };
      if (u && unitPool(u).length > 3) return { t: "Practise " + u.title, sub: "Your last check was weak here", m: 4, go: function () { LOC.todo.shift(); saveL(); startSet("practice", u); } };
      LOC.todo.shift();
    }
    if (badCount() > 4) return { t: "Fix my mistakes", sub: badCount() + " waiting", m: 4, go: startFix };
    c = F.checks.filter(function (x) { return !isReady(x); })[0];
    if (c) return { t: c.title + ": am I ready?", sub: c.n + " questions", m: c.min || Math.ceil(c.n * 0.5), go: function () { startCheck(c); } };
    return { t: "Keep it fresh", sub: "A mix of everything", m: 4, go: function () { startSet("review"); } };
  }
  function runStep(s) {
    if (s.k === "lesson") startLesson(s.l);
    else if (s.k === "mix") startMix(s);
    else if (s.k === "try") startCheck({ id: "try", title: s.title, n: F.tickTry, pass: F.checks[0].pass, tick: true, units: s.c.ls.map(function (l) { return l.u.id; }) }, s.key);
    else { var k = s.c.link; box.innerHTML = '<div class="card xm-end"><h1>' + esc(k.title) + "</h1><p>" + esc(k.text) + '</p><a class="btn xm-go" href="' + esc(k.href) + '"><b>Open it</b></a><button class="btn sec" data-k="link:' + s.key + '">I did a round</button> <button class="ghost" data-k="home">Back</button></div>'; PAGE = "link"; focusGo(); }
  }
  function goNext() { var n = upNext(); if (LOC.brk) { delete LOC.brk; saveL(); } n.go(); }

  /* rounds: about 10 minutes of real work, then a break. Time without a tap counts for one minute at most. */
  var ROUND = 10 * 60000;
  function clock() {
    var t = Date.now(), r = LOC.rd, gap = t - r.last;
    if (r.day !== today()) { r.day = today(); r.n = 0; r.ms = 0; }
    if (gap > 20 * 60000) r.ms = 0; else if (gap > 0) r.ms += Math.min(gap, 60000);
    r.last = t;
  }
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
  function every(node, fn) { fn(); var t = setInterval(function () { if (!node.isConnected || fn() === false) clearInterval(t); }, 500); }
  function startBreak() { var r = LOC.rd; r.ms = 0; r.n++; LOC.brk = Date.now() + (r.n % 4 ? 5 : 15) * 60000; saveL(); map(); window.scrollTo(0, 0); }
  function breakScreen() {
    PAGE = "break";
    box.innerHTML = '<div class="card xm-end"><h1>Break</h1><div class="xm-clock"></div><p>Round ' + LOC.rd.n + ' is done and saved. Stand up, drink some water, look out of the window.</p><button class="btn xm-go" data-k="next"><b></b><small></small></button><button class="ghost" data-k="nobreak">Back to the start page</button></div>';
    var c = box.querySelector(".xm-clock"), b = box.querySelector(".xm-go b"), n = upNext(); box.querySelector(".xm-go small").textContent = "Next: " + plain(n.t);
    every(c, function () {
      var left = (LOC.brk || 0) - Date.now(); c.textContent = left > 0 ? mmss(left) : "Ready?"; b.textContent = left > 0 ? "Start early" : "Start the next round";
      if (left <= 0) { if (navigator.vibrate) try { navigator.vibrate(200); } catch (e) {} return false; }
    });
  }

  function nextBtn(first) { var n = upNext(); return '<button class="btn xm-go" data-k="next"><b>' + (first || "Next") + "</b><small>" + esc(n.t) + " · about " + n.m + " min</small></button>"; }
  function home() {
    if (LOC.brk) { if (LOC.brk > Date.now() - 30 * 60000) { breakScreen(); return; } delete LOC.brk; saveL(); }
    xmSync(true);
    var s = pathSum(), left = STEPS.filter(function (x) { return !sDone(x); }), m = left.reduce(function (a, x) { return a + sMins(x); }, 0), bad = badCount(), w = words(), kn = w.filter(isKnown).length, mem = memos().reduce(function (a, d) { return a.concat(d.cards); }, []);
    SHOWN = sum(lessons()).n; LOC.pv = { p: pct(s), m: m, ready: F.checks.every(isReady), bad: bad }; write(LKEY, LOC); /* for the overview page of the family hub */
    box.innerHTML = '<div class="xm-top"><h1>' + esc(C.title) + '</h1><button class="ghost" data-x="exit">Lessons and slides</button></div>' +
      '<div class="card xm-hero"><div class="xm-big"><b>' + pctTxt(s) + "%</b><span>" + (s.n < s.all ? "of the way to passing" : "of the path is done") + "</span></div>" + bar(pct(s)) +
      '<p class="xm-min">' + (left.length ? "About " + (m > 75 ? Math.round(m / 30) / 2 + " hours" : m + " minutes") + " of learning left, in rounds of 10 minutes." : F.checks.every(isReady) ? "You passed the check twice in a row, with points to spare. Move on to your next exam." : "The whole path is done. Now make sure with the check.") + "</p>" + nextBtn(s.n ? "Continue" : "Start") + "</div>" +
      '<div class="xm-tiles"><button data-k="words"><b>Words</b><small>' + kn + " of " + w.length + ' known</small></button><button data-k="fix"' + (bad ? ' class="hot"' : "") + "><b>Mistakes</b><small>" + (bad ? bad + " to fix" : "none waiting") + '</small></button><button data-k="memo"><b>Memorise</b><small>' + mem.filter(isKnown).length + " of " + mem.length + " known</small></button></div>" +
      '<button class="xm-row" data-k="ready"><span><b>Am I ready?</b><small>' + esc(F.checks.map(function (c) { return c.title + ": " + lastTxt(c); }).join(" · ")) + "</small></span><span>Check</span></button>" +
      '<div class="xm-links"><button data-k="list">See the whole path</button><button data-k="all">Everything, also the extra lessons</button></div>';
  }
  function sub(title, html) { map0(); box.innerHTML = '<div class="xm-top"><h1>' + title + '</h1><button class="ghost" data-k="home">Back</button></div>' + html; window.scrollTo(0, 0); }
  function map0() { PLAY = null; EX = null; document.body.classList.remove("xm-play"); }
  function pathList() {
    PAGE = "list"; var nx = STEPS.filter(function (x) { return !sDone(x); })[0];
    sub("The whole path", '<p class="lede">' + esc(F.note || "") + "</p>" + F.chapters.map(function (c) {
      return '<h2 class="xm-chap">' + esc(c.title) + '</h2><div class="xm-ls" style="padding:0">' + STEPS.filter(function (s) { return s.c === c; }).map(function (s) {
        var d = sDone(s); return '<button data-k="step:' + STEPS.indexOf(s) + '" class="' + (d ? "done" : s === nx ? "some" : "") + '"><span>' + (d ? "✓" : "") + '</span><span class="xm-sn">' + esc(s.title) + '<small class="xm-why' + (s.hint ? " t" : "") + '">' + esc(s.why) + "</small></span><small>" + (d ? "again" : sMins(s) + " min") + "</small></button>";
      }).join("") + "</div>";
    }).join(""));
  }

  /* the end of a step: one big button. After about 10 minutes that button is a break. */
  function endCard(title, mid, extra) {
    clock(); saveL(); xmSync(true); PAGE = "end";
    var s = pathSum(), over = LOC.rd.ms >= ROUND, r = Math.min(10, Math.floor(LOC.rd.ms / 60000));
    box.innerHTML = '<div class="card xm-end"><div class="xm-tick" aria-hidden="true">✓</div><h1>' + title + "</h1>" + (mid || "") + '<div class="xm-big"><b>' + pctTxt(s) + "%</b><span>" + (s.n < s.all ? "of the way to passing" : "of the path is done") + "</span></div>" + bar(pct(s)) +
      '<p class="xm-min">' + (over ? "That was a full round. A short break now helps it stick." : "This round: " + r + " of 10 minutes") + "</p>" +
      (over ? '<button class="btn xm-go" data-k="break"><b>Take a break</b><small>' + ((LOC.rd.n + 1) % 4 ? 5 : 15) + ' minutes</small></button><button class="btn sec" data-k="next">Keep going</button> ' : (extra || "") + nextBtn()) +
      '<button class="ghost" data-k="home">Stop here, everything is saved</button></div>'; grow(box); focusGo();
  }
  function setEnd(P) {
    var again = "";
    if (P.mark) { done()[P.mark] = 1; saveP(); }
    if (P.kind === "drill" && P.redo) { REDO = P.redo; again = '<button class="btn xm-go" data-k="redo"><b>Another round</b><small>' + esc(P.name) + "</small></button>"; }
    if (P.kind === "fix" && badCount()) again = '<button class="btn xm-go" data-k="fix"><b>Fix more</b><small>' + badCount() + " left</small></button>";
    if (again) { /* in Words, Mistakes and Memorise the next round is the main button */
      clock(); saveL(); xmSync(true); PAGE = "end"; var over = LOC.rd.ms >= ROUND;
      box.innerHTML = '<div class="card xm-end"><div class="xm-tick" aria-hidden="true">✓</div><h1>' + P.first + " of " + P.tasks + "</h1><p>right the first time. The missed ones come back sooner.</p>" + (over ? '<button class="btn xm-go" data-k="break"><b>Take a break</b><small>That was a full round</small></button>' : "") + (over ? again.replace("xm-go", "sec") : again) + ' <button class="btn sec" data-k="next">Back on the path</button> <button class="ghost" data-k="home">Stop here</button></div>'; focusGo(); return;
    }
    endCard(P.kind === "fix" ? "Mistakes fixed" : P.mark ? P.name || "Step done" : "Round done", "<p><b>" + P.first + " of " + P.tasks + "</b> right the first time.</p>");
  }
  function playSet(kind, q, more) { /* q: [{ it, tag }] */
    if (!q.length) return; PAGE = "";
    PLAY = Object.assign({ kind: kind, q: q, i: 0, n: 0, total: q.length, first: 0, tasks: 0, xp: 0 }, more || {}); play();
  }
  function kindTag(it) { return { it: it, tag: KIND[it.t] }; }
  function startMix(s) {
    var mine = known().filter(function (it) { return s.c.ls.indexOf(it.l) >= 0; }), miss = pick(mine.filter(function (it) { return LOC.miss[it.key]; }), 3);
    var q = miss.concat(pick(mine.filter(function (it) { return !LOC.miss[it.key]; }), 6 - miss.length)), old = pick(known().filter(function (it) { return s.c.ls.indexOf(it.l) < 0 && quizzable(it); }), 2);
    var w = words().filter(function (c) { return LOC.box[c.key] && !isKnown(c); }).slice(0, 2).map(ask1).filter(Boolean);
    playSet("mix", shuffle(q.concat(old, w)).map(kindTag), { mark: s.key, name: s.c.title + ": done" });
  }

  /* ---- words and lists: cards { key, a: term, b: meaning, ctx, g: group } or { key, a: title, list: [in order] } ----
     box: 1 seen, 2 and 3 answered, 3 or more = known. A wrong answer goes back to 1. */
  var WORDS = null, MEMOS = null, REDO = null;
  function slug(t) { return plain(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40); }
  function item(k) { var m = /^(.+)-(\d+)$/.exec(k), l = m && byKey("xm-" + m[1]); return l && l.items[+m[2]]; }
  function pairsOf(it) { return it && (it.t === "learn" ? it.pts : it.pairs) || []; }
  function decks() {
    if (WORDS) return WORDS; WORDS = []; var skip = F.skipWords || [], had = {};
    (GEO.topics || []).forEach(function (t) {
      var d = { id: t.id, title: t.short || t.title, cards: [] };
      (t.VOC || []).forEach(function (v) { var k = "w-" + slug(v[1]); if (skip.indexOf(v[0]) >= 0 || had[k]) return; had[k] = 1; d.cards.push({ key: k, a: esc(v[1]), b: esc(v[2]), g: t.id + v[0] }); });
      if (d.cards.length) WORDS.push(d);
    });
    if (!WORDS.length) C.list.forEach(function (u) { /* no word lists in this subject: use the names on the cards */
      var d = { id: u.id, title: u.title, cards: [] };
      u.lessons.forEach(function (l) { l.items.forEach(function (it) { (it.pts || []).forEach(function (p) { var k = "w-" + slug(it.h + " " + p[0]); if (had[k]) return; had[k] = 1; d.cards.push({ key: k, a: p[0], b: p[1], ctx: it.h, g: it.key }); }); }); });
      if (d.cards.length) WORDS.push(d);
    });
    return WORDS;
  }
  function words() { return decks().reduce(function (a, d) { return a.concat(d.cards); }, []); }
  function memos() {
    if (MEMOS) return MEMOS;
    return MEMOS = (F.memo || []).map(function (m) {
      var d = { id: m.id, title: m.title, cards: [] }, had = {};
      m.from.forEach(function (k) {
        var it = item(k); if (!it) return;
        if (it.t === "order") { d.cards.push({ key: "m-" + k, a: it.q, list: it.items, src: it, g: k }); return; }
        pairsOf(it).forEach(function (p) { var s = slug(p[0]); if (had[s]) return; had[s] = 1; d.cards.push({ key: "m-" + m.id + "-" + s, a: p[0], b: p[1], g: k, ctx: it.t === "learn" ? it.h : /^Match (them|the pairs|all \w+)\.$/.test(it.q) ? "" : it.q }); });
      });
      return d;
    }).filter(function (d) { return d.cards.length; });
  }
  function isKnown(c) { return (LOC.box[c.key] || 0) > 2; }
  function grade(c, ok) { LOC.box[c.key] = ok ? Math.min(5, (LOC.box[c.key] || 0) + 1) : 1; if (ok) delete LOC.bad[c.key]; else LOC.bad[c.key] = 1; }
  function allCards() { return words().concat(memos().reduce(function (a, d) { return a.concat(d.cards); }, [])); }
  function near(c) { /* cards to pick wrong answers from: the same group first, never one with the same text */
    var d = decks().concat(memos()).filter(function (x) { return x.cards.indexOf(c) >= 0; })[0], a = plain(c.a).toLowerCase(), b = plain(c.b).toLowerCase(), had = {}; had[a] = 1;
    var pool = d.cards.filter(function (x) { var n = plain(x.a).toLowerCase(), ok = !x.list && !had[n] && n.indexOf(a) < 0 && a.indexOf(n) < 0 && plain(x.b).toLowerCase() !== b; if (ok) had[n] = 1; return ok; });
    var g = pool.filter(function (x) { return x.g === c.g; }); return g.length > 1 ? shuffle(g) : shuffle(g).concat(shuffle(pool.filter(function (x) { return x.g !== c.g; })));
  }
  function leaks(c) { return plain(c.b).toLowerCase().split(/[^a-z0-9]+/).some(function (w) { return w.length > 3 && plain(c.a).toLowerCase().split(/[^a-z0-9]+/).indexOf(w) >= 0; }); }
  function canType(c) { var a = plain(c.a).trim(); return a.length < 25 && !/[\/,;=+→:?]/.test(a) && a.split(" ").length < 4 && !leaks(c); }
  var made = {
    flip: function (c, fresh) { return { t: "flip", card: c, fresh: fresh, key: c.key }; },
    pick: function (c, rev) {
      var w = near(c).slice(0, 3); if (w.length < 2) return null;
      return { t: "pick", card: c, key: c.key, ctx: c.ctx, q: rev ? "<b>" + c.a + "</b>" : c.b, a: rev ? c.b : c.a, w: w.map(function (x) { return rev ? x.b : x.a; }) };
    },
    type: function (c) { return canType(c) ? { t: "type", card: c, key: c.key, ctx: c.ctx, q: c.b, a: plain(c.a).replace(/\s*\([^)]*\)/g, "").trim(), alt: [plain(c.a)] } : null; },
    list: function (c) { /* an order: put it in order, then what comes next, then find the swap */
      var L = c.list, b = LOC.box[c.key] || 0, i = Math.floor(Math.random() * (L.length - 1));
      if (b > 1 && L.length > 3 && b % 2 === 0) return { t: "next", card: c, key: c.key, ctx: c.a, q: "Of these, what comes next after <b>" + L[i] + "</b>?", a: L[i + 1], w: L.filter(function (z) { return z !== L[i] && z !== L[i + 1]; }) };
      if (b > 2 && L.length > 3) return { t: "swap", card: c, key: c.key, ctx: c.a, q: "Two neighbours are swapped. Tap both.", items: L, at: i };
      return Object.assign({}, c.src, { card: c, key: c.key, l: c.src.l });
    },
    match: function (cs) { return { t: "match", cards: cs, key: "match", q: "Put the pairs together.", pairs: cs.map(function (c) { return [c.a, c.b]; }) }; }
  };
  function ask1(c) { return c.list ? made.list(c) : (LOC.box[c.key] || 0) > 1 && made.type(c) || made.pick(c) || made.flip(c); }
  function pairable(cs) { var A = {}, B = {}; return cs.filter(function (c) { var a = plain(c.a).toLowerCase(), b = plain(c.b).toLowerCase(); if (c.list || b.length > 90 || A[a] || B[b]) return false; return A[a] = B[b] = 1; }); }
  /* a round: weak cards first, then new ones in the order of the course. In a mix a new card is shown first and asked a moment later. */
  function startDrill(cs, name, mode) {
    var bx = function (c) { return LOC.box[c.key] || 0; }, weak = shuffle(cs.filter(function (c) { return LOC.bad[c.key]; })).concat(shuffle(cs.filter(function (c) { return !LOC.bad[c.key] && bx(c) && !isKnown(c); })));
    var fresh = cs.filter(function (c) { return !bx(c); }), old = shuffle(cs.filter(isKnown)).filter(function (c) { return !LOC.bad[c.key]; }), q = [], set;
    if (mode === "mix") {
      var nw = fresh.slice(0, Math.max(4, 7 - weak.length)), wk = weak.slice(0, 5); set = nw.concat(wk); set = set.concat(old.slice(0, 7 - set.length));
      q = nw.map(function (c) { return made.flip(c, true); }).concat(shuffle(set.map(function (c) { return nw.indexOf(c) >= 0 ? c.list ? made.list(c) : made.pick(c) || made.flip(c) : ask1(c); })));
      var p = pairable(set).slice(0, 4); if (p.length > 2) q.push(made.match(p));
    } else if (mode === "match") {
      set = pairable(weak.concat(fresh, old)).slice(0, 12); while (set.length > 2) q.push(made.match(set.splice(0, 4)));
    } else {
      set = weak.concat(fresh, old); q = set.map(function (c) { return mode === "flip" ? made.flip(c, false) : c.list ? made.list(c) : mode === "type" ? made.type(c) : made.pick(c); }).filter(Boolean).slice(0, 10);
    }
    if (!q.length) { if (GEO.toast) GEO.toast("Nothing here for this way of practising. Try Mix."); return; }
    playSet("drill", q.map(kindTag), { name: name, redo: function () { startDrill(cs, name, mode); } });
  }
  function deckPage(kind) {
    PAGE = kind; var ds = kind === "words" ? decks() : memos(), all = ds.reduce(function (a, d) { return a.concat(d.cards); }, []);
    sub(kind === "words" ? "Words" : "Memorise", '<button class="btn xm-go" data-k="deck:all"><b>Practise</b><small>' + all.filter(isKnown).length + " of " + all.length + " known · about 4 min</small></button>" +
      '<div class="xm-modes" role="group" aria-label="How to practise">' + [["mix", "Mix"], ["flip", "Flashcards"], ["pick", "Multiple choice"], ["type", "Type it"], ["match", "Pairs"]].map(function (m) { return '<button data-k="mode:' + m[0] + '" aria-pressed="' + (MODE === m[0]) + '">' + m[1] + "</button>"; }).join("") + "</div>" +
      ds.map(function (d, i) { var k = d.cards.filter(isKnown).length; return '<button class="xm-row" data-k="deck:' + i + '"><span><b>' + esc(d.title) + "</b></span><span>" + (k === d.cards.length ? "✓ " : "") + k + " of " + d.cards.length + "</span></button>"; }).join("") +
      (kind === "memo" ? (F.memoLinks || []).map(function (x) { return '<a class="xm-row" href="' + esc(x[1]) + '"><span><b>' + esc(x[0]) + "</b></span><span>Open</span></a>"; }).join("") : ""));
  }

  /* ---- mistakes: everything missed in lessons, practice, checks, words and lists, in one place ---- */
  function badCards() { return allCards().filter(function (c) { return LOC.bad[c.key]; }); }
  function badCount() { return Object.keys(LOC.miss).length + badCards().length; }
  function lessonReview() { try { return (GEO._getState().review || []).length; } catch (e) { return 0; } }
  function startFix() {
    var it = pick(everything().filter(function (x) { return LOC.miss[x.key]; }), 6), cs = shuffle(badCards()).slice(0, 10 - it.length).map(ask1), bad = CALLS.filter(function (c) { return LOC.miss[c.key]; }), run = pick(bad, 6);
    if (run.length && run.length < 4) run = run.concat(pick(CALLS.filter(function (c) { return lDone(c.l) && run.indexOf(c) < 0; }), 4 - run.length));
    var q = shuffle(it.concat(cs)); if (run.length) q.push({ t: "calls", calls: shuffle(run), l: run[0].l, key: "calls" });
    if (q.length) { playSet("fix", q.map(kindTag)); return; }
    PAGE = "fix"; var n = lessonReview();
    sub("Mistakes", '<div class="card"><p><b>Nothing to fix right now.</b> Everything you get wrong lands here and stays until you get it right.</p>' + (n ? "" : '<button class="btn" data-k="next">Back on the path</button>') + "</div>" + (n ? '<button class="xm-row" data-k="lreview"><span><b>From the normal lessons</b><small>questions you missed there</small></span><span>' + n + "</span></button>" : ""));
  }

  /* ---- "Am I ready?": like the real test. No help and no answers until the end, and you can go back. ---- */
  function hist(c) { return Array.isArray(LOC.chk[c.id]) ? LOC.chk[c.id] : []; }
  function need(c) { var w = c.weekly; return w && LOC.pts > 0 ? Math.max(5, Math.min(100, Math.ceil((w.need - LOC.pts) / w.exam * 100))) : c.pass; }
  function lastTxt(c) { var h = hist(c); return isReady(c) ? "ready" : h.length ? "last " + h[h.length - 1] + "%" : "not tried yet"; }
  function isReady(c) { var h = hist(c).slice(-2), n = Math.min(100, need(c) + 10); return h.length === 2 && h.every(function (x) { return x >= n; }); }
  function readyPage() {
    PAGE = "ready";
    sub("Am I ready?", F.checks.map(function (c) {
      var h = hist(c), w = c.weekly;
      return '<div class="card"><h2>' + esc(c.title) + "</h2><p>" + esc(c.real || "") + "</p>" +
        (w ? '<label class="xm-pts2"><span>My points from the weekly tests (0 to ' + w.max + ')</span><input type="number" inputmode="numeric" min="0" max="' + w.max + '" data-pts value="' + (LOC.pts || "") + '"></label><p class="xm-need">' + needTxt(c) + "</p>" : "") +
        (h.length ? "<p>Your results: <b>" + h.slice(-5).map(function (x) { return x + "%"; }).join(", ") + "</b>" + (isReady(c) ? ". You are ready." : ". Ready means twice in a row " + Math.min(100, need(c) + 10) + "% or more.") + "</p>" : "") +
        '<button class="btn xm-go" data-k="check:' + F.checks.indexOf(c) + '"><b>Start the check</b><small>' + c.n + " questions" + (c.min ? ", " + c.min + " minutes" : ", no time limit") + "</small></button></div>";
    }).join("") + '<p class="xm-goal">The questions come from the whole course, also from parts the path leaves out. The real questions will differ.</p>');
    var i = box.querySelector("[data-pts]"); if (i) i.oninput = function () { var v = Math.max(0, Math.min(F.checks[0].weekly.max, +i.value || 0)); if (v) LOC.pts = v; else delete LOC.pts; saveL(); box.querySelector(".xm-need").textContent = needTxt(F.checks[0]); };
  }
  function needTxt(c) { var w = c.weekly; return LOC.pts > 0 ? "You need about " + Math.max(0, w.need - LOC.pts) + " of " + w.exam + " points in the exam, so " + need(c) + "% here." : "You need " + w.need + " points in total. Type your points from Moodle to see what the exam still has to give."; }
  var TICK = null;
  function tickItems() {
    return TICK ? Promise.resolve(TICK) : getJSON(F.tick.file).then(function (d) {
      return TICK = d.map(function (q) { var u = C.list.filter(function (x) { return x.id === F.tick.units[q.t]; })[0] || C.list[0]; return { t: "tick", key: "tick-" + q.id, q: esc(q.q), why: esc(q.why), l: { u: u }, multi: true, opts: q.right.map(function (x) { return [esc(x), 1]; }).concat(q.wrong.map(function (x) { return [esc(x), 0]; })) }; });
    });
  }
  function question(it) {
    var o = it.opts || (it.t === "lie" ? [[it.lie, 1]].concat(it["true"].map(function (x) { return [x, 0]; })) : [[it.a, 1]].concat(shuffle(it.w).slice(0, 3).map(function (x) { return [x, 0]; })));
    return { it: it, multi: !!it.multi, o: shuffle(o), sel: [] };
  }
  function startCheck(c, mark) {
    var old = exSaved(); if (old && old.id === c.id && old.mark === mark) { resumeEx(c, old); return; }
    (c.tick ? tickItems() : Promise.resolve(everything())).then(function (all) {
      var pool = all.filter(function (it) { return (!c.units || c.units.indexOf(it.l.u.id) >= 0) && (c.tick || c.kinds.indexOf(it.t) >= 0 && (it.w || it["true"]).length > (it.t === "lie" ? 1 : 2)); }), t = Date.now();
      PAGE = ""; PLAY = { kind: "check" }; EX = { c: c, mark: mark, qs: pick(pool, c.n, true).map(question), i: 0, t0: t, end: c.min ? t + c.min * 60000 : 0 };
      clock(); document.body.classList.add("xm-play"); drawEx();
    }, function () { if (GEO.toast) GEO.toast("The questions could not be loaded. Check the internet and try again."); });
  }
  /* a check left open (phone locked, page closed) goes on where it was; the time keeps running like in the exam */
  function exSaved() { var x = LOC.ex; if (x && (Date.now() - x.t0 > 3 * 3600000 || x.end && Date.now() > x.end)) { delete LOC.ex; saveL(); x = null; } return x || null; }
  function exSave() { var X = EX; LOC.ex = { id: X.c.id, mark: X.mark, step: X.mark || "", i: X.i, t0: X.t0, end: X.end, qs: X.qs.map(function (q) { return { k: q.it.key, o: q.o, sel: q.sel }; }) }; saveL(); }
  function resumeEx(c, x) {
    (c.tick ? tickItems() : Promise.resolve(everything())).then(function (all) {
      var by = {}; all.forEach(function (it) { by[it.key] = it; });
      if (!x.qs.every(function (q) { return by[q.k]; })) { delete LOC.ex; saveL(); startCheck(c, x.mark); return; }
      PAGE = ""; PLAY = { kind: "check" }; EX = { c: c, mark: x.mark, i: x.i, t0: x.t0, end: x.end, qs: x.qs.map(function (q) { return { it: by[q.k], multi: !!by[q.k].multi, o: q.o, sel: q.sel }; }) };
      document.body.classList.add("xm-play"); drawEx();
    }, function () { if (GEO.toast) GEO.toast("The questions could not be loaded. Check the internet and try again."); });
  }
  function drawEx() {
    var X = EX, q = X.qs[X.i], it = q.it, last = X.i === X.qs.length - 1; X.sure = false; clock(); exSave();
    box.innerHTML = '<div class="xm-ph"><button class="xm-x" data-g="stop" aria-label="Stop the check">✕</button><div class="xm-dots">' + X.qs.map(function (y, k) { return '<button data-g="q' + k + '" class="' + (y.sel.length ? "on" : "") + (k === X.i ? " cur" : "") + '" aria-label="Question ' + (k + 1) + (y.sel.length ? ", answered" : "") + '"><i></i></button>'; }).join("") + '</div><span class="xm-time"></span></div>' +
      '<div class="xm-stage"><p class="xm-tag">Question ' + (X.i + 1) + " of " + X.qs.length + (q.multi ? " · tick all that are true" : "") + '</p><div class="xm-act">' + ask(it) + (it.art ? art(it) : "") + '<div class="opts">' + q.o.map(function (o, k) { return '<button class="opt' + (q.sel.indexOf(k) >= 0 ? " xm-sel" : "") + '" data-g="o' + k + '" aria-pressed="' + (q.sel.indexOf(k) >= 0) + '">' + rich(o[0]) + "</button>"; }).join("") + '</div></div></div><div class="xm-foot xm-exf"><button class="btn sec" data-g="back"' + (X.i ? "" : " disabled") + '>Back</button><button class="btn" data-g="' + (last ? "end" : "next") + '">' + (last ? "Finish" : "Next") + "</button></div>";
    var t = box.querySelector(".xm-time"); window.scrollTo(0, 0);
    if (X.end) every(t, function () { if (EX !== X) return false; var left = X.end - Date.now(); t.textContent = mmss(left); t.classList.toggle("low", left < 60000); if (left <= 0) { endEx(true); return false; } });
  }
  function exClick(g, b) {
    var X = EX, q = X.qs[X.i], k = +g.slice(1), open;
    if (g === "next") { X.i++; drawEx(); } else if (g === "back") { X.i--; drawEx(); }
    else if (g === "stop") { if (b.classList.contains("sure")) { delete LOC.ex; saveL(); map(); window.scrollTo(0, 0); } else { b.classList.add("sure"); b.style.width = "auto"; b.style.padding = "0 12px"; b.textContent = "Stop?"; } }
    else if (g === "end") { open = X.qs.filter(function (y) { return !y.sel.length; }).length; if (open && !X.sure) { X.sure = true; b.textContent = open + " empty. Finish?"; } else endEx(false); }
    else if (g.charAt(0) === "q") { X.i = k; drawEx(); }
    else if (g.charAt(0) === "o") {
      if (q.multi) { var at = q.sel.indexOf(k); if (at < 0) q.sel.push(k); else q.sel.splice(at, 1); } else q.sel = [k];
      box.querySelectorAll(".xm-act [data-g]").forEach(function (x, n) { var s = q.sel.indexOf(n) >= 0; x.classList.toggle("xm-sel", s); x.setAttribute("aria-pressed", s); });
      box.querySelectorAll(".xm-dots button")[X.i].classList.toggle("on", !!q.sel.length); exSave();
    }
  }
  function endEx(late) {
    var X = EX, c = X.c, good = 0, by = {}, wrong = [], n = X.qs.length, p, goal = need(c), used = Math.max(1, Math.round((Date.now() - X.t0) / 60000)), h; EX = null; delete LOC.ex; clock();
    X.qs.forEach(function (q) {
      var ok = q.o.every(function (o, k) { return !!o[1] === (q.sel.indexOf(k) >= 0); }), it = q.it, u = it.l.u; saw(it.key);
      by[u.id] = by[u.id] || { u: u, bad: 0 }; if (ok) { good++; delete LOC.miss[it.key]; } else { by[u.id].bad++; wrong.push(q); if (it.t !== "tick") LOC.miss[it.key] = 1; }
    });
    p = Math.round(good / n * 100); if (GEO.xp) GEO.xp(good * 2, "exam check");
    var weak = Object.keys(by).map(function (k) { return by[k]; }).filter(function (x) { return x.bad; }).sort(function (a, b) { return b.bad - a.bad; }).slice(0, 3);
    if (X.mark) { done()[X.mark] = 1; saveP(); }
    else {
      LOC.chk[c.id] = hist(c).concat(p).slice(-10);
      LOC.todo = p >= Math.min(100, goal + 10) ? [] : weak.reduce(function (a, x) { var l = x.u.lessons.filter(function (y) { return !y.check && !lDone(y); })[0]; return a.concat(l ? [l.key] : [], x.u.id); }, []);
    }
    saveL(); xmSync(true); PAGE = "end"; PLAY = null; document.body.classList.remove("xm-play");
    h = '<div class="card xm-end"><h1>' + good + " of " + n + "</h1>" + (late ? "<p>The time is up.</p>" : "") + "<p>" + (p >= goal + 10 ? "Enough to pass this check, with some points to spare." : p >= goal ? "Enough to pass this check, but only just." : "Not enough yet. " + (X.mark ? "This is only a first try." : "You need " + Math.ceil(n * goal / 100) + " of " + n + (c.guess ? ". That is our own target, the real pass mark is not clear." : "."))) + (c.min ? " You used " + Math.min(c.min, used) + " of " + c.min + " minutes." : "") + "</p>" +
      (weak.length && !X.mark ? '<p class="xm-min">Look at these again:</p><ul class="xm-res">' + weak.map(function (x) { return "<li><span>" + esc(x.u.title) + "</span><b>" + x.bad + " wrong</b></li>"; }).join("") + "</ul>" : "") + nextBtn() + '<button class="ghost" data-k="home">Stop here, everything is saved</button></div>' +
      (wrong.length ? '<div class="card"><h2>What was wrong</h2>' + wrong.map(function (q) {
        var r = q.o.filter(function (o) { return o[1]; }), y = q.sel.map(function (k) { return q.o[k]; }).filter(function (o) { return !o[1]; });
        return '<div class="xm-rev">' + (q.it.ctx ? '<p class="xm-ctx">' + rich(q.it.ctx) + "</p>" : "") + "<p>" + rich(q.it.q) + "</p>" + r.map(function (o) { return '<p class="r">Answer: ' + rich(o[0]) + "</p>"; }).join("") + (q.sel.length ? y.map(function (o) { return '<p class="w">You chose: ' + rich(o[0]) + "</p>"; }).join("") : '<p class="w">No answer</p>') + (q.it.why ? "<p>" + rich(q.it.why) + "</p>" : "") + "</div>";
      }).join("") + "</div>" : "");
    box.innerHTML = h; if (p >= goal && GEO.confetti) GEO.confetti(); focusGo();
  }

  function pathClick(b) {
    if (!b) return false; var k = b.getAttribute("data-k"), i = k.indexOf(":"), v = i > 0 ? k.slice(i + 1) : "", ds; if (i > 0) k = k.slice(0, i);
    if (k === "door") { b.nextElementSibling.hidden = !b.nextElementSibling.hidden; if (!b.nextElementSibling.hidden) b.nextElementSibling.querySelector("input").focus(); }
    else if (k === "next") goNext();
    else if (k === "home") { map(); window.scrollTo(0, 0); }
    else if (k === "break") startBreak();
    else if (k === "nobreak") { delete LOC.brk; saveL(); map(); window.scrollTo(0, 0); }
    else if (k === "list") pathList();
    else if (k === "all") { ALL = true; map(); window.scrollTo(0, 0); }
    else if (k === "step") runStep(STEPS[+v]);
    else if (k === "link") { done()[v] = 1; saveP(); endCard("Step done"); }
    else if (k === "words" || k === "memo") deckPage(k);
    else if (k === "mode") { MODE = v; deckPage(PAGE); }
    else if (k === "deck") { ds = PAGE === "words" ? decks() : memos(); startDrill(v === "all" ? ds.reduce(function (a, d) { return a.concat(d.cards); }, []) : ds[+v].cards, v === "all" ? (PAGE === "words" ? "Words" : "Memorise") : ds[+v].title, MODE); }
    else if (k === "redo") { if (REDO) REDO(); }
    else if (k === "fix") startFix();
    else if (k === "lreview") GEO.go("review");
    else if (k === "ready") readyPage();
    else if (k === "check") startCheck(F.checks[+v]);
    return true;
  }

  /* ---- clicks on the map and end screens, routing, the button in the top bar ---- */
  function click(e) {
    var u = e.target.closest("[data-u]"), l = e.target.closest("[data-l]"), p = e.target.closest("[data-p]"), x = e.target.closest("[data-x]");
    if (e.target.closest("[data-g]") && EX) { exClick(e.target.closest("[data-g]").getAttribute("data-g"), e.target.closest("[data-g]")); return; }
    if (pathClick(e.target.closest("[data-k]"))) return;
    if (u) { OPEN = OPEN === u.getAttribute("data-u") ? "" : u.getAttribute("data-u"); var y = window.scrollY; map(); window.scrollTo(0, y); var b = box.querySelector('[data-u="' + u.getAttribute("data-u") + '"]'); if (b) b.focus({ preventScroll: true }); }
    else if (p) startSet("practice", C.list.filter(function (k) { return k.id === p.getAttribute("data-p"); })[0]);
    else if (l) startLesson(byKey(l.getAttribute("data-l")));
    else if (x) { x = x.getAttribute("data-x"); if (x === "exit") leave(); else if (x === "path") { ALL = false; map(); window.scrollTo(0, 0); } else if (x === "review" || x === "mock") startSet(x); else { map(); window.scrollTo(0, 0); } }
  }
  function route() {
    var here = on(), v = view(); v.hidden = !here; document.body.classList.toggle("xm-on", here);
    var b = document.getElementById("xmbtn"); if (b) { b.classList.toggle("on", here); b.textContent = here ? "Exit" : unlocked() ? "Exam prep" : "Exam mode"; }
    if (!here) { PLAY = null; EX = null; document.body.classList.remove("xm-play"); return; }
    document.querySelectorAll("main > .view").forEach(function (s) { if (s !== v) s.hidden = true; });
    if (PLAY) return;
    if (unlocked() && !LOC.open) { LOC.open = 1; saveL(); }
    if (!C) v.innerHTML = '<p class="lede">Loading…</p>';
    load().then(function () { if (on() && !PLAY) { map(); window.scrollTo(0, 0); } }, function (e) { v.innerHTML = '<div class="card"><b>Exam mode could not be loaded.</b><p>' + esc(e.message) + '</p><button class="btn" data-x="exit">Back</button></div>'; });
  }
  function leave() { delete LOC.open; saveL(); GEO.go("home"); }
  function init() {
    view().addEventListener("click", click); view().addEventListener("submit", doorForm);
    var b = el("button", "xm-btn", unlocked() ? "Exam prep" : "Exam mode"); b.id = "xmbtn"; b.type = "button"; b.title = "Only what you need to pass, step by step from zero";
    b.onclick = function () { if (on()) leave(); else GEO.go(HASH); };
    var hud = document.querySelector(".brand .hud"); if (hud) hud.parentNode.insertBefore(b, hud);
    window.addEventListener("hashchange", route);
    if (LOC.open && unlocked() && !location.hash) history.replaceState(null, "", "#" + HASH); /* exam prep was open last time: start there */
    var boot = GEO.boot; GEO.boot = function () { boot.apply(GEO, arguments); route(); };
  }

  var css = el("style"); css.textContent = [
    ".xm-btn{margin-left:auto;border:0;border-radius:6px;padding:7px 14px;font:inherit;font-weight:700;font-size:.92rem;background:var(--acc);color:var(--acc-ink);cursor:pointer;white-space:nowrap}.xm-btn.on{background:var(--soft);color:var(--ink)}.xm-btn~.hud{margin-left:0}",
    "body.xm-on #tabs,body.xm-on #contbar,body.xm-on #foot,body.xm-on #homebtn,body.xm-on #slidesbtn{display:none!important}body.xm-play header.top{display:none}",
    ".xm{max-width:720px;margin:0 auto}.xm button{font-family:inherit;cursor:pointer}.xm-h{display:none!important}.xm small{font-weight:400}",
    ".xm-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.xm-top h1{margin:0}.xm-top+.xm-go,.xm-top+.xm-row,.xm-top+.xm-door,.xm-top+.lede{margin-top:14px}",
    ".xm-big{display:flex;align-items:center;gap:12px;margin-bottom:10px}.xm-big b{font-size:2.6rem;line-height:1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}.xm-big span{line-height:1.25;text-align:left}.xm-big small{color:var(--mute)}",
    ".xm-bar{height:14px;border-radius:7px;background:var(--soft);overflow:hidden}.xm-bar i{display:block;height:100%;min-width:0;border-radius:7px;background:var(--ok);transition:width .9s cubic-bezier(.2,.8,.2,1)}",
    ".xm-facts{display:flex;flex-wrap:wrap;gap:4px 20px;margin:10px 0 16px;color:var(--mute)}.xm-facts b{color:var(--ink)}",
    ".xm-go{display:block;width:100%;padding:16px 18px;text-align:left;font-size:1.15rem}.xm-go b,.xm-go small{display:block}.xm-go small{font-size:.92rem;margin-top:2px}",
    ".xm-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.xm-two small{display:block;color:var(--mute);font-size:.84rem}.xm-goal,.xm-all{margin:14px 0 0;color:var(--mute);font-size:.94rem}.xm-link{margin:14px 0}.xm-link a{display:inline-block;text-decoration:none}",
    ".xm-units{list-style:none;margin:20px 0 0;padding:0;display:grid;gap:10px}.xm-unit{border:1px solid var(--line);border-radius:6px;background:var(--card)}.xm-unit.next{border-color:var(--acc)}.xm-unit.done{border-color:var(--ok);background:var(--ok-soft)}",
    ".xm-uh{display:flex;gap:14px;align-items:center;width:100%;padding:14px;background:none;border:0;color:inherit;font-size:1rem;text-align:left}.xm-n{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:700;background:var(--soft)}.done>.xm-uh .xm-n{background:var(--ok);color:var(--card)}.xm-ut{flex:1;min-width:0}.xm-ut b,.xm-ut small{display:block}.xm-ut b{font-size:1.08rem}.xm-ut small{color:var(--mute);font-size:.9rem;margin:1px 0 8px}.xm-ut .xm-bar{height:8px}.xm-p{font-variant-numeric:tabular-nums;color:var(--mute);font-size:.92rem}",
    ".xm-ls{display:grid;gap:6px;padding:0 14px 14px}.xm-ls button{display:flex;align-items:center;gap:10px;padding:11px 12px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:inherit;font-size:.98rem;text-align:left}.xm-ls button:hover{border-color:var(--acc)}.xm-ls span{flex:none;width:20px;height:20px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;font-size:.72rem;font-weight:700}.xm-ls .some span{border-color:var(--acc)}.xm-ls .done span{background:var(--ok);border-color:var(--ok);color:var(--card)}.xm-ls small{margin-left:auto;color:var(--mute);white-space:nowrap}",
    ".xm-ls .xm-pr{justify-content:space-between;border-color:var(--acc);background:var(--acc-soft)}.xm-pr small{color:var(--ink)}",
    ".xm-soon{padding:14px;border:1px dashed var(--line);border-radius:6px;color:var(--mute)}.xm-soon small{display:block}",
    /* player */
    "body.xm-play main{padding-top:10px}.xm-ph{display:flex;align-items:center;gap:12px;min-height:44px}.xm-x{flex:none;width:40px;height:40px;border:0;border-radius:6px;background:var(--soft);color:var(--ink);font-size:1rem}.xm-segs{flex:1;display:flex;gap:4px}.xm-segs i{flex:1;height:10px;border-radius:5px;background:var(--soft);transition:background .3s}.xm-segs .cur{background:var(--acc);opacity:.45}.xm-segs .on{background:var(--ok)}.xm-combo{font-weight:700;color:var(--ok);white-space:nowrap;font-size:.92rem}.xm-combo[hidden]{display:none}",
    ".xm-stage{padding:18px 0 8px}.xm-tag{margin:0 0 8px;color:var(--acc);font-weight:700;font-size:.94rem}.xm .qtext{font-size:1.18rem;line-height:1.4;margin:0 0 14px}.xm-stage .fb{font-size:1.02rem;margin-top:16px;border-radius:6px;padding:12px 14px}.xm-back{color:var(--mute)}",
    ".xm-foot{position:sticky;bottom:0;padding:12px 0 calc(12px + env(safe-area-inset-bottom));background:var(--bg);z-index:3}body.xm-play .ftimer{display:none}.xm-next:disabled{visibility:hidden}.xm-next{width:100%;padding:15px;font-size:1.08rem}",
    ".xm-card h2{font-size:1.55rem;margin:0 0 10px;line-height:1.2}.xm .why.xm-b{display:block;border:0;background:none;padding:0;margin:0;font-size:1.12rem;line-height:1.55}.xm-pts{display:grid;gap:10px;margin-top:14px}.xm-pts>div{border:1px solid var(--line);background:var(--card);border-radius:6px;padding:12px 14px;animation:biteIn .4s ease both}.xm-pts>div>b{font-size:1.12rem}",
    ".xm .opt{font-size:1.05rem;padding:13px 14px;border-radius:6px;color:var(--ink);line-height:1.3}.xm .opt:disabled{opacity:1}.xm .xm-good{border-color:var(--ok)!important;background:var(--ok-soft)!important}.xm .xm-bad{border-color:var(--no)!important;background:var(--no-soft)!important}",
    ".xm .xm-now{display:block;text-align:center;padding:17px 14px;margin:0 0 4px;border-radius:6px;background:var(--acc-soft);font-size:1.25rem;font-weight:700;max-width:none}.xm .xm-now.gone,.xm p.xm-now.gone{display:none}.xm p.xm-now{font-weight:400;margin-bottom:12px}.xm-left{text-align:center;color:var(--mute);font-size:.88rem;margin:0 0 12px;min-height:1.3em}",
    ".xm .xm-bins{grid-template-columns:repeat(var(--n),minmax(0,1fr));align-items:start}.xm-bins .opt{width:100%;text-align:center;min-height:62px;font-weight:700;overflow-wrap:anywhere}.xm-chips{display:grid;gap:5px;margin-top:6px}.xm-chips span{padding:5px 8px;border-radius:4px;background:var(--ok-soft);font-size:.9rem;text-align:center;overflow-wrap:anywhere}",
    ".xm-chain{margin:0 0 12px;padding:0;list-style:none;counter-reset:c;display:grid;gap:6px}.xm-chain li{counter-increment:c;display:flex;gap:10px;align-items:center;padding:9px 12px;border-radius:6px;background:var(--ok-soft);animation:biteIn .25s ease both}.xm-chain li::before{content:counter(c);font-weight:700;color:var(--ok)}.xm .xm-bank{display:flex;flex-wrap:wrap;gap:8px}.xm-bank>button.opt::before{display:none!important}.xm-tip{border-color:var(--teach)!important;background:var(--teach-soft)!important}",
    ".xm .xm-match{grid-template-columns:1fr 1fr;gap:10px;align-items:start}.xm-match>div{display:grid;gap:8px}.xm-match .opt{min-height:54px;width:100%;overflow-wrap:anywhere}.xm-sel{border-color:var(--acc)!important;background:var(--acc-soft)!important}.xm-paired{border-color:var(--ok)!important;background:var(--ok-soft)!important}.xm-paired::before{content:attr(data-n);font-weight:700;color:var(--ok);margin-right:8px}",
    ".xm .xm-fill{line-height:2.3}.xm-gap{min-width:84px;padding:4px 10px;border:0;border-bottom:2px solid var(--acc);border-radius:4px 4px 0 0;background:var(--acc-soft);color:var(--ink);font-size:1.08rem;font-weight:700;line-height:1.4}.xm-gap.ok{background:var(--ok-soft);border-color:var(--ok)}.xm-gap.no{background:var(--no-soft);border-color:var(--no);text-decoration:line-through}.xm-bank .xm-used{opacity:.25}.xm-check{margin-top:14px}",
    ".xm-pic{position:relative}.xm-art{margin:10px 0}.xm-pic .xm-art{margin:0}.xm-art svg{display:block;width:100%;height:auto;max-height:52vh}.xm-pic .xm-art svg{max-height:none}.xm-spot{position:absolute;transform:translate(-50%,-50%);min-width:36px;height:36px;padding:0 8px;border-radius:18px;border:2px solid var(--acc);background:var(--card);color:var(--ink);font-weight:700;font-size:.92rem;white-space:nowrap}.xm-spot.ok{background:var(--ok);border-color:var(--ok);color:var(--card)}.xm-key{list-style:none;counter-reset:k;margin:12px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px 14px}.xm-key li{counter-increment:k}.xm-key li::before{content:counter(k);display:inline-block;min-width:22px;margin-right:6px;border-radius:11px;text-align:center;font-weight:700;font-size:.84rem;background:var(--ok);color:var(--card)}.xm-spot.no{border-color:var(--no);background:var(--no-soft)}.xm-spot.hot{border-color:var(--ok);background:var(--ok-soft)}",
    ".xm-type{display:flex;gap:8px}.xm-type input{flex:1;min-width:0;font:inherit;font-size:1.12rem;padding:13px 14px;border:1.5px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)}.xm-type input.ok{border-color:var(--ok)}.xm-type input.no{border-color:var(--no)}.xm-hint{min-height:1.4em;margin:8px 0;color:var(--teach)}.xm .row[hidden]{display:none}",
    ".xm-ctx{margin:0 0 4px;color:var(--mute);font-size:.98rem}.xm-word{font-weight:700;color:var(--acc);white-space:nowrap}.xm .xm-swap{display:grid;gap:8px}.xm-swap .opt{width:100%}.xm .xm-callb{display:grid;gap:8px}.xm-callb .opt{width:100%;text-align:center;font-weight:700;overflow-wrap:anywhere}.xm-note{margin:14px 0 10px}.xm-ok{width:100%;padding:15px}",
    ".xm-end{text-align:center;padding:28px 20px}.xm-end h1{margin:0 0 12px}.xm-end .xm-big{justify-content:center;margin-top:18px}.xm-end .xm-go{margin:20px 0 10px}.xm-tick{width:72px;height:72px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;font-size:2.2rem;font-weight:700;background:var(--ok);color:var(--card);animation:xmPop .45s cubic-bezier(.2,1.4,.4,1) both}.xm-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 14px}.xm-stats span{padding:10px 4px;border-radius:6px;background:var(--soft);font-size:.88rem;color:var(--mute)}.xm-stats b{display:block;font-size:1.35rem;color:var(--ink)}.xm-res{list-style:none;padding:0;margin:14px 0;text-align:left}.xm-res li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line)}",
    /* study path */
    ".xm-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:12px 0}.xm-tiles button,.xm-row{border:1px solid var(--line);border-radius:6px;background:var(--card);color:inherit;text-align:left;padding:13px 12px;font-size:1rem}.xm-tiles b,.xm-tiles small,.xm-row b,.xm-row small{display:block}.xm-tiles small,.xm-row small{color:var(--mute);font-size:.84rem;margin-top:2px}.xm-tiles button:hover,.xm-row:hover{border-color:var(--acc)}.xm-tiles .hot{border-color:var(--teach);background:var(--teach-soft)}.xm-tiles .hot small{color:var(--ink)}",
    ".xm-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;margin:0 0 8px;text-decoration:none}.xm-row>span:last-child{flex:none;color:var(--mute);font-size:.9rem;font-variant-numeric:tabular-nums}.xm-links{display:flex;flex-wrap:wrap;gap:4px 18px;margin:14px 0}.xm-links button{background:none;border:0;padding:8px 0;color:var(--mute);text-decoration:underline;text-underline-offset:3px;font-size:.94rem}",
    ".xm-door{margin:0 0 12px}.xm-door form[hidden]{display:none}.xm-hero .xm-big b{font-size:2.2rem}.xm-min{margin:10px 0 14px;color:var(--mute)}.xm-chap{margin:18px 0 6px;font-size:1.05rem}.xm-why{color:var(--mute)}.xm-why.t{color:var(--teach);font-weight:600}.xm-ls .xm-sn{display:block;text-align:left;width:auto;height:auto;border:0;border-radius:0;font-size:.98rem;font-weight:400;flex:1;min-width:0}.xm-ls .done .xm-sn{background:none;color:inherit}.xm-sn small{margin:0;white-space:normal;display:block}",
    ".xm-modes{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.xm-modes button{border:1px solid var(--line);border-radius:6px;background:var(--card);color:inherit;padding:9px 13px;font-size:.94rem}.xm-modes [aria-pressed=true]{border-color:var(--acc);background:var(--acc-soft);font-weight:700}",
    ".xm-flip{border:1px solid var(--line);border-radius:6px;background:var(--card);padding:26px 18px;margin-bottom:14px;min-height:170px;display:flex;flex-direction:column;justify-content:center;text-align:center}.xm-flip .xm-chain{text-align:left;margin:6px 0 0}.xm-back2{font-size:1.12rem;line-height:1.5}",
    ".xm-clock{font-size:3rem;font-weight:700;font-variant-numeric:tabular-nums;margin:6px 0 10px}.xm-time{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.xm-time.low{color:var(--no)}.xm-dots{flex:1;display:flex;flex-wrap:wrap;gap:4px}.xm-dots button{flex:1 0 12px;max-width:34px;height:26px;border:0;padding:8px 0;background:none}.xm-dots i{display:block;height:10px;border-radius:5px;background:var(--soft)}.xm-dots .on i{background:var(--acc)}.xm-dots .cur i{outline:2px solid var(--ink);outline-offset:1px}",
    ".xm-exf{display:grid;grid-template-columns:1fr 2fr;gap:10px}.xm-exf .btn{padding:15px;font-size:1.05rem}.xm-rev{text-align:left;border-top:1px solid var(--line);padding:12px 0}.xm-rev p{margin:0 0 4px}.xm-rev .r{color:var(--ok)}.xm-rev .w{color:var(--no)}.xm-pts2{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:10px 0}.xm-pts2 input{width:90px;font:inherit;padding:10px;border:1.5px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)}",
    "@media (max-width:400px){.xm-tiles{gap:7px}.xm-tiles button{padding:11px 9px;font-size:.94rem}}",
    "@keyframes xmPop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){.xm *{animation:none!important;transition:none!important}}",
    "@media (max-width:520px){.xm .xm-bins[style*=\"3\"]{gap:6px}.xm .xm-bins[style*=\"3\"] .opt{font-size:.86rem;padding:10px 3px}.xm .xm-tall{grid-template-columns:1fr!important}.xm .xm-tall .opt{min-height:0;font-size:1rem!important;padding:12px!important}.xm-tall .xm-chips{display:flex;flex-wrap:wrap}#brandS{display:none}.xm-btn{padding:6px 10px;font-size:.86rem}.xm .opt{padding:12px}.xm-uh{gap:10px;padding:12px}.xm-top .ghost{font-size:.84rem}}"
  ].join("\n"); document.head.appendChild(css);
  window.GEOExam = { load: load, ACT: ACT, typed: typed, bank: function () { return { made: MADE, calls: CALLS }; } };
  init();
})();
