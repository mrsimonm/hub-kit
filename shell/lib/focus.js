/* Focus timer: a bar fixed to the bottom of every hub page.
   Row 1 "Now": counts up while running, goes back to 0 on every pause.
   Row 2 "Today": the day's total focus time, including the running session.
   Each pause adds the session to today's total. Stored in localStorage under one key,
   so every hub on this device shares the same timer and totals. Storage is per device. */
(function () {
  "use strict";
  var KEY = "hubkit.focus.v1";
  var st = { days: {}, running: false, startedAt: 0 };
  var nowEl = null, dayEl = null, btn = null;

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function fmt(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    return pad(Math.floor(s / 3600)) + ":" + pad(Math.floor((s % 3600) / 60)) + ":" + pad(s % 60);
  }

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || "null");
      if (s && typeof s === "object") {
        st.days = s.days && typeof s.days === "object" ? s.days : {};
        st.running = !!s.running && !!s.startedAt;
        st.startedAt = st.running ? +s.startedAt : 0;
      }
    } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function addTo(t, ms) { if (ms > 0) { var k = dayKey(t); st.days[k] = (st.days[k] || 0) + ms; } }

  /* A running session that crosses midnight is split, so each day keeps its own share. */
  function roll(t) {
    var changed = false;
    while (st.running) {
      var next = new Date(st.startedAt);
      next.setHours(24, 0, 0, 0);
      if (t < next.getTime()) break;
      addTo(st.startedAt, next.getTime() - st.startedAt);
      st.startedAt = next.getTime();
      changed = true;
    }
    return changed;
  }

  function start() {
    st.running = true;
    st.startedAt = Date.now();
    save();
    render();
  }
  function pause() {
    var t = Date.now();
    roll(t);
    addTo(st.startedAt, t - st.startedAt);
    st.running = false;
    st.startedAt = 0;
    save();
    render();
  }

  function render() {
    if (!nowEl) return;
    var t = Date.now();
    if (roll(t)) save();
    var current = st.running ? t - st.startedAt : 0;
    var today = (st.days[dayKey(t)] || 0) + current;
    nowEl.textContent = fmt(current);
    dayEl.textContent = fmt(today);
    btn.textContent = st.running ? "⏸ Pause" : "▶ Start";
    btn.setAttribute("aria-pressed", st.running ? "true" : "false");
  }

  function build() {
    var css = [
      ".ftimer{position:fixed;left:0;right:0;bottom:0;z-index:40;background:var(--card,#FFFFFF);color:var(--ink,#16212A);border-top:1px solid var(--line,#D6DEE2);box-shadow:0 -4px 14px rgba(0,0,0,.08);padding:8px 16px calc(8px + env(safe-area-inset-bottom));font:600 16px/1.3 var(--font-b,system-ui,sans-serif)}",
      ".ftimer-in{max-width:880px;margin:0 auto;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center}",
      ".ftimer-row{display:flex;align-items:baseline;justify-content:space-between;gap:10px;min-width:0}",
      ".ftimer-lab{color:var(--mute,#566673);font-size:.78rem;text-transform:uppercase;letter-spacing:.06em}",
      ".ftimer-time{font-family:var(--font-m,ui-monospace,Menlo,monospace);font-variant-numeric:tabular-nums;font-size:1.1rem;font-weight:700}",
      ".ftimer-day .ftimer-time{font-size:.95rem;color:var(--mute,#566673)}",
      ".ftimer-btn{grid-column:2;grid-row:1 / span 2;border:0;border-radius:10px;padding:10px 14px;font:inherit;font-weight:700;background:var(--acc,#2F5D73);color:var(--acc-ink,#FFFFFF);cursor:pointer;min-width:104px}",
      ".ftimer-btn[aria-pressed=true]{background:var(--soft,#E7ECEE);color:var(--ink,#16212A);border:1px solid var(--line,#D6DEE2)}",
      ".ftimer-btn:focus-visible{outline:3px solid var(--acc,#2F5D73);outline-offset:2px}",
      "body.ftimer-on{padding-bottom:var(--fbh,84px)}",
      /* everything the pages anchor to the bottom moves up by the bar's height, so nothing hides behind it */
      "body.ftimer-on .nav,body.ftimer-on #slidesbtn,body.ftimer-on #slidespanel,body.ftimer-on .toasts,body.ftimer-on .catpop{margin-bottom:var(--fbh,84px)}",
      "body.ftimer-on.slides-on{padding-bottom:calc(50vh + var(--fbh,84px))}body.ftimer-on.slides-on.slides-tall{padding-bottom:calc(88vh + var(--fbh,84px))}",
      "@media (min-width:1100px){body.ftimer-on.slides-on,body.ftimer-on.slides-on.slides-tall{padding-bottom:var(--fbh,84px)}}",
      "html{scroll-padding-bottom:calc(var(--fbh,84px) + 84px)}"
    ].join("");
    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    var bar = document.createElement("div");
    bar.className = "ftimer";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Focus timer");
    bar.innerHTML =
      '<div class="ftimer-in">' +
        '<div class="ftimer-row"><span class="ftimer-lab">Now</span><b class="ftimer-time" id="fbNow">00:00:00</b></div>' +
        '<div class="ftimer-row ftimer-day"><span class="ftimer-lab">Today</span><b class="ftimer-time" id="fbDay">00:00:00</b></div>' +
        '<button type="button" class="ftimer-btn" id="fbBtn" aria-pressed="false">▶ Start</button>' +
      '</div>';
    document.body.appendChild(bar);
    document.body.classList.add("ftimer-on");
    var size = function () { document.documentElement.style.setProperty("--fbh", bar.offsetHeight + "px"); };
    size();
    if (window.ResizeObserver) new ResizeObserver(size).observe(bar);
    else window.addEventListener("resize", size);
    nowEl = document.getElementById("fbNow");
    dayEl = document.getElementById("fbDay");
    btn = document.getElementById("fbBtn");
    btn.addEventListener("click", function () { if (st.running) pause(); else start(); });
  }

  function boot() {
    load();
    build();
    render();
    setInterval(render, 1000);
    document.addEventListener("visibilitychange", render);
    window.addEventListener("storage", function (e) { if (e.key === KEY) { load(); render(); } });
  }

  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();

