import { readFileSync } from 'node:fs';
import { clampPercent, clampZoom, dataPath, rgba } from './state.mjs';

/**
 * Build the stylesheet injected into the Codex renderer.
 *
 * Visual model follows DSH Wallpaper Engine's glass recipe:
 *   - the wallpaper stays sharp behind the transcript, darkened by a scrim;
 *   - the sidebar and composer become frosted panels:
 *       backdrop-filter: blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)
 *     over a tint at a high-enough opacity (readability floor) plus a soft sheen.
 *
 * The blur lives on ::before pseudo-elements so the panels themselves never
 * become containing blocks for position:fixed descendants (Codex popovers).
 */
export function buildCss(state) {
  const image = readFileSync(dataPath(state.injectImage)).toString('base64');
  const palette = state.palette;
  const tint = state.tint || palette.glassTint || palette.surface;
  const panelAlpha = Math.max(0, Math.min(1, Number(state.glass ?? 0.68)));
  const blur = Math.max(0, Number(state.blur ?? 16));
  const scrim = Math.max(0, Math.min(1, Number(state.scrim ?? 0.32)));
  const panX = clampPercent(state.panX, 50);
  const panY = clampPercent(state.panY, 50);
  const zoom = clampZoom(state.zoom, 100);
  const flipX = state.flipX === true;
  // The CSS layer is mirrored around the viewport centre. Invert its
  // background-position too, so 0% still means "left of the visible image"
  // and the position slider/drag keep the same visual meaning after flipping.
  const backgroundX = flipX ? 100 - panX : panX;
  const aspect = Number(state.aspect);
  // 100% = contain (the whole wallpaper fits). For other zoom levels, compute
  // the width from the viewport and the saved image aspect; `auto` keeps the
  // height proportional. This also works after the Codex window is resized.
  const backgroundSize = zoom === 100
    ? 'contain'
    : Number.isFinite(aspect) && aspect > 0
      ? `calc(${(zoom / 100).toFixed(4)} * min(100vw, 100vh * ${aspect.toFixed(6)})) auto`
      : 'contain';
  const ink = palette.ink;
  const isDark = palette.mode === 'dark';
  const gutter = isDark ? '#0b0c0e' : '#f4f1ea';
  const scrimColour = palette.scrimTint || (isDark ? '#120c08' : '#fff7ee');
  const top = Math.min(0.75, scrim * 1.35);
  const edge = isDark ? 'rgba(255, 255, 255, 0.11)' : 'rgba(255, 255, 255, 0.55)';
  const sheen = isDark
    ? 'linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02) 42%, rgba(255, 255, 255, 0.03) 100%)'
    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.30), rgba(255, 255, 255, 0.08) 42%, rgba(255, 255, 255, 0.14) 100%)';
  const frost = blur > 0
    ? `-webkit-backdrop-filter: blur(${blur}px) saturate(1.8) brightness(1.04) contrast(1.01); backdrop-filter: blur(${blur}px) saturate(1.8) brightness(1.04) contrast(1.01);`
    : '';
  const glassFill = rgba(tint, panelAlpha);
  const pageTint = (alpha) => rgba(tint, alpha);
  return `
/* CodeX-Skin-Studio-lite */
html, body { background: transparent !important; }
body::before {
  content: ""; position: fixed; inset: 0; z-index: -2; pointer-events: none;
  background-color: ${gutter};
  background-image: url("data:image/jpeg;base64,${image}");
  background-size: ${backgroundSize};
  background-repeat: no-repeat;
  background-position: ${backgroundX.toFixed(2)}% ${panY.toFixed(2)}%;
  transform: ${flipX ? 'scaleX(-1)' : 'none'};
}
body::after {
  content: ""; position: fixed; inset: 0; z-index: -1; pointer-events: none;
  background: linear-gradient(180deg, ${rgba(scrimColour, top)} 0px, ${rgba(scrimColour, scrim)} 120px, ${rgba(scrimColour, scrim)} 100%);
}
[data-app-shell-frame], [data-app-shell-page-surface], #root, html { background-color: transparent !important; background-image: none !important; }
[class*="backing-"]::before, [class*="backing-"]::after { background: transparent !important; }
[class*="content-fade-height"] { background-image: none !important; }
[class*="footer-"][class*="shiftWithTranscript"]::before,
[class*="footer-"][class*="shiftWithTranscript"]::after { background: transparent !important; background-image: none !important; }
main.bg-surface, [data-app-shell-main-surface] {
  background-color: transparent !important;
  box-shadow: inset 1px 0 0 ${rgba(ink, 0.05)};
}
/* Sidebar: DSH-style frosted panel. Blur lives on a pseudo-element. */
aside.app-shell-left-panel {
  position: relative !important;
  isolation: isolate;
  background-color: transparent !important;
  box-shadow: none !important;
}
aside.app-shell-left-panel::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
  background-color: ${glassFill};
  background-image: ${sheen};
  ${frost}
  box-shadow: inset -1px 0 0 ${edge}, inset 0 1px 0 rgba(255, 255, 255, 0.06);
}
/* Composer: same frosted card as DSH's input surface. */
[class*="ComposerLayoutRoot"] {
  position: relative !important;
  isolation: isolate;
  background-color: transparent !important;
  box-shadow: none !important;
}
[class*="ComposerLayoutRoot"]::before {
  content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none; border-radius: inherit;
  background-color: ${glassFill};
  background-image: ${sheen};
  ${frost}
  box-shadow: inset 0 0 0 1px ${edge}, inset 0 1px 0 rgba(255, 255, 255, 0.10), 0 16px 40px ${isDark ? 'rgba(0, 0, 0, 0.22)' : 'rgba(0, 0, 0, 0.08)'};
}
${isDark ? 'main, aside { text-shadow: 0 1px 2px rgba(0, 0, 0, 0.38); }' : ''}

/* The composer used to show moving highlight/shimmer lines that read as a
   progress bar on top of the glass. Keep the input itself calm: no looping
   animations, no loading shimmer overlays, and no animated focus snake. */
[class*="ComposerLayoutRoot"],
[class*="ComposerLayoutRoot"] *,
[class*="ComposerLayoutRoot"] *::before,
[class*="ComposerLayoutRoot"] *::after {
  animation: none !important;
}
[class*="ComposerLayoutRoot"] [class*="shimmer"],
[class*="ComposerLayoutRoot"] [class*="Shimmer"] {
  display: none !important;
}
:is([data-composer-navigation-highlight],
  [data-composer-navigation-selected][data-composer-navigation-open],
  [data-composer-navigation-selected][aria-expanded="true"],
  [data-composer-navigation-selected][data-state="open"]) {
  animation: none !important;
}
:is([data-composer-navigation-highlight],
  [data-composer-navigation-selected][data-composer-navigation-open],
  [data-composer-navigation-selected][aria-expanded="true"],
  [data-composer-navigation-selected][data-state="open"])::after {
  content: none !important;
  animation: none !important;
}
/* Other Codex views (Space, Dots, plugins, …) and detached/Dot windows do not
   always sit inside [data-app-shell-main-surface]. The app's own renderer root
   (.Renderer-*) and any nested [data-theme] scope re-declare --color-surface
   and friends from opaque app colors, so root-level overrides alone are
   shadowed inside them. Dot chat in particular renders its own full-window
   view and uses bg-surface from that renderer scope, which is why scoping the
   overrides to main left it opaque white. Apply the wallpaper-tinted surfaces
   at every app/theme root, across every window, instead. */
:root, html, body, #root, [data-theme], .chatgpt-theme,
[class^="Renderer-"], [class*=" Renderer-"],
[data-app-shell-frame], [data-app-shell-page-surface], [data-app-shell-main-surface] {
  --color-token-bg-primary: ${pageTint(0.28)} !important;
  --color-token-bg-secondary: ${pageTint(0.44)} !important;
  --color-token-bg-tertiary: ${pageTint(0.52)} !important;
  --color-token-main-surface-primary: ${pageTint(0.52)} !important;
  --color-surface: ${pageTint(0.54)} !important;
  --color-surface-default: ${pageTint(0.54)} !important;
  --color-surface-primary: ${pageTint(0.54)} !important;
  --color-surface-secondary: ${pageTint(0.40)} !important;
  --color-surface-tertiary: ${pageTint(0.55)} !important;
  --color-surface-card: ${pageTint(0.62)} !important;
  --color-surface-canvas: transparent !important;
  --color-surface-elevated: ${pageTint(0.64)} !important;
  --color-surface-elevated-secondary: ${pageTint(0.58)} !important;
  --color-background-primary: ${pageTint(0.54)} !important;
  --color-background-secondary: ${pageTint(0.44)} !important;
  --color-background-tertiary: ${pageTint(0.36)} !important;
  --color-background-surface: ${pageTint(0.54)} !important;
  --color-background-primary-soft: ${pageTint(0.62)} !important;
  --color-background-primary-surface: ${pageTint(0.34)} !important;
  --color-background-panel: ${pageTint(0.58)} !important;
  --color-background-page-search: ${pageTint(0.52)} !important;
  --color-background-callout-surface: ${pageTint(0.55)} !important;
  --color-background-dot-message: ${pageTint(0.62)} !important;
  --color-background-other-user-message: ${pageTint(0.62)} !important;
  --color-background-artifact-preview: transparent !important;
  --color-background-execution-output: ${pageTint(0.34)} !important;
  --color-background-execution-traceback: ${pageTint(0.20)} !important;
  --color-background-composer-action-bar: transparent !important;
  --color-token-side-bar-background: transparent !important;
  --composer-background-color: transparent !important;
}
/* Belt-and-braces for Dot chat and other views that may live outside the main
   surface or re-declare theme tokens on a local wrapper. These are the exact
   Tailwind background utilities used by the Dot messaging components. */
.bg-surface { background-color: ${pageTint(0.54)} !important; }
.bg-surface-secondary { background-color: ${pageTint(0.40)} !important; }
.bg-surface-tertiary { background-color: ${pageTint(0.55)} !important; }
.bg-surface-elevated-secondary { background-color: ${pageTint(0.58)} !important; }
.bg-background-primary { background-color: ${pageTint(0.54)} !important; }
.bg-background-secondary { background-color: ${pageTint(0.44)} !important; }
.bg-background-tertiary { background-color: ${pageTint(0.36)} !important; }
.bg-background-surface { background-color: ${pageTint(0.54)} !important; }
.bg-background-primary-soft { background-color: ${pageTint(0.62)} !important; }
.bg-background-primary-surface { background-color: ${pageTint(0.34)} !important; }
.bg-background-dot-message { background-color: ${pageTint(0.62)} !important; }
.bg-background-other-user-message { background-color: ${pageTint(0.62)} !important; }
.bg-token-main-surface-primary { background-color: ${pageTint(0.52)} !important; }
.bg-token-bg-primary { background-color: ${pageTint(0.28)} !important; }
.bg-token-bg-secondary { background-color: ${pageTint(0.44)} !important; }
.bg-token-bg-tertiary { background-color: ${pageTint(0.52)} !important; }
/* Dot chat's root panes are styled by CSS-module classes, not by the token
   utilities above. They hard-code an opaque near-white background, which left
   the whole Dot conversation white even after every token was tinted. The
   message bubbles inside stay translucent through --color-background-dot-message. */
.messaging-root,
.thread-pane {
  background-color: transparent !important;
  background-image: none !important;
}
/* Native loading/shimmer effects elsewhere are decorative; do not let them
   flash across the glass UI. Text itself stays visible because only animation
   is switched off here. */
[class*="shimmer"],
[class*="shimmer"] *,
[class*="shimmer"]::before,
[class*="shimmer"]::after,
.typing-label {
  animation: none !important;
}
`;
}

export const STYLE_ID = 'codex-skin-lite-style';
