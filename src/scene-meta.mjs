/**
 * Lightweight scene.json inspection for cleanup of player/UI widget layers.
 *
 * Wallpaper Engine scenes keep their layer metadata inside scene.pkg (packed)
 * or a loose scene.json. The renderer's public layer inspector only exposes
 * ids, names and kinds, so the known media-widget asset packs are resolved here
 * to layer ids and handed to the live preview. Everything is local and cached by
 * file timestamp; no Wallpaper Engine engine is involved.
 */
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

// Wallpaper Engine workshop asset packs used by the built-in music player
// (2499516781), the audio bar/visualizer (2652493753) and the vinyl/album frame
// (2978738836). Layer names catch most custom players; these ids catch the
// generically named frames and borders around them.
const WIDGET_ASSET_IDS = ['2499516781', '2652493753', '2978738836'];
const WIDGET_IMAGE = new RegExp(
  `(?:^|[\\\\/])models[\\\\/]workshop[\\\\/](?:${WIDGET_ASSET_IDS.join('|')})[\\\\/]`,
  'i',
);

const cache = new Map();
const MAX_CACHE = 64;
const MAX_SCENE_JSON = 64 * 1024 * 1024;

function readPkgEntry(file, wanted) {
  let fd;
  try {
    fd = openSync(file, 'r');
    const stat = fstatSync(fd);
    const header = Buffer.alloc(16);
    if (readSync(fd, header, 0, 16, 0) !== 16) return null;
    const count = header.readUInt32LE(12);
    if (!(count > 0) || count > 1_000_000) return null;
    let pos = 16;
    let target = null;
    for (let i = 0; i < count; i++) {
      const lenBuffer = Buffer.alloc(4);
      if (readSync(fd, lenBuffer, 0, 4, pos) !== 4) return null;
      pos += 4;
      const len = lenBuffer.readUInt32LE(0);
      if (!(len > 0) || len > 65535 || pos + len + 8 > stat.size) return null;
      const nameBuffer = Buffer.alloc(len);
      if (readSync(fd, nameBuffer, 0, len, pos) !== len) return null;
      pos += len;
      const meta = Buffer.alloc(8);
      if (readSync(fd, meta, 0, 8, pos) !== 8) return null;
      pos += 8;
      if (nameBuffer.toString('utf8') === wanted) {
        target = { offset: meta.readUInt32LE(0), size: meta.readUInt32LE(4) };
      }
    }
    if (!target || !(target.size > 0) || target.size > MAX_SCENE_JSON) return null;
    const start = pos + target.offset;
    if (start + target.size > stat.size) return null;
    const out = Buffer.alloc(target.size);
    if (readSync(fd, out, 0, target.size, start) !== target.size) return null;
    return out;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* already closed */ }
    }
  }
}

function sourceFile(item) {
  const file = String(item?.file || '');
  if (file && /\.pkg$/i.test(file)) return file;
  if (file && basename(file).toLowerCase() === 'scene.json') return file;
  const fallback = item?.dir ? join(item.dir, 'scene.json') : '';
  return fallback && existsSync(fallback) ? fallback : '';
}

function readSceneJson(item, source) {
  if (/\.pkg$/i.test(source)) {
    const bytes = readPkgEntry(source, 'scene.json');
    return bytes ? JSON.parse(bytes.toString('utf8')) : null;
  }
  return JSON.parse(readFileSync(source, 'utf8'));
}

/**
 * Layer ids in a scene that reference known media-player/visualizer asset
 * packs. Returns [] when the scene JSON cannot be read; name-based cleanup
 * still works in that case.
 */
export function widgetLayerIdsForItem(item) {
  try {
    const source = sourceFile(item);
    if (!source || !existsSync(source)) return [];
    const stat = statSync(source);
    const key = `${source.toLowerCase()}|${stat.mtimeMs}|${stat.size}`;
    if (cache.has(key)) return cache.get(key);
    const scene = readSceneJson(item, source);
    const ids = [];
    for (const object of scene?.objects || []) {
      if (!object || typeof object !== 'object') continue;
      const image = typeof object.image === 'string' ? object.image : '';
      if (WIDGET_IMAGE.test(image) && Number.isFinite(Number(object.id))) ids.push(Number(object.id));
    }
    const unique = [...new Set(ids)];
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(key, unique);
    return unique;
  } catch {
    return [];
  }
}
