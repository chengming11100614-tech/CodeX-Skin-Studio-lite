import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

export const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const DATA_DIR = process.env.CODEX_LITE_DATA ? resolve(process.env.CODEX_LITE_DATA) : join(ROOT, 'data');

export const WINDOWS_APPS = 'C:\\Program Files\\WindowsApps';

/**
 * Find the newest installed Microsoft Store Codex package.
 * C:\Program Files\WindowsApps is not listable from a normal Node process, so
 * the WinRT package inventory (PowerShell Get-AppxPackage) is the first choice;
 * a directory scan is only a fallback for elevated shells.
 */
export function findCodex() {
  const fromAppx = spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    'Get-AppxPackage -Name OpenAI.Codex | Sort-Object Version -Descending | Select-Object -First 1 | ForEach-Object { "$($_.InstallLocation)|$($_.PackageFamilyName)|$($_.Version)" }',
  ], { encoding: 'utf8', windowsHide: true });
  const line = `${fromAppx.stdout || ''}`.trim().split(/\r?\n/).pop() || '';
  const [packageDir, family, version] = line.split('|');
  if (packageDir && family && existsSync(join(packageDir, 'app', 'ChatGPT.exe'))) {
    return { exe: join(packageDir, 'app', 'ChatGPT.exe'), packageDir, family, version: version || '' };
  }
  if (!existsSync(WINDOWS_APPS)) return null;
  try {
    const candidates = readdirSync(WINDOWS_APPS)
      .filter((name) => name.startsWith('OpenAI.Codex_'))
      .map((name) => ({ name, dir: join(WINDOWS_APPS, name) }))
      .filter(({ dir }) => existsSync(join(dir, 'app', 'ChatGPT.exe')))
      .sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }));
    if (!candidates.length) return null;
    const { name, dir } = candidates[0];
    const match = name.match(/^(OpenAI\.Codex)_(.+?)_x64__([a-z0-9]+)$/i);
    const familyName = match ? `${match[1]}_${match[3]}` : name.split('_').slice(0, 2).join('_');
    return { exe: join(dir, 'app', 'ChatGPT.exe'), packageDir: dir, family: familyName, version: match ? match[2] : '' };
  } catch {
    return null;
  }
}

/** Electron userData directory used by the packaged Codex app. */
export function codexProfile(codex = findCodex()) {
  if (process.env.CODEX_LITE_PROFILE) return resolve(process.env.CODEX_LITE_PROFILE);
  if (!codex) return null;
  return join(process.env.LOCALAPPDATA, 'Packages', codex.family, 'LocalCache', 'Roaming', 'Codex');
}

export function codexConfigPath() {
  return join(process.env.USERPROFILE || homedir(), '.codex', 'config.toml');
}

export function findFfmpeg() {
  if (process.env.FFMPEG && existsSync(process.env.FFMPEG)) return process.env.FFMPEG;
  return 'ffmpeg';
}

export function findFfprobe() {
  if (process.env.FFPROBE && existsSync(process.env.FFPROBE)) return process.env.FFPROBE;
  return 'ffprobe';
}

export const isWindows = process.platform === 'win32';

export function ensureDir(dir) {
  if (!existsSync(dir)) {
    // mkdirSync is imported lazily to keep this module dependency-light for callers that only read paths.
    // eslint-disable-next-line global-require
    return import('node:fs').then((fs) => fs.mkdirSync(dir, { recursive: true }));
  }
}
