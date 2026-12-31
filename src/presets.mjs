import { createHash, randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { applyCss, portOpen } from './cdp.mjs';
import { applyNativeTheme } from './codex-config.mjs';
import { buildCss } from './css.mjs';
import { imageAspect, renderWallpaperFiles } from './frame.mjs';
import { analyze } from './palette.mjs';
import { DATA_DIR } from './paths.mjs';
import { DEFAULTS, clampPercent, clampZoom, dataPath, ensureDataDir, loadState, saveState } from './state.mjs';

const PRESETS_DIR = join(DATA_DIR, 'presets');
const IMAGE_NAME = 'wallpaper.jpg';
const INJECT_NAME = 'wallpaper.inject.jpg';
const MANIFEST_NAME = 'preset.json';
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

/**
 * Saved wallpaper presets live under data/presets/<id>/. Each preset owns an
 * immutable full-size image and a CSS-sized copy, plus the palette, zoom,
 * position and glass settings that were active when it was saved. That lets the player
 * switch wallpapers at launch without re-running ffmpeg or a scene renderer.
 */
export function listPresets() {
  if (!existsSync(PRESETS_DIR)) return [];
  const rows = [];
  for (const entry of readdirSync(PRESETS_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory() || !SAFE_ID.test(entry.name)) continue;
    try {
      const dir = join(PRESETS_DIR, entry.name);
      const manifest = JSON.parse(readFileSync(join(dir, MANIFEST_NAME), 'utf8'));
      if (!manifest || manifest.id !== entry.name || !SAFE_ID.test(manifest.id)) continue;
      if (!existsSync(join(dir, IMAGE_NAME)) || !existsSync(join(dir, INJECT_NAME))) continue;
      rows.push(manifest);
    } catch {
      // Ignore a half-written preset. It should never prevent the picker or
      // the player from using the other presets.
    }
  }
  rows.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id).localeCompare(String(b.id)));
  return rows;
}

export function getPreset(id) {
  if (typeof id !== 'string' || !SAFE_ID.test(id)) return null;
  const dir = join(PRESETS_DIR, id);
  try {
    const manifest = JSON.parse(readFileSync(join(dir, MANIFEST_NAME), 'utf8'));
    if (!manifest || manifest.id !== id) return null;
    if (!existsSync(join(dir, IMAGE_NAME)) || !existsSync(join(dir, INJECT_NAME))) return null;
    return manifest;
  } catch {
    return null;
  }
}

