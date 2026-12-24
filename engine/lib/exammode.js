/* Copy of hub-kit/engine/lib/exammode.js: edit there, then copy here (same file in every subject).
   Exam mode (#exammode): its own page for passing the exam from zero. Tiny cards, an activity straight after each
   card, mistakes come back at the end of the lesson, and one progress bar for the whole subject.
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
  (function () { var o = read(KEY); if (o.done && typeof o.done === "object") OWN.done = o.done; var l = read(LKEY); if (l.miss && typeof l.miss === "object") LOC = { miss: l.miss, seen: l.seen && typeof l.seen === "object" ? l.seen : {}, k: +l.k || 0, day: l.day || "", n: +l.n || 0 }; })();
  function done() { return shared ? GEOPath.store().done : OWN.done; }
  function saveP() { if (shared) { GEOPath.save(); return; } write(KEY, OWN); if (window.GEOSync && GEOSync.touch) GEOSync.touch(); }
  if (!shared && window.GEOSync && GEOSync.register) GEOSync.register({
    key: "pt", get: function () { return OWN; },
    set: function (m) { OWN.done = (m && m.done) || {}; OWN.cur = (m && m.cur) || {}; write(KEY, OWN); },
    merge: function (a, b) { a = a || {}; b = b || {}; return { done: Object.assign({}, b.done || {}, a.done || {}), cur: Object.assign({}, b.cur || {}, a.cur || {}) }; }
  });
  /* progress from another device: redraw an open map, only when the numbers really changed */
  var SHOWN = -1;
  if (window.GEOSync && GEOSync.subscribe) GEOSync.subscribe(function () { if (C && PLAY === null && on() && !view().hidden && sum(lessons()).n !== SHOWN) map(); });
  function saveL() { write(LKEY, LOC); }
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
        I.list = us; C = I; makeBank(us.length === I.units.length); return C;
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
  function quizzable(it) { return it.t === "pick" || it.t === "lie" || it.t === "fill" || it.t === "type" || !!it.made; }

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
    if (all) { var ok = {}; everything().concat(CALLS).forEach(function (it) { ok[it.key] = 1; }); ["miss", "seen"].forEach(function (f) { Object.keys(LOC[f]).forEach(function (k) { if (!ok[k]) delete LOC[f][k]; }); }); }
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
    PLAY = null; document.body.classList.remove("xm-play");
    var ls = lessons(), s = sum(ls), p = pct(s), nx = nextLesson(LASTL), green = C.list.filter(uDone).length, started = s.n > 0;
    var known = ls.filter(lDone), miss = Object.keys(LOC.miss).length;
    SHOWN = s.n;
    if (OPEN === null) OPEN = nx ? nx.u.id : "";
    var h = '<div class="xm-top"><h1>Exam mode</h1><button class="ghost" data-x="exit">Back to all lessons</button></div>' +
      '<div class="card xm-hero"><div class="xm-big"><b>' + pctTxt(s) + '%</b><span>of ' + esc(C.title) + '<br><small>' + s.n + " of " + s.all + " steps</small></span></div>" + bar(p) +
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
    var it = e.it, segs = "", k;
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
    var P = PLAY, it = e.it, fb = box.querySelector(".fb");
    if (!e.retry) { P.tasks++; if (ok) P.first++; if (P.units) { var u = P.units[it.l.u.title] = P.units[it.l.u.title] || [0, 0]; u[1]++; if (ok) u[0]++; } }
    COMBO = ok ? COMBO + 1 : 0;
    if (it.t !== "calls") { saw(it.key); saveL(); }
    if (quizzable(it)) { if (ok) { if (LOC.miss[it.key]) { delete LOC.miss[it.key]; saveL(); } } else { LOC.miss[it.key] = 1; saveL(); if (P.kind !== "mock") P.q.push({ it: it, retry: true }); } }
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
  var KIND = { sort: "Sort", order: "Put in order", match: "Match", pick: "Pick one", lie: "Find the false one", fill: "Fill the gaps", label: "Tap the picture", type: "Type it", odd: "Odd one out", pair: "Which one fits?", next: "What comes next?", swap: "Find the swap", cloze: "Finish the word", calls: "Quick calls" };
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

  /* ---- clicks on the map and end screens, routing, the button in the top bar ---- */
  function click(e) {
    var u = e.target.closest("[data-u]"), l = e.target.closest("[data-l]"), p = e.target.closest("[data-p]"), x = e.target.closest("[data-x]");
    if (u) { OPEN = OPEN === u.getAttribute("data-u") ? "" : u.getAttribute("data-u"); var y = window.scrollY; map(); window.scrollTo(0, y); var b = box.querySelector('[data-u="' + u.getAttribute("data-u") + '"]'); if (b) b.focus({ preventScroll: true }); }
    else if (p) startSet("practice", C.list.filter(function (k) { return k.id === p.getAttribute("data-p"); })[0]);
    else if (l) startLesson(byKey(l.getAttribute("data-l")));
    else if (x) { x = x.getAttribute("data-x"); if (x === "exit") GEO.go("home"); else if (x === "review" || x === "mock") startSet(x); else { map(); window.scrollTo(0, 0); } }
  }
  function route() {
    var here = on(), v = view(); v.hidden = !here; document.body.classList.toggle("xm-on", here);
    var b = document.getElementById("xmbtn"); if (b) { b.classList.toggle("on", here); b.textContent = here ? "Exit exam mode" : "Exam mode"; }
    if (!here) { PLAY = null; document.body.classList.remove("xm-play"); return; }
    document.querySelectorAll("main > .view").forEach(function (s) { if (s !== v) s.hidden = true; });
    if (PLAY) return;
    if (!C) v.innerHTML = '<p class="lede">Loading…</p>';
    load().then(function () { if (on() && !PLAY) { map(); window.scrollTo(0, 0); } }, function (e) { v.innerHTML = '<div class="card"><b>Exam mode could not be loaded.</b><p>' + esc(e.message) + '</p><button class="btn" data-x="exit">Back</button></div>'; });
  }
  function init() {
    view().addEventListener("click", click);
    var b = el("button", "xm-btn", "Exam mode"); b.id = "xmbtn"; b.type = "button"; b.title = "Only what you need to pass, step by step from zero";
    b.onclick = function () { GEO.go(on() ? "home" : HASH); };
    var hud = document.querySelector(".brand .hud"); if (hud) hud.parentNode.insertBefore(b, hud);
    window.addEventListener("hashchange", route);
    var boot = GEO.boot; GEO.boot = function () { boot.apply(GEO, arguments); route(); };
  }

  var css = el("style"); css.textContent = [
    ".xm-btn{margin-left:auto;border:0;border-radius:6px;padding:7px 14px;font:inherit;font-weight:700;font-size:.92rem;background:var(--acc);color:var(--acc-ink);cursor:pointer;white-space:nowrap}.xm-btn.on{background:var(--soft);color:var(--ink)}.xm-btn~.hud{margin-left:0}",
    "body.xm-on #tabs,body.xm-on #contbar,body.xm-on #foot,body.xm-on #homebtn,body.xm-on #slidesbtn{display:none!important}body.xm-play header.top{display:none}",
    ".xm{max-width:720px;margin:0 auto}.xm button{font-family:inherit;cursor:pointer}.xm-h{display:none!important}.xm small{font-weight:400}",
    ".xm-top{display:flex;align-items:center;justify-content:space-between;gap:12px}.xm-top h1{margin:0}",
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
    "@keyframes xmPop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){.xm *{animation:none!important;transition:none!important}}",
    "@media (max-width:520px){.xm .xm-bins[style*=\"3\"]{gap:6px}.xm .xm-bins[style*=\"3\"] .opt{font-size:.86rem;padding:10px 3px}.xm .xm-tall{grid-template-columns:1fr!important}.xm .xm-tall .opt{min-height:0;font-size:1rem!important;padding:12px!important}.xm-tall .xm-chips{display:flex;flex-wrap:wrap}#brandS{display:none}.xm-btn{padding:6px 10px;font-size:.86rem}.xm .opt{padding:12px}.xm-uh{gap:10px;padding:12px}.xm-top .ghost{font-size:.84rem}}"
  ].join("\n"); document.head.appendChild(css);
  window.GEOExam = { load: load, ACT: ACT, typed: typed, bank: function () { return { made: MADE, calls: CALLS }; } };
  init();
})();
