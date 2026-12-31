import { cpSync, existsSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DATA_DIR, ROOT } from './paths.mjs';
import { findCodex } from './paths.mjs';
import { dataPath, ensureDataDir } from './state.mjs';

const LAUNCHER = fileURLToPath(new URL('./launcher.mjs', import.meta.url));
const CLI = fileURLToPath(new URL('../bin/codex-skin-lite.mjs', import.meta.url));

function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function makeShortcut(lnkPath, target, args, icon, workdir, description) {
  const script = [
    '$sh = New-Object -ComObject WScript.Shell',
    `$s = $sh.CreateShortcut(${psQuote(lnkPath)})`,
    `$s.TargetPath = ${psQuote(target)}`,
    `$s.Arguments = ${psQuote(args)}`,
    `$s.IconLocation = ${psQuote(icon)}`,
    `$s.WorkingDirectory = ${psQuote(workdir)}`,
    `$s.Description = ${psQuote(description)}`,
    '$s.Save()',
  ].join('\n');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) throw new Error(`创建快捷方式失败：${result.stderr || result.stdout || 'unknown'}`);
}

function desktopDirs() {
  const dirs = [];
  const one = spawnSync('powershell.exe', ['-NoProfile', '-Command', '[Environment]::GetFolderPath("Desktop")'], { encoding: 'utf8', windowsHide: true });
  if (one.status === 0 && one.stdout.trim()) dirs.push(one.stdout.trim());
  const publicDesktop = join(process.env.PUBLIC || 'C:\\Users\\Public', 'Desktop');
  if (dirs.length && existsSync(publicDesktop) && !dirs.includes(publicDesktop)) dirs.push(publicDesktop);
  return dirs;
}

function writePickerCmd() {
  ensureDataDir();
  const cmd = dataPath('pick.cmd');
  // Keep batch files ASCII: cmd.exe decodes .cmd with the OEM code page, not UTF-8.
  writeFileSync(cmd, `@echo off\r\ntitle Codex Wallpaper Picker\r\n"${process.execPath}" "${CLI}" pick\r\n`);
  return cmd;
}

function writeVbs(port) {
  ensureDataDir();
  const vbs = dataPath('launch.vbs');
  const node = process.execPath;
  const line = `CreateObject("WScript.Shell").Run "${`"${node}" "${LAUNCHER}" --port ${port}`.replace(/"/g, '""')}", 0, False`;
  // The expression above escapes quotes for VBScript: "" inside a string means one literal ".
  writeFileSync(vbs, `${line}\n`);
  return vbs;
}

export function install({ port = 9335 } = {}) {
  const codex = findCodex();
  if (!codex) throw new Error('未找到 Microsoft Store 版 Codex（OpenAI.Codex）。');
  const vbs = writeVbs(port);
  const dirs = desktopDirs();
  if (!dirs.length) throw new Error('无法定位桌面目录。');
  const desktop = dirs[0];
  const lnk = join(desktop, 'Codex.lnk');
  const backup = `${lnk}.codex-lite-backup`;
  if (existsSync(lnk) && !existsSync(backup)) cpSync(lnk, backup);
  makeShortcut(lnk, 'wscript.exe', `"${vbs}"`, `${codex.exe},0`, ROOT, 'Codex (CodeX-Skin-Studio-lite)');
  const pickCmd = writePickerCmd();
  const pickerLnk = join(desktop, 'Codex 换壁纸.lnk');
  makeShortcut(pickerLnk, 'cmd.exe', `/c ""${pickCmd}""`, `${codex.exe},0`, ROOT, 'Codex 换壁纸（从 Wallpaper Engine 已下载壁纸里选帧）');
  return { lnk, backup, vbs, codex, pickCmd, pickerLnk };
}

export function uninstall({ purge = false } = {}) {
  const dirs = desktopDirs();
  const lnk = dirs.length ? join(dirs[0], 'Codex.lnk') : null;
  const backup = lnk ? `${lnk}.codex-lite-backup` : null;
  let restored = false;
  if (lnk && backup && existsSync(backup)) {
    rmSync(lnk, { force: true });
    renameSync(backup, lnk);
    restored = true;
  } else if (lnk && existsSync(lnk)) {
    unlinkSync(lnk);
  }
  if (dirs.length) rmSync(join(dirs[0], 'Codex 换壁纸.lnk'), { force: true });
  const lock = dataPath('agent.lock');
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, 'utf8').trim());
    if (pid) { try { process.kill(pid); } catch { /* already gone */ } }
    rmSync(lock, { force: true });
  }
  if (purge && existsSync(DATA_DIR)) rmSync(DATA_DIR, { recursive: true, force: true });
  return { restored, purged: purge };
}

export function info() {
  const codex = findCodex();
  const desktop = desktopDirs()[0];
  return {
    root: ROOT,
    data: DATA_DIR,
    codexExe: codex?.exe || null,
    desktop,
    shortcut: desktop ? join(desktop, 'Codex.lnk') : null,
    shortcutBackup: desktop ? join(desktop, 'Codex.lnk.codex-lite-backup') : null,
    pickerShortcut: desktop ? join(desktop, 'Codex 换壁纸.lnk') : null,
    launcher: dataPath('launch.vbs'),
    pickCmd: dataPath('pick.cmd'),
  };
}
