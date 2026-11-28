/* Formula panel: a "∑ Formulas" button in the top bar that rolls down the subject's formulas on every screen.
   The formulas themselves live in the subject's lib/formulas-data.js (window.GEOFX), loaded before this file:
     GEOFX = { sections: [{ id, title, page?, imgs?, items?: [{ g } | { id, n, tex }] }], first: "<section id>",
               sheet: true if there is an official sheet (formulas/sheet-pN.jpg) to switch to,
               title, offlineNote, searchHint, sheetAlt, tablesAlt }
   Typed formulas use KaTeX, loaded from cdnjs on first open. lib/apply.js uses the formula ids: keep them stable. */
(function () {
  "use strict";
  var FX = window.GEOFX || { sections: [] };
  var SECTIONS = FX.sections || [];
  var KATEX = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/";
  var KEY = "{{PREFIX}}.fx";
  var st = { sec: FX.first || (SECTIONS[0] && SECTIONS[0].id), view: "typed" };
  try { var saved = JSON.parse(localStorage.getItem(KEY) || "null"); if (saved && saved.sec) st = saved; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }

  var kx = null; // promise for KaTeX
  function loadKatex() {
    if (kx) return kx;
    kx = new Promise(function (ok, bad) {
      var l = document.createElement("link"); l.rel = "stylesheet"; l.href = KATEX + "katex.min.css"; document.head.appendChild(l);
      var s = document.createElement("script"); s.src = KATEX + "katex.min.js";
      s.onload = function () { window.katex ? ok(window.katex) : bad(); };
      s.onerror = function () { kx = null; bad(); };
      document.head.appendChild(s);
    });
    return kx;
  }

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function sec(id) { for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return SECTIONS[i]; return SECTIONS[0]; }

  var panel, body, btn, q;

  function sheetImg(s) {
    if (s.imgs) return s.imgs.map(function (im) {
      var u = "formulas/" + im[0] + ".jpg";
      return '<h4 class="fx-g">' + esc(im[1]) + '</h4><a href="' + u + '" target="_blank" rel="noopener" class="fx-full">Open full size to zoom ↗</a><img class="fx-img" src="' + u + '" alt="' + esc(FX.tablesAlt || "Table: ") + esc(im[1]) + '" loading="lazy">';
    }).join("");
    var src = "formulas/sheet-p" + s.page + ".jpg";
    return '<a href="' + src + '" target="_blank" rel="noopener" class="fx-full">Open full size to zoom ↗</a>' +
      '<img class="fx-img" src="' + src + '" alt="' + esc(FX.sheetAlt || "Sheet page ") + (s.page - 1) + ': ' + esc(s.title) + '" loading="lazy">';
  }

  function render() {
    var s = sec(st.sec), term = (q.value || "").trim().toLowerCase();
    panel.querySelectorAll(".fx-chip").forEach(function (c) { c.setAttribute("aria-pressed", c.getAttribute("data-sec") === s.id ? "true" : "false"); });
    var typed = FX.sheet ? !!s.items : true, view = typed ? (FX.sheet ? st.view : "typed") : "sheet";
    panel.querySelector(".fx-views").hidden = !(FX.sheet && typed);
    panel.querySelectorAll(".fx-view").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-view") === view ? "true" : "false"); });
    q.hidden = !(typed && view === "typed");

    if (view === "sheet") {
      body.innerHTML = (typed || s.imgs ? "" : '<p class="fx-note">Typed version of this section is coming. This is the official sheet you get in the exam.</p>') + sheetImg(s);
      return;
    }
    var html = "", shown = 0, group = "";
    s.items.forEach(function (it) {
      if (it.g) { group = it.g; return; }
      if (term && it.n.toLowerCase().indexOf(term) < 0 && group.toLowerCase().indexOf(term) < 0) return;
      if (group) { html += '<h4 class="fx-g">' + esc(group) + "</h4>"; group = ""; }
      html += '<div class="fx-f"><div class="fx-n">' + esc(it.n) + '</div><div class="fx-tex" data-tex="' + esc(it.tex) + '">' + esc(it.tex) + "</div></div>";
      shown++;
    });
    body.innerHTML = shown ? html : '<p class="fx-note">No formula name matches "' + esc(term) + '".</p>';
    loadKatex().then(function (k) {
      body.querySelectorAll(".fx-tex").forEach(function (e) {
        try { k.render(e.getAttribute("data-tex"), e, { throwOnError: false, displayMode: true }); e.classList.add("ok"); } catch (x) {}
      });
    }).catch(function () {
      body.insertAdjacentHTML("afterbegin", '<p class="fx-note">' + esc(FX.offlineNote || "The formulas need a connection the first time you open them.") + '</p>');
    });
  }

  function open(on) {
    panel.hidden = !on;
    btn.classList.toggle("on", on);
    btn.setAttribute("aria-expanded", on ? "true" : "false");
    if (on) render();
  }

  function init() {
    var hud = document.querySelector(".hud"), top = document.querySelector(".top-in");
    if (!hud || !top) return;
    btn = document.createElement("button");
    btn.className = "hudchip"; btn.id = "fxbtn"; btn.type = "button";
    btn.title = "Formula sheet"; btn.setAttribute("aria-controls", "fxpanel"); btn.setAttribute("aria-expanded", "false");
    btn.textContent = "∑ Formulas";
    hud.insertBefore(btn, hud.firstChild);

    panel = document.createElement("div");
    panel.className = "fxpanel"; panel.id = "fxpanel"; panel.hidden = true;
    panel.setAttribute("role", "region"); panel.setAttribute("aria-label", "Formula sheet");
    panel.innerHTML =
      '<div class="fx-head"><b>' + esc(FX.title || "Formulas") + '</b><span class="fx-views"' + (FX.sheet ? "" : " hidden") + '><button type="button" class="fx-view" data-view="typed">Typed with names</button><button type="button" class="fx-view" data-view="sheet">Official sheet</button></span><button type="button" class="fx-x" aria-label="Close formula sheet">✕</button></div>' +
      '<div class="fx-chips">' + SECTIONS.map(function (s) {
        return '<button type="button" class="fx-chip" data-sec="' + s.id + '">' + esc(s.title) + (s.items ? "" : ' <span class="fx-pg">sheet</span>') + "</button>";
      }).join("") + "</div>" +
      '<input class="fx-q" type="search" placeholder="Find a formula by name' + (FX.searchHint ? ", e.g. " + esc(FX.searchHint) : "") + '" aria-label="Find a formula by name">' +
      '<div class="fx-body"></div>';
    top.insertBefore(panel, document.getElementById("tabs"));
    body = panel.querySelector(".fx-body"); q = panel.querySelector(".fx-q");

    btn.onclick = function (e) { e.stopPropagation(); open(panel.hidden); };
    panel.onclick = function (e) {
      e.stopPropagation();
      var c = e.target.closest(".fx-chip"), v = e.target.closest(".fx-view");
      if (c) { st.sec = c.getAttribute("data-sec"); q.value = ""; save(); render(); body.scrollTop = 0; }
      else if (v) { st.view = v.getAttribute("data-view"); save(); render(); }
      else if (e.target.closest(".fx-x")) { open(false); btn.focus(); }
    };
    q.oninput = render;
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { open(false); btn.focus(); } });
  }

  /* Used by lib/apply.js: render one section's typed formulas into a box, marking some ids. */
  function byId(fid) {
    for (var i = 0; i < SECTIONS.length; i++) {
      var its = SECTIONS[i].items || [];
      for (var j = 0; j < its.length; j++) if (its[j].id === fid) return its[j];
    }
    return null;
  }
  function renderInto(box, secId, mark) {
    var s = sec(secId), html = "";
    if (!s.items) { box.innerHTML = sheetImg(s); return; }
    s.items.forEach(function (it) {
      if (it.g) { html += '<h4 class="fx-g">' + esc(it.g) + "</h4>"; return; }
      var on = mark && it.id && mark.indexOf(it.id) >= 0;
      html += '<div class="fx-f' + (on ? " fx-on" : "") + '" data-fid="' + esc(it.id || "") + '"><div class="fx-n">' + esc(it.n) + '</div><div class="fx-tex" data-tex="' + esc(it.tex) + '">' + esc(it.tex) + "</div></div>";
    });
    box.innerHTML = html;
    loadKatex().then(function (k) {
      box.querySelectorAll(".fx-tex").forEach(function (e) {
        try { k.render(e.getAttribute("data-tex"), e, { throwOnError: false, displayMode: true }); e.classList.add("ok"); } catch (x) {}
      });
    }).catch(function () {});
  }
  function renderIds(box, ids) {
    box.innerHTML = ids.map(function (fid) {
      var it = byId(fid); if (!it) return "";
      return '<div class="fx-f fx-on"><div class="fx-n">' + esc(it.n) + '</div><div class="fx-tex" data-tex="' + esc(it.tex) + '">' + esc(it.tex) + "</div></div>";
    }).join("");
    loadKatex().then(function (k) {
      box.querySelectorAll(".fx-tex").forEach(function (e) {
        try { k.render(e.getAttribute("data-tex"), e, { throwOnError: false, displayMode: true }); e.classList.add("ok"); } catch (x) {}
      });
    }).catch(function () {});
  }
  window.GEOFormulas = { sections: SECTIONS, byId: byId, renderInto: renderInto, renderIds: renderIds };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
