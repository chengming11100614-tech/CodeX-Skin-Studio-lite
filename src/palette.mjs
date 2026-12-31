import { spawnSync } from 'node:child_process';
import { findFfmpeg } from './paths.mjs';
import { hexToRgb, hslToRgb, luminance, rgbToHex, rgbToHsl } from './state.mjs';

function sampleFrame(image) {
  const result = spawnSync(findFfmpeg(), [
    '-v', 'error', '-i', image, '-frames:v', '1',
    '-vf', 'scale=64:64:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
  ], { windowsHide: true, maxBuffer: 16 * 1024 * 1024 });
  if (result.error) throw new Error(`ffmpeg 启动失败：${result.error.message}`);
  if (result.status !== 0 || !result.stdout?.length) throw new Error('无法从壁纸图片读取像素。');
  return result.stdout;
}

/** Analyse the wallpaper and derive a small, Codex-native colour palette. */
export function analyze(image, { mode = 'auto' } = {}) {
  const pixels = sampleFrame(image);
  const rgb = new Uint8Array(pixels.length / 3 * 3);
  rgb.set(pixels.subarray(0, rgb.length));
  const count = rgb.length / 3;
  let r = 0, g = 0, b = 0;
  const scored = [];
  for (let i = 0; i < count; i++) {
    const pr = rgb[i * 3], pg = rgb[i * 3 + 1], pb = rgb[i * 3 + 2];
    r += pr; g += pg; b += pb;
    const hsl = rgbToHsl([pr, pg, pb]);
    const weight = hsl[1] * (1 - Math.abs(hsl[2] - 0.5) * 1.2);
    if (hsl[1] > 0.18 && weight > 0) scored.push({ pr, pg, pb, weight, hsl });
  }
  const average = [r / count, g / count, b / count];
  const lum = luminance(average);
  const chosenMode = mode === 'auto' ? (lum >= 0.5 ? 'light' : 'dark') : mode;
  scored.sort((a, c) => c.weight - a.weight);
  const top = scored.slice(0, Math.max(1, Math.round(scored.length * 0.08)));
  let accentRgb;
  if (top.length) {
    const sum = top.reduce((acc, p) => { acc[0] += p.pr * p.weight; acc[1] += p.pg * p.weight; acc[2] += p.pb * p.weight; return acc; }, [0, 0, 0]);
    const total = top.reduce((acc, p) => acc + p.weight, 0);
    accentRgb = [sum[0] / total, sum[1] / total, sum[2] / total];
  } else {
    accentRgb = average;
  }
  const [h, s] = rgbToHsl(accentRgb);
  const accentSaturation = Math.max(0.42, Math.min(0.68, s || 0.3));
  const accentLightness = chosenMode === 'dark' ? 0.64 : 0.42;
  const accent = rgbToHex(hslToRgb([h, accentSaturation, accentLightness]));

  const avgHsl = rgbToHsl(average);
  const surface = chosenMode === 'dark'
    ? rgbToHex(hslToRgb([avgHsl[0], Math.min(0.28, Math.max(0.08, avgHsl[1] * 0.35)), 0.09]))
    : rgbToHex(hslToRgb([avgHsl[0], Math.min(0.22, Math.max(0.04, avgHsl[1] * 0.25)), 0.965]));

  // Coloured glass: follow the wallpaper's dominant hue instead of painting the
  // panels near-black. Dark mode gets a saturated mid-dark tint, light mode a
  // pastel of the same hue. The page scrim is tinted too (never pure #000).
  const tintHue = h;
  const tintSat = Math.min(0.62, Math.max(0.45, Math.max(s || 0, avgHsl[1]) * 0.85));
  const glassTint = chosenMode === 'dark'
    ? rgbToHex(hslToRgb([tintHue, tintSat, 0.34]))
    : rgbToHex(hslToRgb([tintHue, Math.min(0.42, Math.max(0.20, tintSat * 0.6)), 0.86]));
  const scrimTint = chosenMode === 'dark'
    ? rgbToHex(hslToRgb([tintHue, Math.min(0.45, Math.max(0.25, tintSat * 0.7)), 0.08]))
    : rgbToHex(hslToRgb([tintHue, Math.min(0.35, Math.max(0.15, tintSat * 0.5)), 0.95]));

  return {
    average: rgbToHex(average),
    luminance: Number(lum.toFixed(4)),
    accent,
    surface,
    glassTint,
    scrimTint,
    mode: chosenMode,
    ink: chosenMode === 'dark' ? '#ededed' : '#1a1c1f',
    contrast: chosenMode === 'dark' ? 60 : 45,
  };
}

export function chromeTheme(palette, variant = palette.mode) {
  return {
    accent: palette.accent,
    accentSource: 'custom',
    contrast: variant === 'dark' ? palette.contrast : 45,
    surface: variant === 'dark'
      ? (palette.mode === 'dark' ? palette.surface : '#15161a')
      : (palette.mode === 'light' ? palette.surface : '#f7f7f8'),
    ink: variant === 'dark' ? '#ededed' : '#1a1c1f',
    opaqueWindows: true,
    semanticColors: {
      diffAdded: variant === 'dark' ? '#3fb950' : '#00a240',
      diffRemoved: variant === 'dark' ? '#f85149' : '#ba2623',
      skill: variant === 'dark' ? '#a371f7' : '#924ff7',
    },
  };
}

/** Read only what the injector needs from the palette. */
export function glassColours(palette) {
  return {
    surface: palette.surface,
    ink: palette.ink,
    accent: palette.accent,
    mode: palette.mode,
  };
}

export const _internal = { hexToRgb };
