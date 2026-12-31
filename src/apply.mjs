import { applyCss, portOpen } from './cdp.mjs';
import { applyNativeTheme } from './codex-config.mjs';
import { buildCss } from './css.mjs';
import { imageAspect, setWallpaper } from './frame.mjs';
import { analyze } from './palette.mjs';
import { composePresetTitle, savePresetFromState, videoFrameLabel } from './presets.mjs';
import { DEFAULTS, clampPercent, clampZoom, loadState, saveState } from './state.mjs';

/**
 * Extract/convert the source into the lite wallpaper, derive the palette,
 * write Codex's native theme, and refresh the running window when possible.
 */
export async function applyWallpaper(input, options = {}) {
  const state = { ...DEFAULTS, ...(loadState() || {}) };
  const frame = setWallpaper(input, { at: options.at === undefined ? 3 : Number(options.at) });
  const palette = analyze(frame.image, { mode: options.mode || 'auto' });
  Object.assign(state, {
    source: frame.source,
    at: frame.at,
    mode: palette.mode,
    palette,
    glass: options.glass === undefined ? state.glass : Number(options.glass),
    blur: options.blur === undefined ? state.blur : Number(options.blur),
    scrim: options.scrim === undefined ? state.scrim : Number(options.scrim),
    // A newly applied image starts centred and fitted unless the picker/CLI
    // supplied a focal position or zoom. Zoom is relative to fit (100 shows
    // the whole image); percentages/ratios survive window resizes.
    panX: clampPercent(options.panX, 50),
    panY: clampPercent(options.panY, 50),
    zoom: clampZoom(options.zoom, 100),
    flipX: options.flipX === true,
    aspect: imageAspect(frame.image) || undefined,
    port: options.port === undefined ? state.port : Number(options.port),
    updatedAt: new Date().toISOString(),
  });
  // A new wallpaper gets its own automatic tint unless the caller picked one explicitly.
  if (!options.tint || options.tint === 'auto') delete state.tint;
  else state.tint = String(options.tint);

  // Every applied still becomes a saved preset. The player rotates these
  // snapshots later without needing the original scene/video to still match.
  let preset = null;
  let presetCreated = false;
  let presetError = null;
  if (options.savePreset !== false) {
    try {
      // Different frames of one video, and different scene options, are
      // visible variants of the same source. Keep those labels in the title
      // so each still is identifiable when building a player loop.
      const frameLabel = frame.at === null || frame.at === undefined ? '' : videoFrameLabel(frame.at);
      const baseTitle = options.presetTitle || frame.source;
      const saved = savePresetFromState(state, {
        title: composePresetTitle(baseTitle, options.presetVariant, frameLabel),
        kind: options.presetKind || (frame.at === null ? 'image' : 'video'),
      });
      preset = saved.preset;
      presetCreated = saved.created;
      state.activePreset = preset.id;
    } catch (error) {
      presetError = error.message;
      delete state.activePreset;
    }
  }

  saveState(state);
  const native = applyNativeTheme(palette);
  let injected = false;
  let title = '';
  if (await portOpen(state.port)) {
    const result = await applyCss(state.port, buildCss(state));
    injected = result.applied;
    title = result.title || '';
  }
  return { state, frame, palette, native, injected, title, preset, presetCreated, presetError };
}