/* Version badge on the home page: how many saved updates (commits) the published repo has, and the
   date of the newest one. Read from GitHub's public API, so it goes up by itself with every push. */
(function () {
  "use strict";
  var owner = /^([a-z0-9-]+)\.github\.io$/i.exec(location.hostname);
  var repo = location.pathname.split("/")[1];
  if (!owner || !repo) return;
  var KEY = "hubkit.version.v1." + repo;
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var info = null, badge = null;

  function isHome() { return location.hash === "" || location.hash === "#" || location.hash === "#home"; }

  function show() {
    if (!info || !document.body) return;
    if (!badge) {
      var style = document.createElement("style");
      style.textContent = ".verbadge{position:fixed;left:8px;bottom:calc(var(--fbh,0px) + 8px);z-index:39;pointer-events:none;background:var(--card,#FFFFFF);color:var(--mute,#566673);border:1px solid var(--mute,#566673);border-radius:999px;padding:3px 10px;font:700 12px/1.3 var(--font-b,system-ui,sans-serif)}.verbadge[hidden]{display:none}";
      document.head.appendChild(style);
      badge = document.createElement("div");
      badge.className = "verbadge";
      document.body.appendChild(badge);
    }
    var d = new Date(info.d);
    badge.textContent = "v" + info.n + " · " + d.getDate() + " " + MONTHS[d.getMonth()];
    badge.hidden = !isHome();
  }

  /* the last answer is kept for offline use; ask again after 10 minutes (GitHub allows 60 questions an hour) */
  function refresh() {
    if (info && Date.now() - info.at < 600000) return;
    fetch("https://api.github.com/repos/" + owner[1] + "/" + repo + "/commits?per_page=1")
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        var last = /[?&]page=(\d+)>; rel="last"/.exec(r.headers.get("Link") || "");
        return r.json().then(function (list) {
          info = { n: last ? +last[1] : list.length, d: list[0].commit.committer.date, at: Date.now() };
          try { localStorage.setItem(KEY, JSON.stringify(info)); } catch (e) {}
          show();
        });
      })
      .catch(function () { /* offline or rate limit: keep the saved number */ });
  }

  function boot() {
    try { info = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
    show();
    refresh();
    window.addEventListener("hashchange", show);
  }

  if (document.body) boot();
  else document.addEventListener("DOMContentLoaded", boot);
})();
