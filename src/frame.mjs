import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { findFfmpeg, findFfprobe } from './paths.mjs';
import { dataPath, ensureDataDir } from './state.mjs';

const VIDEO = /\.(mp4|webm|mov|mkv|m4v|avi)$/i;

export function isVideo(path) {
  return VIDEO.test(path);
}

function run(args) {
  const ffmpeg = findFfmpeg();
  const result = spawnSync(ffmpeg, args, { encoding: 'utf8', windowsHide: true });
  if (result.error) {
    throw new Error(`ffmpeg 启动失败：${result.error.message}。请安装 ffmpeg 并加入 PATH，或用 FFMPEG 环境变量指定路径。`);
  }
  if (result.status !== 0) {
    const tail = `${result.stderr || ''}`.trim().split(/\r?\n/).slice(-4).join('\n');
    throw new Error(`ffmpeg 处理失败（exit ${result.status}）：\n${tail}`);
  }
}

function vf(width) {
  // Single quotes are ffmpeg filter-graph syntax, not shell quoting: they protect the comma inside min().
  return `scale='min(${width},iw)':-2`;
}

/** Natural width / height of a still, or null when ffprobe cannot read it. */
export function imageAspect(file) {
  if (!file || !existsSync(file)) return null;
  const result = spawnSync(findFfprobe(), [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=s=x:p=0', file,
  ], { encoding: 'utf8', windowsHide: true });
  if (result.error || result.status !== 0) return null;
  const match = `${result.stdout || ''}`.match(/^(\d+)x(\d+)\s*$/m);
  const width = Number(match?.[1]);
  const height = Number(match?.[2]);
  return width > 0 && height > 0 ? width / height : null;
}

/**
 * Render a wallpaper's two files from an image or a video frame. The full copy
 * keeps native captures up to WebWallGL's 8192 px single-frame limit; the CSS
 * copy stays 2560 wide to keep injected payload small. Preset snapshots use the
 * same function so their image hash matches a later apply exactly.
 */
export function renderWallpaperFiles(input, { at = 3, full, inject } = {}) {
  if (!existsSync(input)) throw new Error(`找不到文件：${input}`);
  if (!full || !inject) throw new Error('缺少壁纸输出路径。');
  const fromVideo = isVideo(input);
  const base = ['-y', ...(fromVideo ? ['-ss', String(at)] : []), '-i', input, '-frames:v', '1'];
  run([...base, '-vf', vf(8192), '-q:v', '2', full]);
  run(['-y', '-i', full, '-frames:v', '1', '-vf', vf(2560), '-q:v', '4', inject]);
  return { source: basename(input), at: fromVideo ? Number(at) : null };
}

/**
 * Turn an image or a video (one frame at `at` seconds) into the lite wallpaper.
 * Produces:
 *   data/wallpaper.jpg         - full-size frame used for analysis and previews
 *   data/wallpaper.inject.jpg  - CSS copy for the injected display size
 */
export function setWallpaper(input, { at = 3 } = {}) {
  ensureDataDir();
  const full = dataPath('wallpaper.jpg');
  const inject = dataPath('wallpaper.inject.jpg');
  const info = renderWallpaperFiles(input, { at, full, inject });
  return { ...info, image: full, injectImage: inject };
}
