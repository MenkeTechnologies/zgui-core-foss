# zgui-core-foss

The FOSS core of the **ZGui** cyberpunk web UI toolkit: the load-critical
primitives plus the theme foundation they render against. Plain static JS/CSS —
no build step, no bundler, no `import`. Each component is a self-contained IIFE
that attaches to a global `ZGui` namespace.

This is a permissively-licensed (MIT) subset extracted so that open-source
consumers can vendor the core toolkit directly. The full ZGui component library
is a superset maintained separately.

## What's included

| Layer | Files |
|-------|-------|
| Foundation | `cyberpunk.css` (design tokens + ambient theme), `fonts.css` + `fonts/`, `base.css` |
| Primitives (JS) | `util`, `fzf`, `icons`, `viz`, `table`, `popover`, `context-menu`, `menu`, `splash`, `colorscheme`, `crt` |
| Component styles | `util.css`, `icons.css`, `viz.css`, `table.css`, `splash.css`, `colorscheme.css`, `crt.css` |
| One-file manifest | `all.css` — imports the foundation then the component styles in cascade order |

## Consuming it

Add as a git submodule and load the files directly from the submodule path —
never copy them (so a `git -C <path> fetch && checkout <sha>` pulls fixes):

```sh
git submodule add https://github.com/MenkeTechnologies/zgui-core-foss <static-root>/lib/zgui-core
```

```html
<link  rel="stylesheet" href="lib/zgui-core/webui/all.css">
<script src="lib/zgui-core/webui/util.js"></script>   <!-- util.js first: provides escapeHtml -->
<script src="lib/zgui-core/webui/table.js"></script>
<!-- …other primitives… -->
```

`util.js` must load first (the other primitives resolve their siblings at
construction time). The rest may load in any order.

## Licensing

- Code (`webui/*.js`, `webui/*.css`) — **MIT**, see [`LICENSE`](LICENSE).
- Bundled fonts (`webui/fonts/*.ttf`) — **SIL Open Font License 1.1**, see
  [`webui/fonts/OFL.txt`](webui/fonts/OFL.txt). Orbitron and Share Tech Mono are
  redistributed under their own OFL terms, separate from the MIT code license.
