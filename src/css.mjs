import { readFileSync } from 'node:fs';
import { dataPath, rgba } from './state.mjs';

/**
 * Build the small stylesheet injected into the Codex renderer.
 *
 * The look is deliberately simple: no frosted glass. The wallpaper is shown
 * sharp, a scrim darkens (dark theme) or lightens (light theme) it so the
 * native text colours stay readable, and the app's own fade/backing layers are
 * removed so there is no visible "black bar" around the content pane.
 */
export function buildCss(state) {
  const image = readFileSync(dataPath(state.injectImage)).toString('base64');
  const palette = state.palette;
  const surface = palette.surface;
  const glass = Number(state.glass ?? 0.07);
  const blur = Number(state.blur ?? 0);
  const scrim = Number(state.scrim ?? 0.38);
  const ink = palette.ink;
  const isDark = palette.mode === 'dark';
  const scrimColour = isDark ? '#000000' : '#ffffff';
  const top = Math.min(0.7, scrim * 1.35);
  const blurRule = blur > 0
    ? `-webkit-backdrop-filter: blur(${blur}px) saturate(1.15); backdrop-filter: blur(${blur}px) saturate(1.15);`
    : '';
  return `
/* CodeX-Skin-Studio-lite */
html, body { background: transparent !important; }
body::before {
  content: ""; position: fixed; inset: 0; z-index: -2; pointer-events: none;
  background: url("data:image/jpeg;base64,${image}") center / cover no-repeat;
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
  background-color: ${rgba(surface, glass)} !important;
  ${blurRule}
  box-shadow: inset 1px 0 0 ${rgba(ink, 0.05)};
}
aside.app-shell-left-panel {
  background-color: ${rgba(surface, Math.min(0.9, glass * 0.9))} !important;
  ${blurRule}
}
${isDark ? 'main, aside { text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45); }' : ''}
`;
}

export const STYLE_ID = 'codex-skin-lite-style';