function choosePresetId() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const id = `p-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
    if (!existsSync(join(PRESETS_DIR, id))) return id;
  }
  throw new Error('无法生成唯一的预设编号。');
}

function presetTitle(value, fallback) {
  return String(value || fallback || '未命名壁纸').trim().slice(0, 160) || '未命名壁纸';
}

/** Label a video timestamp the same way for apply and save-only presets. */
export function videoFrameLabel(value) {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? `${n.toFixed(1)} 秒` : '';
}

/** Join the source title and optional variant labels into one display title. */
export function composePresetTitle(base, ...parts) {
  return [base, ...parts]
    .map((part) => (part === null || part === undefined ? '' : String(part).trim()))
    .filter(Boolean)
    .join(' · ');
}

function presetAt(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function buildManifest({ id, existing, imageHash, title, source, kind, at, palette, baseState, tint, panX, panY, zoom, flipX, aspect }) {
  const base = { ...DEFAULTS, ...(baseState || {}) };
  const ratio = Number(aspect);
  const now = new Date().toISOString();
  return {
    version: 1,
    id,
    title: presetTitle(title, source),
    source: source || '',
    kind: String(kind || ''),
    at: presetAt(at),
    imageHash,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    mode: palette?.mode || base.mode || 'light',
    palette: palette || null,
    glass: base.glass ?? DEFAULTS.glass,
    blur: base.blur ?? DEFAULTS.blur,
    scrim: base.scrim ?? DEFAULTS.scrim,
    tint: tint || null,
    panX: clampPercent(panX, 50),
    panY: clampPercent(panY, 50),
    zoom: clampZoom(zoom, 100),
    flipX: flipX === undefined ? base.flipX === true : flipX === true,
    ...(Number.isFinite(ratio) && ratio > 0 ? { aspect: ratio } : {}),
  };
}

/**
 * Save the currently applied wallpaper as a preset. Presets are deduplicated
 * by the full image's SHA-256: applying the same still again (perhaps with a
 * different pan or glass setting) updates that preset instead of making a
 * duplicate entry. A differently captured frame gets a new preset.
 */
export function savePresetFromState(state, options = {}) {
  if (!state) throw new Error('没有可保存的壁纸状态。');
  const imageFile = dataPath(state.image || DEFAULTS.image);
  const injectFile = dataPath(state.injectImage || DEFAULTS.injectImage);
  if (!existsSync(imageFile) || !existsSync(injectFile)) throw new Error('当前壁纸文件不存在，无法保存预设。');
  const imageHash = createHash('sha256').update(readFileSync(imageFile)).digest('hex');
  const existing = options.dedupe === false ? null : listPresets().find((preset) => preset.imageHash === imageHash);
  const id = existing?.id || choosePresetId();
  const manifest = buildManifest({
    id,
    existing,
    imageHash,
    title: options.title,
    source: state.source,
    kind: options.kind || state.kind,
    at: options.at !== undefined ? options.at : state.at,
    palette: state.palette || null,
    baseState: state,
    tint: state.tint,
    panX: state.panX,
    panY: state.panY,
    zoom: state.zoom,
    flipX: state.flipX === true,
    aspect: state.aspect || imageAspect(imageFile),
  });
  const dir = join(PRESETS_DIR, id);
  mkdirSync(dir, { recursive: true });
  copyFileSync(imageFile, join(dir, IMAGE_NAME));
  copyFileSync(injectFile, join(dir, INJECT_NAME));
  writeFileSync(join(dir, MANIFEST_NAME), JSON.stringify(manifest, null, 2) + '\n');
  return { preset: manifest, created: !existing };
}

/**
 * Create a preset directly from an image or a video frame before it is shown
 * in Codex. The input goes through the same full/inject conversion as
 * setWallpaper so its hash matches a later apply of the same capture/frame
 * (which then updates this preset with the final pan/style instead of making
 * a duplicate).
 */
export function savePresetFromImage(input, options = {}) {
  if (!input || !existsSync(input)) throw new Error('找不到要保存为预设的图像或视频。');
  const staging = join(PRESETS_DIR, `.stage-${process.pid}-${randomBytes(4).toString('hex')}`);
  mkdirSync(staging, { recursive: true });
  try {
    const fullStaging = join(staging, IMAGE_NAME);
    const injectStaging = join(staging, INJECT_NAME);
    const info = renderWallpaperFiles(input, {
      at: options.at === undefined ? 3 : Number(options.at),
      full: fullStaging,
      inject: injectStaging,
    });
    const imageHash = createHash('sha256').update(readFileSync(fullStaging)).digest('hex');
    const existing = options.dedupe === false ? null : listPresets().find((preset) => preset.imageHash === imageHash);
    const id = existing?.id || choosePresetId();
    const dir = join(PRESETS_DIR, id);
    mkdirSync(dir, { recursive: true });
    copyFileSync(fullStaging, join(dir, IMAGE_NAME));
    copyFileSync(injectStaging, join(dir, INJECT_NAME));
    const palette = analyze(join(dir, IMAGE_NAME), { mode: 'auto' });
    const aspect = imageAspect(fullStaging);
    const baseState = options.baseState || loadState() || {};
    const zoom = options.zoom === undefined || options.zoom === null || options.zoom === '' ? baseState.zoom : options.zoom;
    const flipX = options.flipX === undefined || options.flipX === null || options.flipX === ''
      ? baseState.flipX === true
      : options.flipX === true || options.flipX === 'true' || options.flipX === 1 || options.flipX === '1';
    const manifest = buildManifest({
      id,
      existing,
      imageHash,
      title: options.title,
      source: info.source || basename(input),
      kind: options.kind,
      at: info.at,
      palette,
      baseState,
      tint: null,
      panX: options.panX === undefined || options.panX === null || options.panX === '' ? baseState.panX : options.panX,
      panY: options.panY === undefined || options.panY === null || options.panY === '' ? baseState.panY : options.panY,
      zoom,
      flipX,
      aspect,
    });
    writeFileSync(join(dir, MANIFEST_NAME), JSON.stringify(manifest, null, 2) + '\n');
    return { preset: manifest, created: !existing, palette };
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

/**
 * Copy a preset's files back to the active wallpaper paths and return the next
 * state. Does not save state or touch Codex; the caller chooses when to do so
 * (the launcher needs to save before starting Codex, while a manual apply also
 * wants to refresh the running window).
 */
export function applyPresetToState(state, preset) {
  if (!preset || typeof preset.id !== 'string' || !SAFE_ID.test(preset.id)) throw new Error('预设无效。');
  const dir = join(PRESETS_DIR, preset.id);
  const imageFile = join(dir, IMAGE_NAME);
  const injectFile = join(dir, INJECT_NAME);
  if (!existsSync(imageFile) || !existsSync(injectFile)) throw new Error('预设文件不完整。');
  ensureDataDir();
  copyFileSync(imageFile, join(DATA_DIR, IMAGE_NAME));
  copyFileSync(injectFile, join(DATA_DIR, INJECT_NAME));
  const base = { ...DEFAULTS, ...(state || {}) };
  const rawAt = preset.at;
  const at = rawAt === null || rawAt === undefined || !Number.isFinite(Number(rawAt)) ? null : Number(rawAt);
  const zoom = clampZoom(preset.zoom, 100);
  // Presets from before zoom support have no aspect; they default to 100%,
  // where CSS can use `contain` without probing the image during launch.
  const aspect = Number(preset.aspect) > 0
    ? Number(preset.aspect)
    : (zoom !== 100 ? imageAspect(imageFile) : null);
  const next = {
    ...base,
    image: IMAGE_NAME,
    injectImage: INJECT_NAME,
    source: preset.title || preset.source || '预设壁纸',
    at,
    mode: preset.palette?.mode || preset.mode || base.mode,
    palette: preset.palette || base.palette,
    glass: preset.glass ?? base.glass,
    blur: preset.blur ?? base.blur,
    scrim: preset.scrim ?? base.scrim,
    panX: clampPercent(preset.panX, 50),
    panY: clampPercent(preset.panY, 50),
    zoom,
    flipX: preset.flipX === true,
    aspect: aspect > 0 ? aspect : undefined,
    activePreset: preset.id,
    updatedAt: new Date().toISOString(),
  };
  if (preset.tint) next.tint = String(preset.tint);
  else delete next.tint;
  return next;
}

/** Apply one saved preset immediately (single-wallpaper mode). */
export async function activatePreset(id, { inject = true } = {}) {
  const state = loadState() || { ...DEFAULTS };
  const preset = getPreset(id);
  if (!preset) throw new Error('预设不存在或已被删除。');
  const next = applyPresetToState(state, preset);
  saveState(next);
  const native = applyNativeTheme(next.palette);
  let injected = false;
  let title = '';
  if (inject && await portOpen(next.port)) {
    try {
      const result = await applyCss(next.port, buildCss(next));
      injected = result.applied;
      title = result.title || '';
    } catch {
      // The preset and native theme are saved; only the live injection failed.
      injected = false;
    }
  }
  return { state: next, preset, native, injected, title };
}

export function normalizePlayer(raw) {
  const list = Array.isArray(raw?.list)
    ? [...new Set(raw.list.filter((id) => typeof id === 'string' && SAFE_ID.test(id)))]
    : [];
  const playedSet = new Set(Array.isArray(raw?.played) ? raw.played : []);
  return {
    enabled: raw?.enabled === true,
    list,
    played: list.filter((id) => playedSet.has(id)),
  };
}

/**
 * Set the optional launch player. `list` carries the play order; unknown or
 * deleted presets are dropped. Played progress is kept only for items that are
 * still in the list, so removing and re-adding a preset makes it eligible again.
 */
export function updatePlayerConfig(input = {}) {
  const state = loadState();
  if (!state) throw new Error('还没有壁纸设置；请先应用一张壁纸，或把某个预设设为当前。');
  const current = normalizePlayer(state.player);
  const validIds = new Set(listPresets().map((preset) => preset.id));
  const requested = input.list === undefined ? current.list : (Array.isArray(input.list) ? input.list : []);
  const list = [];
  for (const id of requested) {
    if (typeof id === 'string' && validIds.has(id) && !list.includes(id)) list.push(id);
  }
  const player = {
    enabled: input.enabled === undefined ? current.enabled : input.enabled === true,
    list,
    played: current.played.filter((id) => list.includes(id)),
  };
  state.player = player;
  saveState(state);
  return player;
}

export function resetPlayerProgress() {
  const state = loadState();
  if (!state) return normalizePlayer(null);
  const player = normalizePlayer(state.player);
  player.played = [];
  state.player = player;
  saveState(state);
  return player;
}

/**
 * Select the next still-unplayed preset from the player list and make it the
 * active wallpaper. If every valid list item has already been played, begin
 * the cycle again from the top. Only the launcher calls this, and only when it
 * is about to start a new Codex process.
 */
export async function rotateForLaunch() {
  const state = loadState();
  if (!state) return null;
  const player = normalizePlayer(state.player);
  if (!player.enabled || player.list.length === 0) return null;
  const presetMap = new Map(listPresets().map((preset) => [preset.id, preset]));
  const validOrder = player.list.filter((id) => presetMap.has(id));
  if (!validOrder.length) return null;

  let played = new Set(player.played.filter((id) => presetMap.has(id)));
  let candidates = validOrder.filter((id) => !played.has(id));
  if (candidates.length === 0) {
    played = new Set();
    candidates = validOrder;
  }

  for (const id of candidates) {
    const preset = presetMap.get(id);
    let next;
    try {
      next = applyPresetToState(state, preset);
      // Persist the sanitized order too: a preset removed outside the picker
      // must not stay in the list and be skipped on every future launch.
      next.player = { ...player, list: validOrder, played: [...played, id] };
      saveState(next);
    } catch {
      // A missing or corrupt preset is skipped; try the next unplayed entry.
      continue;
    }
    let themeError = null;
    try { applyNativeTheme(next.palette); } catch (error) { themeError = error.message; }
    return { state: next, preset, themeError };
  }
  return null;
}

export function deletePreset(id) {
  const preset = getPreset(id);
  if (!preset) throw new Error('预设不存在或已被删除。');
  rmSync(join(PRESETS_DIR, id), { recursive: true, force: true });
  const state = loadState();
  if (state) {
    if (state.activePreset === id) delete state.activePreset;
    if (state.player) {
      const player = normalizePlayer(state.player);
      state.player = normalizePlayer({
        enabled: player.enabled,
        list: player.list.filter((x) => x !== id),
        played: player.played.filter((x) => x !== id),
      });
    }
    saveState(state);
  }
  return preset;
}
