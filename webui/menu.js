// zgui-core/menu.js — the OS-native application menu bar (macOS/Windows/Linux), built from the same
// command set the appShell already owns. window.ZGui.menu.
//
//   ZGui.menu.install(opts, ctx)   — build the native menu and setAsAppMenu(). No-op (returns false)
//                                    unless running under Tauri with window.__TAURI__.menu present,
//                                    so non-Tauri hosts and the headless baseline gate skip cleanly.
//   ZGui.menu.buildSpec(opts, ctx) — the PURE menu spec (a plain tree), no Tauri calls. install()
//                                    realizes this; tests assert against it headlessly.
//
// opts: the appShell options — { brand:{title}, palette:[{label,run,accel?,group?,hint?}], hotkeys,
//       helpUrl?, fileItems?:[{label,run,accel?}], file?:{…handlers} }. ctx: appShell-internal handles
//       — { openSettings, openShortcuts, focusFilter, crt }.
//
// The File menu is the standard macOS File menu with REAL items only. New Window / Close Window / Print
// are universally real (Tauri new-window · predefined close · window.print) and always present; every
// other op appears ONLY when the app wires its opts.file.* handler — no greyed placeholders. opts.fileItems
// appends app-specific actions (e.g. "Save Screenshot"). Handler map (all optional):
//   opts.file = { onNewWindow?, onOpen?, recents?:[{label,run}], onClearRecents?, onSave?, onSaveAs?,
//                 onDuplicate?, onRename?, onMoveTo?, onRevert?:[{label,run}], onExport?, exportAccel?,
//                 onPageSetup?, onPrint? }
//
// Accelerators honor the no-keybinding-masking rule: macOS uses Cmd (never collides with shell/tmux),
// Linux/Windows use Ctrl+Shift (bare Ctrl would mask terminal/shell keys — these apps embed
// terminals). Predefined Edit/Window items (Copy/Paste/Quit/Minimize/…) keep their OS-native
// accelerators, which the platform already routes correctly.
(function () {
  "use strict";
  if (typeof window === "undefined") return;

  var isMac = /Mac/.test((navigator && (navigator.platform || navigator.userAgent)) || "");

  // Universally-real File actions (called at click time, so buildSpec stays pure). New Window opens
  // another instance of the current document; Print prints the webview. Both no-op safely off Tauri.
  function genericNewWindow() {
    try {
      var T = window.__TAURI__;
      if (T && T.webviewWindow && T.webviewWindow.WebviewWindow) {
        new T.webviewWindow.WebviewWindow("win-" + (new Date().getTime()), { url: "index.html" });
      }
    } catch (e) { /* ignore */ }
  }
  function genericPrint() { try { window.print(); } catch (e) { /* ignore */ } }

  // Logical accel spec ("K", ",", "Shift+N", "Shift+/") → platform accelerator string, or undefined.
  // macOS: Cmd(+Shift)+key. Linux/Win: ALWAYS Ctrl+Shift+key (no bare Ctrl → no terminal masking).
  function accel(spec) {
    if (!spec) return undefined;
    var hasShift = /^shift\+/i.test(spec);
    var key = spec.replace(/^shift\+/i, "");
    if (isMac) return (hasShift ? "Cmd+Shift+" : "Cmd+") + key;
    return "Ctrl+Shift+" + key;
  }

  // ── the pure menu spec ───────────────────────────────────────────────────────────────────────
  // Node kinds: {predef:'Copy'|'Quit'|…} · {sep:true} · {id,text,accel?,run} · {text,items:[…]} (submenu)
  function buildSpec(opts, ctx) {
    opts = opts || {}; ctx = ctx || {};
    var Z = window.ZGui || {};
    var title = (opts.brand && opts.brand.title) || "App";
    var palette = Array.isArray(opts.palette) ? opts.palette : [];
    var ownsHotkeys = opts.hotkeys !== false;   // when the view owns ⌘K, don't steal it via the menu
    var subs = [];

    // 1) App menu (first submenu → the bold application menu on macOS).
    var app = { text: title, items: [] };
    app.items.push({ predef: "About" });
    app.items.push({ sep: true });
    app.items.push({ id: "zg:settings", text: "Settings…", accel: accel(","), run: function () { if (ctx.openSettings) ctx.openSettings(); } });
    app.items.push({ sep: true });
    app.items.push({ predef: "Services" });
    app.items.push({ sep: true });
    app.items.push({ predef: "Hide" });
    app.items.push({ predef: "HideOthers" });
    app.items.push({ predef: "ShowAll" });
    app.items.push({ sep: true });
    app.items.push({ predef: "Quit" });
    subs.push(app);

    // 2) File — the standard macOS File menu, REAL items only. New Window / Close Window / Print are
    //    universally live (Tauri new-window · predefined close · window.print); every other op appears
    //    ONLY when the app wires its opts.file.* handler — no greyed placeholders. opts.fileItems appends
    //    extra app actions (e.g. "Save Screenshot").
    var f = opts.file || {};
    var fileItems = Array.isArray(opts.fileItems) ? opts.fileItems : [];
    var recents = Array.isArray(f.recents) ? f.recents : [];
    var reverts = Array.isArray(f.onRevert) ? f.onRevert : [];
    var file = { text: "File", items: [] };
    file.items.push({ id: "zg:file:new", text: "New Window", accel: accel("N"), run: f.onNewWindow || genericNewWindow });
    if (f.onOpen) file.items.push({ id: "zg:file:open", text: "Open…", accel: accel("O"), run: f.onOpen });
    if (recents.length || f.onClearRecents) {
      var recItems = recents.map(function (r, i) { return { id: "zg:file:recent:" + i, text: r.label, run: r.run }; });
      if (f.onClearRecents) { if (recItems.length) recItems.push({ sep: true }); recItems.push({ id: "zg:file:recent:clear", text: "Clear Menu", run: f.onClearRecents }); }
      file.items.push({ text: "Open Recent", items: recItems });
    }
    file.items.push({ sep: true });
    file.items.push({ predef: "CloseWindow" });
    if (f.onSave)      file.items.push({ id: "zg:file:save",   text: "Save",      accel: accel("S"),       run: f.onSave });
    if (f.onSaveAs)    file.items.push({ id: "zg:file:saveas", text: "Save As…",  accel: accel("Shift+S"), run: f.onSaveAs });
    if (f.onDuplicate) file.items.push({ id: "zg:file:dup",    text: "Duplicate", accel: accel("D"),       run: f.onDuplicate });
    if (f.onRename)    file.items.push({ id: "zg:file:rename", text: "Rename…",                            run: f.onRename });
    if (f.onMoveTo)    file.items.push({ id: "zg:file:moveto", text: "Move To…",                           run: f.onMoveTo });
    if (reverts.length) file.items.push({ text: "Revert To", items: reverts.map(function (r, i) { return { id: "zg:file:revert:" + i, text: r.label, run: r.run }; }) });
    if (f.onExport)    file.items.push({ id: "zg:file:export", text: "Export As…", accel: accel(f.exportAccel), run: f.onExport });
    // App-specific File actions.
    if (fileItems.length) {
      file.items.push({ sep: true });
      fileItems.forEach(function (c) {
        if (!c || !c.label) return;
        file.items.push({ id: "zg:file:x:" + (c.label || "").replace(/\W+/g, "_"), text: c.label, accel: accel(c.accel), run: c.run });
      });
    }
    if (f.onPageSetup) file.items.push({ id: "zg:file:pagesetup", text: "Page Setup…", accel: accel("Shift+P"), run: f.onPageSetup });
    file.items.push({ sep: true });
    file.items.push({ id: "zg:file:print", text: "Print…", accel: accel("P"), run: f.onPrint || genericPrint });
    subs.push(file);

    // 3) Edit — all OS-native predefined (no custom accelerators → no terminal masking).
    subs.push({ text: "Edit", items: [
      { predef: "Undo" }, { predef: "Redo" }, { sep: true },
      { predef: "Cut" }, { predef: "Copy" }, { predef: "Paste" }, { predef: "SelectAll" },
    ] });

    // 4) View — appShell's own universal features.
    var view = { text: "View", items: [] };
    if (Z.palette) view.items.push({ id: "zg:palette", text: "Command Palette…", accel: ownsHotkeys ? accel("K") : undefined, run: function () { if (Z.palette && Z.palette.open) Z.palette.open(); } });
    if (ctx.focusFilter) view.items.push({ id: "zg:filter", text: "Find…", accel: accel("F"), run: function () { ctx.focusFilter(); } });
    view.items.push({ sep: true });
    if (ctx.crt || Z.crt) view.items.push({ id: "zg:crt", text: "Toggle CRT Scanlines", run: function () { var c = ctx.crt || (Z.crt && Z.crt({})); if (c) c.toggle(); } });
    if (Z.neonGlow) view.items.push({ id: "zg:neon", text: "Toggle Neon Glow", run: function () { Z.neonGlow.toggle(); } });
    if (Z.colorscheme && Z.colorscheme.schemes) {
      var schemes = Z.colorscheme.schemes, csItems = [];
      Object.keys(schemes).forEach(function (id) {
        csItems.push({ id: "zg:cs:" + id, text: (schemes[id] && schemes[id].label) || id, run: function () { Z.colorscheme.apply(id); } });
      });
      if (csItems.length) view.items.push({ text: "Color Scheme", items: csItems });
    }
    if (view.items.length) subs.push(view);

    // 5) App-specific submenu from the palette commands, grouped by group/hint.
    if (palette.length) {
      var groups = {}, order = [];
      palette.forEach(function (c) {
        if (!c || !c.label) return;
        var g = c.group || c.hint || title;
        if (!groups[g]) { groups[g] = []; order.push(g); }
        groups[g].push({ id: "zg:cmd:" + (c.label || "").replace(/\W+/g, "_"), text: c.label, accel: accel(c.accel), run: c.run });
      });
      // A "Commands" submenu (distinct from the App menu, which already carries the app title); if
      // there are multiple groups, nest each as a sub-submenu. Apps may override the label.
      var cmdLabel = opts.commandsLabel || "Commands";
      if (order.length === 1) {
        subs.push({ text: cmdLabel, items: groups[order[0]] });
      } else {
        subs.push({ text: cmdLabel, items: order.map(function (g) { return { text: g, items: groups[g] }; }) });
      }
    }

    // 6) Window — OS-native. Close Window lives in the File menu (mac convention); Window keeps the
    // window-state items. Predefs the OS doesn't support are skipped by buildNode.
    subs.push({ text: "Window", items: [
      { predef: "Minimize" },
    ] });

    // 7) Help.
    var help = { text: "Help", items: [] };
    if (ctx.openShortcuts || (Z.helpOverlay)) help.items.push({ id: "zg:shortcuts", text: "Keyboard Shortcuts", accel: accel("Shift+/"), run: function () { if (ctx.openShortcuts) ctx.openShortcuts(); else if (Z.helpOverlay && Z.helpOverlay.open) Z.helpOverlay.open([]); } });
    if (opts.helpUrl) help.items.push({ id: "zg:help", text: "Documentation", run: function () { try { if (window.__TAURI__ && window.__TAURI__.opener) window.__TAURI__.opener.openUrl(opts.helpUrl); else window.open(opts.helpUrl, "_blank"); } catch (e) { /* ignore */ } } });
    if (help.items.length) subs.push(help);

    return { submenus: subs };
  }

  // ── realize the spec into a real native menu via the Tauri v2 JS menu API ────────────────────
  function tauriMenu() { return (window.__TAURI__ && window.__TAURI__.menu) || null; }

  async function buildNode(M, node) {
    if (node.sep) return M.PredefinedMenuItem.new({ item: "Separator" });
    if (node.predef) return M.PredefinedMenuItem.new({ item: node.predef });
    if (node.items) {
      var kids = [];
      for (var i = 0; i < node.items.length; i++) {
        try { kids.push(await buildNode(M, node.items[i])); } catch (e) { /* skip unsupported item */ }
      }
      return M.Submenu.new({ text: node.text, items: kids });
    }
    var spec = { id: node.id, text: node.text };
    if (node.run) spec.action = node.run;
    if (node.accel) spec.accelerator = node.accel;
    return M.MenuItem.new(spec);
  }

  async function install(opts, ctx) {
    var M = tauriMenu();
    if (!M || !M.Menu || !M.Submenu || !M.MenuItem || !M.PredefinedMenuItem) return false;
    try {
      var spec = buildSpec(opts, ctx);
      var items = [];
      for (var i = 0; i < spec.submenus.length; i++) {
        try { items.push(await buildNode(M, spec.submenus[i])); } catch (e) { /* skip a broken submenu */ }
      }
      var menu = await M.Menu.new({ items: items });
      await menu.setAsAppMenu();
      // Retain the menu (and its item tree) on a stable global. Tauri v2 routes menu-item `action`
      // callbacks through per-item channels held by these JS objects; if the menu is only a local
      // var it gets GC'd and clicks/accelerators silently stop firing on macOS. Keeping the last
      // installed menu referenced keeps every item's action alive across re-installs.
      try { window.ZGui.__appMenu = menu; } catch (e) { /* ignore */ }
      return true;
    } catch (e) {
      // The native menu is an enhancement; never let it break app boot.
      try { console.warn("ZGui.menu: install failed —", e && e.message); } catch (_) { /* ignore */ }
      return false;
    }
  }

  window.ZGui = window.ZGui || {};
  window.ZGui.menu = { install: install, buildSpec: buildSpec, accel: accel };
})();
