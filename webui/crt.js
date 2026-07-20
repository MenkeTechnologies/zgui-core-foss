// zgui-core/crt.js — the CRT scanline overlay + neon-glow body effect, ported from Audio-Haxor
// (.crt-scanline / .crt-scanline-v + the neonGlow toggle in settings.js). Both persist their on/off
// in localStorage and are part of the required baseline (see ZGui.appShell / ZGui.baseline).
//   ZGui.crt({ on:true }) -> { on(), off(), toggle(), set(bool), isOn() }     // horizontal+vertical scanlines
//   ZGui.neonGlow.set(bool) / .toggle() / .isOn()                              // body neon-glow pulse
(function () {
  "use strict";
  function prefGet(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function prefSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* */ } }

  // ---- CRT scanlines ----
  function crt(opts) {
    opts = opts || {};
    let h = document.querySelector(".zg-crt-h"), v = document.querySelector(".zg-crt-v");
    if (!h) { h = document.createElement("div"); h.className = "zg-crt-h"; h.setAttribute("aria-hidden", "true"); document.body.appendChild(h); }
    if (!v) { v = document.createElement("div"); v.className = "zg-crt-v"; v.setAttribute("aria-hidden", "true"); document.body.appendChild(v); }
    function apply(on) { h.style.display = v.style.display = on ? "" : "none"; prefSet("zguiCrt", on ? "on" : "off"); }
    const initial = opts.on != null ? opts.on : prefGet("zguiCrt", "on") !== "off";
    apply(initial);
    let state = initial;
    return {
      on() { state = true; apply(true); }, off() { state = false; apply(false); },
      toggle() { state = !state; apply(state); return state; },
      set(b) { state = !!b; apply(state); }, isOn() { return state; },
    };
  }

  // ---- neon glow (body class) ----
  function applyNeon(on) { document.documentElement.classList.toggle("zg-neon-glow", on); prefSet("zguiNeon", on ? "on" : "off"); }
  const neonGlow = {
    set(b) { applyNeon(!!b); }, toggle() { const n = prefGet("zguiNeon", "on") !== "off"; applyNeon(!n); return !n; },
    isOn() { return prefGet("zguiNeon", "on") !== "off"; },
  };
  if (typeof document !== "undefined") applyNeon(prefGet("zguiNeon", "on") !== "off");

  window.ZGui = window.ZGui || {};
  window.ZGui.crt = crt;
  window.ZGui.neonGlow = neonGlow;
})();
