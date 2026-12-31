#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyCss, portOpen } from '../src/cdp.mjs';
import { applyNativeTheme } from '../src/codex-config.mjs';
import { buildCss } from '../src/css.mjs';
import { setWallpaper } from '../src/frame.mjs';
import { info, install, uninstall } from '../src/install.mjs';
import { analyze } from '../src/palette.mjs';
import { DEFAULTS, loadState, saveState } from '../src/state.mjs';

function parse(argv) {
  const positional = [];
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const value = argv[i];
    if (value.startsWith('--')) {
      const key = value.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) options[key] = true;
      else { options[key] = next; i++; }
    } else positional.push(value);
  }
  return { positional, options };
}

const num = (value, fallback) => (value === undefined ? fallback : Number(value));

async function main() {
  const { positional, options } = parse(process.argv.slice(2));
  const command = positional[0] || 'help';

  if (command === 'help' || options.help) {
    console.log(`CodeX-Skin-Studio-lite

  codex-skin-lite set <图片或视频> [--at 5] [--mode auto|light|dark]
                         [--glass 0.07] [--blur 0] [--scrim 0.38] [--port 9335]
  codex-skin-lite launch [--port 9335] [--no-restart]
  codex-skin-lite tune   [--glass 0.07] [--blur 0] [--scrim 0.38] [--mode light|dark]
  codex-skin-lite apply  [--port 9335]
  codex-skin-lite status
  codex-skin-lite install [--port 9335]
  codex-skin-lite uninstall [--purge]
`);
    return;
  }

  if (command === 'set') {
    const input = positional[1];
    if (!input) throw new Error('用法：set <图片或视频> [--at 秒]');
    const state = { ...DEFAULTS, ...(loadState() || {}) };
    const frame = setWallpaper(input, { at: num(options.at, 3) });
    const palette = analyze(frame.image, { mode: options.mode || 'auto' });
    Object.assign(state, {
      source: frame.source,
      at: frame.at,
      mode: palette.mode,
      palette,
      glass: num(options.glass, state.glass),
      blur: num(options.blur, state.blur),
      scrim: num(options.scrim, state.scrim),
      port: num(options.port, state.port),
      updatedAt: new Date().toISOString(),
    });
    saveState(state);
    const native = applyNativeTheme(palette);
    let injected = '未运行带调试端口的 Codex';
    if (await portOpen(state.port)) {
      const result = await applyCss(state.port, buildCss(state));
      injected = result.applied ? `已注入《${result.title}》` : '找到端口但未找到主窗口';
    }
    console.log(JSON.stringify({
      wallpaper: frame.source,
      frameAt: frame.at,
      mode: palette.mode,
      palette: { accent: palette.accent, surface: palette.surface, ink: palette.ink },
      glass: state.glass, blur: state.blur, scrim: state.scrim,
      nativeTheme: native.configPath,
      injected,
      hint: '原生配色需要重启 Codex 后生效；重启后运行 launch（或点桌面 Codex 图标）。',
    }, null, 2));
    return;
  }

  if (command === 'tune' || command === 'style') {
    const state = loadState();
    if (!state) throw new Error('尚未设置壁纸，请先运行 set。');
    if (options.glass !== undefined) state.glass = Number(options.glass);
    if (options.blur !== undefined) state.blur = Number(options.blur);
    if (options.scrim !== undefined) state.scrim = Number(options.scrim);
    if (options.mode !== undefined) {
      if (!['light', 'dark'].includes(options.mode)) throw new Error('--mode 只能是 light 或 dark。');
      state.mode = options.mode;
      state.palette = { ...state.palette, mode: options.mode, ink: options.mode === 'dark' ? '#ededed' : '#1a1c1f' };
      applyNativeTheme(state.palette);
    }
    saveState(state);
    let injected = false;
    if (await portOpen(state.port)) {
      injected = (await applyCss(state.port, buildCss(state))).applied;
    }
    console.log(JSON.stringify({ glass: state.glass, blur: state.blur, scrim: state.scrim, mode: state.mode, injected }, null, 2));
    return;
  }

  if (command === 'apply') {
    const state = loadState();
    if (!state) throw new Error('尚未设置壁纸，请先运行 set。');
    const port = num(options.port, state.port);
    const result = await applyCss(port, buildCss(state));
    if (!result.applied) throw new Error(`端口 127.0.0.1:${port} 上没有找到 Codex 主窗口。请用 launch 启动带壁纸的 Codex。`);
    console.log(`已应用到《${result.title}》。`);
    return;
  }

  if (command === 'launch') {
    const launcher = fileURLToPath(new URL('../src/launcher.mjs', import.meta.url));
    const args = [launcher];
    if (options.port) args.push('--port', String(options.port));
    if (options['no-restart']) args.push('--no-restart');
    const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
    process.exitCode = result.status ?? 1;
    return;
  }

  if (command === 'install') {
    const result = install({ port: num(options.port, 9335) });
    console.log(JSON.stringify({
      shortcut: result.lnk,
      shortcutBackup: result.backup,
      launcher: result.vbs,
      icon: result.codex.exe,
      note: '桌面的 Codex 图标现在会以带壁纸模式启动 Codex；原快捷方式已备份。官方开始菜单入口仍是纯原生启动。',
    }, null, 2));
    return;
  }

  if (command === 'uninstall') {
    const result = uninstall({ purge: Boolean(options.purge) });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  if (command === 'status') {
    const state = loadState();
    const details = info();
    console.log(JSON.stringify({
      configured: Boolean(state),
      wallpaper: state?.source || null,
      frameAt: state?.at ?? null,
      mode: state?.mode || null,
      palette: state?.palette || null,
      glass: state?.glass, blur: state?.blur, scrim: state?.scrim,
      port: state?.port || 9335,
      portOpen: state ? await portOpen(state.port) : false,
      codexExe: details.codexExe,
      shortcut: details.shortcut,
      shortcutBackup: details.shortcutBackup,
      dataDir: details.data,
    }, null, 2));
    return;
  }

  throw new Error(`未知命令：${command}`);
}

main().catch((error) => {
  console.error(`错误：${error.message}`);
  process.exitCode = 1;
});
