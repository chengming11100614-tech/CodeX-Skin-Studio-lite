#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyWallpaper } from '../src/apply.mjs';
import { applyCss, portOpen } from '../src/cdp.mjs';
import { applyNativeTheme } from '../src/codex-config.mjs';
import { buildCss } from '../src/css.mjs';
import { imageAspect } from '../src/frame.mjs';
import { info, install, uninstall } from '../src/install.mjs';
import { listPresets, normalizePlayer } from '../src/presets.mjs';
import { dataPath, loadState, saveState } from '../src/state.mjs';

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

function tintValue(value) {
  if (value === undefined) return undefined;
  if (value === 'auto') return 'auto';
  if (!/^#[0-9a-fA-F]{6}$/.test(String(value))) throw new Error('--tint 需要 #RRGGBB 颜色，或 auto。');
  return String(value).toLowerCase();
}

function panPercent(value) {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 100) throw new Error('--pan-x / --pan-y 需要 0 到 100 的数字。');
  return n;
}

function zoomPercent(value) {
  if (value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 10 || n > 300) throw new Error('--zoom 需要 10 到 300 的数字（100 表示完整适配窗口）。');
  return n;
}

function flagValue(value) {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value;
  return !/^(false|0|no|off)$/i.test(String(value).trim());
}

async function main() {
  const { positional, options } = parse(process.argv.slice(2));
  const command = positional[0] || 'help';

  if (command === 'help' || options.help) {
    console.log(`CodeX-Skin-Studio-lite

  codex-skin-lite set <图片或视频> [--at 5] [--mode auto|light|dark] [--flip-x]
                         [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto]
                         [--pan-x 50] [--pan-y 50] [--zoom 100] [--port 9335]
  codex-skin-lite launch [--port 9335] [--no-restart]
  codex-skin-lite tune   [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto] [--mode light|dark]
                         [--pan-x 50] [--pan-y 50] [--zoom 100] [--flip-x|--flip-x false]
  codex-skin-lite apply  [--port 9335]
  codex-skin-lite pick   [--no-open] [--port 0]
  codex-skin-lite status
  codex-skin-lite install [--port 9335]
  codex-skin-lite uninstall [--purge]

install 会创建桌面“Codex 换壁纸”快捷方式，并把桌面 Codex 图标改为带壁纸的新启动方式
（原快捷方式备份为 Codex.lnk.codex-lite-backup）。
每次应用壁纸都会自动保存为预设；在“Codex 换壁纸”的“播放器”里勾选列表并启用，
之后每次通过带壁纸的桌面 Codex 图标启动时会轮换到下一张未播放的预设。
`);
    return;
  }

  if (command === 'set') {
    const input = positional[1];
    if (!input) throw new Error('用法：set <图片或视频> [--at 秒]');
    const result = await applyWallpaper(input, {
      at: options.at,
      mode: options.mode || 'auto',
      glass: options.glass,
      blur: options.blur,
      scrim: options.scrim,
      tint: tintValue(options.tint),
      panX: panPercent(options['pan-x']),
      panY: panPercent(options['pan-y']),
      zoom: zoomPercent(options.zoom),
      flipX: flagValue(options['flip-x']) === true,
      port: options.port,
    });
    console.log(JSON.stringify({
      wallpaper: result.frame.source,
      frameAt: result.frame.at,
      mode: result.palette.mode,
      palette: { accent: result.palette.accent, surface: result.palette.surface, ink: result.palette.ink },
      glass: result.state.glass, blur: result.state.blur, scrim: result.state.scrim,
      panX: result.state.panX, panY: result.state.panY, zoom: result.state.zoom, flipX: result.state.flipX === true,
      nativeTheme: result.native.configPath,
      injected: result.injected ? `已注入《${result.title}》` : '未运行带调试端口的 Codex',
      preset: result.preset ? { id: result.preset.id, title: result.preset.title } : null,
      presetError: result.presetError || null,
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
    if (options['pan-x'] !== undefined) state.panX = panPercent(options['pan-x']);
    if (options['pan-y'] !== undefined) state.panY = panPercent(options['pan-y']);
    if (state.panX === undefined) state.panX = 50;
    if (state.panY === undefined) state.panY = 50;
    if (state.zoom === undefined) state.zoom = 100;
    if (options['flip-x'] !== undefined) state.flipX = flagValue(options['flip-x']) === true;
    if (options.zoom !== undefined) {
      const nextZoom = zoomPercent(options.zoom);
      if (nextZoom !== 100 && !(Number(state.aspect) > 0)) {
        const aspect = imageAspect(dataPath(state.image || 'wallpaper.jpg'));
        if (!aspect) throw new Error('设置 --zoom 需要 ffprobe 读取壁纸宽高；请确认 ffprobe 可用。');
        state.aspect = aspect;
      }
      state.zoom = nextZoom;
    }
    if (options.mode !== undefined) {
      if (!['light', 'dark'].includes(options.mode)) throw new Error('--mode 只能是 light 或 dark。');
      state.mode = options.mode;
      state.palette = { ...state.palette, mode: options.mode, ink: options.mode === 'dark' ? '#ededed' : '#1a1c1f' };
      applyNativeTheme(state.palette);
    }
    const tint = tintValue(options.tint);
    if (tint === 'auto') delete state.tint;
    else if (tint !== undefined) state.tint = tint;
    saveState(state);
    let injected = false;
    if (await portOpen(state.port)) {
      injected = (await applyCss(state.port, buildCss(state))).applied;
    }
    console.log(JSON.stringify({ glass: state.glass, blur: state.blur, scrim: state.scrim, panX: state.panX, panY: state.panY, zoom: state.zoom, flipX: state.flipX === true, mode: state.mode, tint: state.tint || state.palette?.glassTint || null, injected }, null, 2));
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

  if (command === 'pick') {
    const { startPicker } = await import('../src/picker.mjs');
    const pickerArgs = [];
    if (options['no-open']) pickerArgs.push('--no-open');
    if (options.port !== undefined) pickerArgs.push('--port', String(options.port));
    if (options.timeout !== undefined) pickerArgs.push('--timeout', String(options.timeout));
    if (options.headless) pickerArgs.push('--headless');
    await startPicker(pickerArgs);
    return;
  }

  if (command === 'install') {
    const result = install({ port: num(options.port, 9335) });
    console.log(JSON.stringify({
      shortcut: result.lnk,
      shortcutBackup: result.backup,
      pickerShortcut: result.pickerLnk,
      launcher: result.vbs,
      icon: result.codex.exe,
      note: '桌面的 Codex 图标现在会以带壁纸模式启动 Codex（原快捷方式已备份）；新增“Codex 换壁纸”图标用于从已下载的 Wallpaper Engine 壁纸里选帧。官方开始菜单入口仍是纯原生启动。',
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
      panX: state?.panX ?? 50, panY: state?.panY ?? 50, zoom: state?.zoom ?? 100, flipX: state?.flipX === true,
      port: state?.port || 9335,
      portOpen: state ? await portOpen(state.port) : false,
      presets: listPresets().length,
      activePreset: state?.activePreset || null,
      player: normalizePlayer(state?.player),
      codexExe: details.codexExe,
      shortcut: details.shortcut,
      shortcutBackup: details.shortcutBackup,
      pickerShortcut: details.pickerShortcut,
      launcher: details.launcher,
      pickCmd: details.pickCmd,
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
