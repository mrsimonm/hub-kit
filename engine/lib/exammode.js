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
  var OWN = { done: {}, cur: {} }, LOC = { miss: {}, day: "", n: 0 };
  function read(k) { try { var o = JSON.parse(localStorage.getItem(k) || "null"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var shared = !!(window.GEOPath && GEOPath.store);
  (function () { var o = read(KEY); if (o.done && typeof o.done === "object") OWN.done = o.done; var l = read(LKEY); if (l.miss && typeof l.miss === "object") LOC = { miss: l.miss, day: l.day || "", n: +l.n || 0 }; })();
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
        I.list = us; C = I; return C;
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
  function quizzable(it) { return it.t === "pick" || it.t === "lie" || it.t === "fill" || it.t === "type"; }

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
        (open ? '<div class="xm-ls">' + u.lessons.map(function (l) { return '<button data-l="' + l.key + '" class="' + (lDone(l) ? "done" : lSteps(l) ? "some" : "") + '"><span>' + (lDone(l) ? "✓" : "") + "</span>" + esc(l.title) + "<small>" + (lDone(l) ? "again" : mins(l) + " min") + "</small></button>"; }).join("") + "</div>" : "") + "</li>";
    }).join("") + (C.soon || []).map(function (x) { return '<li class="xm-soon"><b>' + esc(x[0]) + "</b><small>" + esc(x[1]) + "</small></li>"; }).join("") + "</ol>";
    (C.links || []).forEach(function (x) { h += '<p class="xm-link"><a class="btn sec" href="' + esc(x[1]) + '">' + esc(x[0]) + "</a></p>"; });
    box.innerHTML = h;
  }
  function byKey(k) { return lessons().filter(function (l) { return l.key === k; })[0]; }

  /* ---- playing a lesson, a review or a mock test ---- */
  var LASTL = null, COMBO = 0;
  function oldTask(not) {
    var pool = []; lessons().forEach(function (l) { if (lDone(l) && l.u !== not) l.items.forEach(function (it) { if (quizzable(it)) pool.push(it); }); });
    if (!pool.length) return null;
    var m = pool.filter(function (it) { return LOC.miss[it.key]; });
    return shuffle(m.length ? m : pool)[0];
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
  function startSet(kind) {
    var ls = lessons(), pool = [], q;
    ls.forEach(function (l) { if (kind === "mock" || lDone(l)) l.items.forEach(function (it) { if (quizzable(it)) pool.push(it); }); });
    if (kind === "mock") q = spread(pool, mockN());
    else { var m = shuffle(pool.filter(function (it) { return LOC.miss[it.key]; })).slice(0, 6); q = m.concat(spread(pool.filter(function (it) { return m.indexOf(it) < 0; }), 8 - m.length)); q = shuffle(q); }
    if (!q.length) return;
    PLAY = { kind: kind, q: q.map(function (it) { return { it: it, tag: kind === "mock" ? "" : it.l.u.title }; }), i: 0, n: 0, total: q.length, first: 0, tasks: 0, xp: 0, units: {} };
    play();
  }
  function mockN() { return (C.mock && C.mock.n) || 20; }
  /* spread the questions over the units, so neighbours are from different topics */
  function spread(pool, n) {
    var by = {}, out = [], ks, i = 0;
    shuffle(pool).forEach(function (it) { (by[it.l.u.id] = by[it.l.u.id] || []).push(it); });
    ks = shuffle(Object.keys(by));
    while (out.length < n && ks.length) { var k = ks[i % ks.length]; out.push(by[k].pop()); if (!by[k].length) ks.splice(i % ks.length, 1); else i++; }
    return out;
  }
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
      if (LOC.day !== today()) { LOC.day = today(); LOC.n = 0; } LOC.n++; saveL();
      g = it.t === "learn" ? 1 : ok ? 4 : 1;
    } else if (it.t !== "learn" && ok && !P.again) g = 2;
    if (g) { P.xp += g; if (GEO.xp) GEO.xp(g, "exam mode"); }
  }
  function after(e, ok, msg) {
    var P = PLAY, it = e.it, fb = box.querySelector(".fb");
    if (!e.retry) { P.tasks++; if (ok) P.first++; if (P.units) { var u = P.units[it.l.u.title] = P.units[it.l.u.title] || [0, 0]; u[1]++; if (ok) u[0]++; } }
    COMBO = ok ? COMBO + 1 : 0;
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
      h = "<h1>" + (P.kind === "mock" ? sc + "%" : P.first + " of " + P.tasks) + "</h1><p>" + (P.kind === "mock" ? (C.mock && C.mock.note ? esc(C.mock.note) + " " : sc >= pass ? "You reached the pass mark (" + pass + "%). " : "The pass mark is " + pass + "%. ") + (sc < 100 ? "Every miss is saved in your mixed review. " : "") + "This is practice: the real questions will differ." : "right the first time. Mixing topics is what makes them stick.") + "</p>";
      if (P.kind === "mock") h += '<ul class="xm-res">' + Object.keys(P.units).map(function (k) { var u = P.units[k]; return "<li><span>" + esc(k) + "</span><b>" + u[0] + " / " + u[1] + "</b></li>"; }).join("") + "</ul>";
      if (sc >= pass && GEO.confetti) GEO.confetti();
      box.innerHTML = '<div class="card xm-end">' + h + '<button class="btn xm-go" data-x="map"><b>Back to the map</b></button></div>'; focusGo(); return;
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
  var KIND = { sort: "Sort", order: "Put in order", match: "Match", pick: "Pick one", lie: "Find the false one", fill: "Fill the gaps", label: "Tap the picture", type: "Type it" };
  function art(it) { var s = it.art && it.l.u.art && it.l.u.art[it.art]; return s ? '<div class="xm-art">' + s + "</div>" : ""; }
  function ask(it, secret) { return '<div class="qtext">' + rich(it.q) + (secret ? '<span class="cand xm-h">' + esc(secret) + "</span>" : "") + "</div>"; }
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
    if (!ANS) { ANS = {}; lessons().forEach(function (l) { l.items.forEach(function (x) { if (x.t === "type") ANS[norm(x.a)] = 1; if (x.t === "sort") x.items.forEach(function (y) { ANS[norm(y[0])] = 1; }); if (x.t === "order") x.items.forEach(function (y) { ANS[norm(y)] = 1; }); }); }); }
    if (ANS[a]) return 0;
    return want.some(function (w) { return !/\d/.test(w) && w.length > 3 && lev(a, w) <= (w.length <= 6 ? 1 : 2); }) ? 1 : 0;
  }

  /* ---- clicks on the map and end screens, routing, the button in the top bar ---- */
  function click(e) {
    var u = e.target.closest("[data-u]"), l = e.target.closest("[data-l]"), x = e.target.closest("[data-x]");
    if (u) { OPEN = OPEN === u.getAttribute("data-u") ? "" : u.getAttribute("data-u"); var y = window.scrollY; map(); window.scrollTo(0, y); var b = box.querySelector('[data-u="' + u.getAttribute("data-u") + '"]'); if (b) b.focus({ preventScroll: true }); }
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
    ".xm-end{text-align:center;padding:28px 20px}.xm-end h1{margin:0 0 12px}.xm-end .xm-big{justify-content:center;margin-top:18px}.xm-end .xm-go{margin:20px 0 10px}.xm-tick{width:72px;height:72px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;font-size:2.2rem;font-weight:700;background:var(--ok);color:var(--card);animation:xmPop .45s cubic-bezier(.2,1.4,.4,1) both}.xm-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 14px}.xm-stats span{padding:10px 4px;border-radius:6px;background:var(--soft);font-size:.88rem;color:var(--mute)}.xm-stats b{display:block;font-size:1.35rem;color:var(--ink)}.xm-res{list-style:none;padding:0;margin:14px 0;text-align:left}.xm-res li{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid var(--line)}",
    "@keyframes xmPop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){.xm *{animation:none!important;transition:none!important}}",
    "@media (max-width:520px){.xm .xm-bins[style*=\"3\"]{gap:6px}.xm .xm-bins[style*=\"3\"] .opt{font-size:.86rem;padding:10px 3px}.xm .xm-tall{grid-template-columns:1fr!important}.xm .xm-tall .opt{min-height:0;font-size:1rem!important;padding:12px!important}.xm-tall .xm-chips{display:flex;flex-wrap:wrap}#brandS{display:none}.xm-btn{padding:6px 10px;font-size:.86rem}.xm .opt{padding:12px}.xm-uh{gap:10px;padding:12px}.xm-top .ghost{font-size:.84rem}}"
  ].join("\n"); document.head.appendChild(css);
  window.GEOExam = { load: load, ACT: ACT, typed: typed };
  init();
})();
