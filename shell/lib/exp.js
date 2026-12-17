/* Experimental lab: an "Exp" button in the header status row of every hub page.
   Locked behind an admin password (only its SHA-256 hash is stored, set by "experimentalHash" in hub.json;
   a hub without it gets no button). Once unlocked on a device, the lab lists experiments.
   First experiment: "New look", a full redesign (lib/exp-look.css) over the same pages, data and sign-in.
   Storage, per device: {{PREFIX}}.exp.unlocked = hash, {{PREFIX}}.exp.look = "1". */
(function () {
  "use strict";
  if (window.__hubExp) return;
  window.__hubExp = true;

  var HASH = "{{EXP_HASH}}";
  var SALT = "{{PREFIX}}.exp|";
  var K_UNLOCK = "{{PREFIX}}.exp.unlocked";
  var K_LOOK = "{{PREFIX}}.exp.look";
  if (!/^[0-9a-f]{64}$/.test(HASH)) return;

  var me = document.currentScript;
  var BASE = me && me.src ? me.src.replace(/lib\/exp\.js(\?.*)?$/, "") : "";

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function unlocked() { return get(K_UNLOCK) === HASH; }
  function lookOn() { return unlocked() && get(K_LOOK) === "1"; }

  /* ---------- the new look ---------- */
  function applyLook(on) {
    var root = document.documentElement;
    var link = document.getElementById("xl-css");
    var fonts = document.getElementById("xl-fonts");
    if (on) {
      if (!fonts) {
        fonts = document.createElement("link");
        fonts.id = "xl-fonts";
        fonts.rel = "stylesheet";
        fonts.href = "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600&display=swap";
        document.head.appendChild(fonts);
      }
      if (!link) {
        link = document.createElement("link");
        link.id = "xl-css";
        link.rel = "stylesheet";
        link.href = BASE + "lib/exp-look.css";
        document.head.appendChild(link);
      } else {
        document.head.appendChild(link); // keep it last so it wins over styles that scripts inject later
      }
      root.classList.add("xl");
    } else {
      root.classList.remove("xl");
      if (link) link.remove();
    }
    var b = document.getElementById("expbtn");
    if (b) b.classList.toggle("xon", !!on);
  }
  if (lookOn()) applyLook(true);
  /* styles injected after load (stats, switcher, focus) go after ours: move ours back to the end once */
  window.addEventListener("load", function () { if (lookOn()) applyLook(true); });

  async function sha(text) {
    if (!(window.crypto && crypto.subtle && window.TextEncoder)) return "";
    var buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
  }

  /* ---------- styles for the button and the lab (work with and without the new look) ---------- */
  var css =
    "#expbtn.xon::after{content:'';display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--ok,#2E7D4F);margin-left:5px;vertical-align:1px}" +
    ".xlab{position:fixed;inset:0;z-index:60;background:rgba(10,12,10,.45);display:flex;align-items:flex-end;justify-content:center;animation:xlabIn .16s cubic-bezier(.2,.7,.2,1)}" +
    ".xlab[hidden]{display:none}" +
    "@media (min-width:640px){.xlab{align-items:center}}" +
    ".xlab-box{background:var(--card,#fff);color:var(--ink,#1a1a1a);width:100%;max-width:560px;max-height:92vh;overflow-y:auto;border-radius:18px 18px 0 0;padding:24px 20px calc(24px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.18);animation:xlabUp .2s cubic-bezier(.2,.7,.2,1)}" +
    "@media (min-width:640px){.xlab-box{border-radius:18px;padding:32px 36px}}" +
    "@keyframes xlabIn{from{opacity:0}to{opacity:1}}@keyframes xlabUp{from{transform:translateY(16px);opacity:.6}to{transform:none;opacity:1}}" +
    "@media (prefers-reduced-motion:reduce){.xlab,.xlab-box{animation:none}}" +
    ".xlab-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}" +
    ".xlab-eye{font-size:.8rem;color:var(--mute,#666);font-weight:600}" +
    ".xlab-x{border:1px solid var(--line,#ddd);background:none;color:var(--ink,#1a1a1a);border-radius:10px;min-width:40px;height:40px;font:inherit;font-size:.9rem;padding:0 12px;cursor:pointer}" +
    ".xlab-x:hover{background:var(--soft,#eee)}" +
    ".xlab h2{font-size:1.6rem;line-height:1.15;margin:0 0 8px;letter-spacing:-.015em}" +
    ".xlab p{color:var(--mute,#666);margin:0 0 12px;max-width:52ch}" +
    ".xlab-form{display:grid;gap:8px;margin-top:20px}" +
    ".xlab-form label{font-size:.85rem;font-weight:600;color:var(--ink,#1a1a1a)}" +
    ".xlab-row{display:flex;gap:8px}" +
    ".xlab-in{flex:1;min-width:0;border:1px solid var(--line,#ccc);background:var(--bg,#fff);color:var(--ink,#1a1a1a);border-radius:10px;padding:11px 12px;font:inherit;font-size:16px}" +
    ".xlab-in:focus{outline:2px solid var(--acc,#2E5E4E);outline-offset:1px;border-color:transparent}" +
    ".xlab-go{border:0;border-radius:10px;padding:0 18px;min-height:44px;font:inherit;font-weight:600;background:var(--acc,#2E5E4E);color:var(--acc-ink,#fff);cursor:pointer}" +
    ".xlab-go:active{transform:scale(.98)}" +
    ".xlab-err{color:var(--no,#B3261E);font-size:.88rem;min-height:1.3em;margin:0}" +
    ".xlab-shake{animation:xlabShake .32s cubic-bezier(.36,.07,.19,.97)}" +
    "@keyframes xlabShake{20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}" +
    ".xlab-list{display:grid;gap:0;margin:20px 0 8px;border-top:1px solid var(--line,#ddd)}" +
    ".xlab-item{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;padding:16px 0;border-bottom:1px solid var(--line,#ddd)}" +
    ".xlab-item b{display:block;font-size:1.02rem;margin-bottom:2px}" +
    ".xlab-item p{margin:0;font-size:.92rem}" +
    ".xlab-item.soon{opacity:.55}" +
    ".xlab-tag{font-size:.75rem;font-weight:600;color:var(--mute,#666);border:1px solid var(--line,#ddd);border-radius:6px;padding:2px 7px;white-space:nowrap}" +
    ".xlab-sw{position:relative;flex:none;width:50px;height:30px;border-radius:999px;border:0;background:var(--line,#ccc);cursor:pointer;transition:background .15s cubic-bezier(.2,.7,.2,1);margin-top:2px}" +
    ".xlab-sw::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .15s cubic-bezier(.2,.7,.2,1)}" +
    ".xlab-sw[aria-checked=true]{background:var(--acc,#2E5E4E)}" +
    ".xlab-sw[aria-checked=true]::after{transform:translateX(20px)}" +
    ".xlab-foot{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:16px;font-size:.85rem;color:var(--mute,#666)}" +
    ".xlab-link{background:none;border:0;padding:6px 0;color:var(--mute,#666);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}" +
    ".xlab-link:hover{color:var(--ink,#1a1a1a)}" +
    "body.xlab-open{overflow:hidden}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- the lab ---------- */
  var lab = null, lastFocus = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function lockedHtml() {
    return (
      '<div class="xlab-hd"><span class="xlab-eye">Experimental</span><button type="button" class="xlab-x" data-x="close" aria-label="Close">Close</button></div>' +
      '<h2 id="xlab-t">We are working on something new</h2>' +
      "<p>A new version of {{HUB_SHORT}} is being built and tested here. This part is not open yet.</p>" +
      '<form class="xlab-form" data-x="form" autocomplete="off">' +
        '<label for="xlab-pw">Admin password</label>' +
        '<div class="xlab-row"><input class="xlab-in" id="xlab-pw" type="password" autocomplete="current-password" enterkeyhint="go" required>' +
        '<button type="submit" class="xlab-go">Unlock</button></div>' +
        '<p class="xlab-err" id="xlab-err" role="alert"></p>' +
      "</form>"
    );
  }

  function openHtml() {
    var on = lookOn();
    return (
      '<div class="xlab-hd"><span class="xlab-eye">Experimental lab</span><button type="button" class="xlab-x" data-x="close" aria-label="Close">Close</button></div>' +
      '<h2 id="xlab-t">Lab</h2>' +
      "<p>Things being tested. They use your real progress and sign-in, so you can study in them as usual. Only this device sees them.</p>" +
      '<div class="xlab-list">' +
        '<div class="xlab-item"><div><b>New look</b><p>A fresh design for the whole app: new type, colour and spacing, calmer cards and clearer buttons. Same lessons, same progress.</p></div>' +
          '<button type="button" class="xlab-sw" role="switch" aria-checked="' + on + '" aria-label="New look" data-x="look"></button></div>' +
        '<div class="xlab-item soon"><div><b>More to come</b><p>New study tools will show up here first.</p></div><span class="xlab-tag">Soon</span></div>' +
      "</div>" +
      '<div class="xlab-foot"><span id="xlab-state">' + (on ? "New look is on." : "Classic look.") + '</span>' +
      '<button type="button" class="xlab-link" data-x="lock">Lock the lab on this device</button></div>'
    );
  }

  function render() {
    lab.querySelector(".xlab-box").innerHTML = unlocked() ? openHtml() : lockedHtml();
    var f = lab.querySelector("#xlab-pw") || lab.querySelector("[data-x=look]");
    if (f) setTimeout(function () { f.focus(); }, 30);
  }

  function openLab() {
    if (!lab) {
      lab = document.createElement("div");
      lab.className = "xlab";
      lab.hidden = true;
      lab.innerHTML = '<div class="xlab-box" role="dialog" aria-modal="true" aria-labelledby="xlab-t"></div>';
      document.body.appendChild(lab);
      lab.addEventListener("click", onClick);
      lab.addEventListener("submit", onSubmit);
      lab.addEventListener("keydown", function (e) { if (e.key === "Escape") closeLab(); });
    }
    lastFocus = document.activeElement;
    render();
    lab.hidden = false;
    document.body.classList.add("xlab-open");
  }

  function closeLab() {
    if (!lab) return;
    lab.hidden = true;
    document.body.classList.remove("xlab-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function onClick(e) {
    if (e.target === lab) return closeLab();
    var t = e.target.closest("[data-x]");
    if (!t) return;
    var x = t.getAttribute("data-x");
    if (x === "close") closeLab();
    else if (x === "look") {
      var on = !lookOn();
      set(K_LOOK, on ? "1" : null);
      applyLook(on);
      t.setAttribute("aria-checked", String(on));
      var s = lab.querySelector("#xlab-state");
      if (s) s.textContent = on ? "New look is on." : "Classic look.";
    } else if (x === "lock") {
      set(K_UNLOCK, null);
      set(K_LOOK, null);
      applyLook(false);
      updateBtn();
      render();
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    var input = lab.querySelector("#xlab-pw");
    var err = lab.querySelector("#xlab-err");
    var h = await sha(SALT + input.value.trim());
    if (h && h === HASH) {
      set(K_UNLOCK, HASH);
      updateBtn();
      render();
    } else {
      err.textContent = h ? "That password is not right." : "This browser cannot check the password.";
      input.value = "";
      var box = lab.querySelector(".xlab-box");
      box.classList.remove("xlab-shake");
      void box.offsetWidth;
      box.classList.add("xlab-shake");
      input.focus();
    }
  }

  function updateBtn() {
    var b = document.getElementById("expbtn");
    if (!b) return;
    b.title = unlocked() ? "Experimental lab" : "Experimental (admin only)";
    b.classList.toggle("xon", lookOn());
  }

  function addButton() {
    var hud = document.querySelector(".top .hud") || document.querySelector(".hud");
    if (!hud || document.getElementById("expbtn")) return !!hud;
    var b = document.createElement("button");
    b.type = "button";
    b.className = "hudchip";
    b.id = "expbtn";
    b.textContent = "Exp";
    b.onclick = openLab;
    hud.appendChild(b);
    updateBtn();
    return true;
  }

  /* other scripts (focus timer) add their chips after load: put ours last */
  function place() {
    if (!addButton()) return;
    var b = document.getElementById("expbtn");
    if (b && b.parentNode && b !== b.parentNode.lastElementChild) b.parentNode.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place);
  else place();
  window.addEventListener("load", function () { setTimeout(place, 0); setTimeout(place, 600); });

  window.HUB_EXP = { open: openLab, close: closeLab, look: lookOn };
})();
