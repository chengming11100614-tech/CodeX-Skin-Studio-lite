import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { findFfprobe } from './paths.mjs';

const VIDEO = /\.(mp4|webm|mov|mkv|m4v|avi)$/i;

export function isVideoFile(path) {
  return VIDEO.test(path);
}

function steamRoot() {
  const out = spawnSync('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { encoding: 'utf8', windowsHide: true });
  const match = `${out.stdout || ''}`.match(/SteamPath\s+REG_SZ\s+(.+)/);
  if (!match) return null;
  return match[1].trim().replace(/\//g, '\\');
}

/** Candidate Wallpaper Engine folders from the installed Steam libraries. */
export function weDirs() {
  const dirs = new Map();
  const add = (dir) => { if (dir && existsSync(dir) && !dirs.has(dir.toLowerCase())) dirs.set(dir.toLowerCase(), dir); };
  if (process.env.WALLPAPER_ENGINE_DIR) add(process.env.WALLPAPER_ENGINE_DIR);
  const root = steamRoot();
  if (root) {
    add(join(root, 'steamapps', 'common', 'wallpaper_engine'));
    const vdf = join(root, 'steamapps', 'libraryfolders.vdf');
    if (existsSync(vdf)) {
      try {
        const text = readFileSync(vdf, 'utf8');
        for (const m of text.matchAll(/"path"\s+"([^"]+)"/g)) {
          add(join(m[1].replace(/\//g, '\\'), 'steamapps', 'common', 'wallpaper_engine'));
        }
      } catch { /* ignore malformed library file */ }
    }
  }
  for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]) {
    if (!base) continue;
    add(join(base, 'Steam', 'steamapps', 'common', 'wallpaper_engine'));
  }
  return [...dirs.values()];
}

/** Directories containing downloaded/installed wallpaper projects. */
export function workshopRoots() {
  const roots = new Set();
  for (const we of weDirs()) {
    // <library>\steamapps\common\wallpaper_engine -> <library>\steamapps\workshop\content\431960
    const workshop = join(we, '..', '..', 'workshop', 'content', '431960');
    if (existsSync(workshop)) roots.add(workshop);
    const local = join(we, 'projects');
    if (existsSync(local)) roots.add(local);
  }
  return [...roots];
}

function plainText(value) {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Scene user options are combo properties (time of day, weather, style …).
 * Read their labels/current values so the picker can offer the same choices
 * before rendering and capturing a still. Booleans remain off by policy and
 * are deliberately not exposed here.
 */
function readSceneOptions(meta) {
  const props = meta?.general?.properties || meta?.properties;
  if (!props || typeof props !== 'object') return [];
  return Object.entries(props)
    .filter(([, prop]) => prop && prop.type === 'combo' && Array.isArray(prop.options) && prop.options.length > 0)
    .sort((a, b) => (Number(a[1].order) || 0) - (Number(b[1].order) || 0))
    .map(([key, prop]) => ({
      key,
      label: plainText(prop.text).slice(0, 120) || key,
      value: prop.value,
      options: prop.options.map((option) => ({
        label: plainText(option?.label ?? option?.value ?? '').slice(0, 80) || String(option?.value ?? ''),
        value: option?.value ?? option?.label ?? '',
      })).filter((option) => option.label),
    }))
    .filter((option) => option.options.length > 0);
}

/** Load one wallpaper project's metadata from its project.json. */
function readProject(dir, source) {
  const projectFile = join(dir, 'project.json');
  if (!existsSync(projectFile)) return null;
  let meta = {};
  try { meta = JSON.parse(readFileSync(projectFile, 'utf8')); } catch { return null; }
  const fileField = String(meta.file || '');
  let absFile = fileField ? join(dir, fileField) : '';
  if (!absFile || !existsSync(absFile)) {
    const fallback = ['scene.pkg', 'index.html'].map((name) => join(dir, name)).find((p) => existsSync(p));
    if (fallback) absFile = fallback;
  }
  const previewField = String(meta.preview || '');
  const preview = [previewField, 'preview.gif', 'preview.jpg', 'preview.png', 'preview.webp']
    .filter(Boolean)
    .map((name) => join(dir, name))
    .find((p) => existsSync(p)) || '';
  const type = String(meta.type || (isVideoFile(absFile) ? 'video' : absFile.endsWith('scene.pkg') ? 'scene' : 'other')).toLowerCase();
  const isVideo = isVideoFile(absFile);
  return {
    id: Buffer.from(`${source}:${dir}`).toString('base64url'),
    dir,
    source,
    title: String(meta.title || meta.name || dir.split(/[\\/]/).pop() || '未命名壁纸'),
    type,
    author: String(meta.author || ''),
    file: absFile,
    preview,
    isVideo,
    hasPreview: Boolean(preview),
    sceneOptions: type === 'scene' ? readSceneOptions(meta) : [],
  };
}

function collectProjectDirs(root, depth = 1) {
  const out = [];
  if (!existsSync(root)) return out;
  let entries = [];
  try { entries = readdirSync(root, { withFileTypes: true }); } catch { return out; }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = join(root, entry.name);
    if (existsSync(join(dir, 'project.json'))) out.push(dir);
    else if (depth > 1) out.push(...collectProjectDirs(dir, depth - 1));
  }
  return out;
}

/** Scan the local Wallpaper Engine library (workshop + local projects). */
export function scanLibrary() {
  const items = [];
  const seen = new Set();
  for (const root of workshopRoots()) {
    const source = root.includes('workshop') ? 'workshop' : 'local';
    const dirs = source === 'workshop' ? collectProjectDirs(root, 1) : collectProjectDirs(root, 3);
    for (const dir of dirs) {
      if (seen.has(dir)) continue;
      seen.add(dir);
      const item = readProject(dir, source);
      if (item) items.push(item);
    }
  }
  items.sort((a, b) => a.title.localeCompare(b.title, 'zh-CN'));
  return items;
}

export function durationOf(file) {
  if (!isVideoFile(file)) return 0;
  const out = spawnSync(findFfprobe(), [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ], { encoding: 'utf8', windowsHide: true });
  const value = Number.parseFloat(`${out.stdout || ''}`);
  return Number.isFinite(value) ? value : 0;
}
