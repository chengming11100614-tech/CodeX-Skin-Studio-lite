import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import { findFfmpeg } from './paths.mjs';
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

/**
 * Turn an image or a video (one frame at `at` seconds) into the lite wallpaper.
 * Produces:
 *   data/wallpaper.jpg         - full-size frame used for analysis and previews
 *   data/wallpaper.inject.jpg  - CSS copy generated for the display's physical
 *                                pixels (2.5K wide by default; never upscaled)
 */
export function setWallpaper(input, { at = 3 } = {}) {
  if (!existsSync(input)) throw new Error(`找不到文件：${input}`);
  ensureDataDir();
  const full = dataPath('wallpaper.jpg');
  const inject = dataPath('wallpaper.inject.jpg');
  const fromVideo = isVideo(input);
  const base = ['-y', ...(fromVideo ? ['-ss', String(at)] : []), '-i', input, '-frames:v', '1'];
  // Keep native captures up to WebWallGL's 8192 px single-frame limit. The old
  // 2560/1600 caps left a 1602-px scene capture almost untouched while giving
  // the injected CSS a 1600-px copy for a 2560-px physical display, so Codex
  // softened it. The CSS copy stays 2560 wide to keep injected payload small.
  run([...base, '-vf', vf(8192), '-q:v', '2', full]);
  run(['-y', '-i', full, '-frames:v', '1', '-vf', vf(2560), '-q:v', '4', inject]);
  return { source: basename(input), at: fromVideo ? Number(at) : null, image: full, injectImage: inject };
}
