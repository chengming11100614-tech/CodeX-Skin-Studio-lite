import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyCss, portOpen } from './cdp.mjs';
import { buildCss } from './css.mjs';
import { codexProfile, findCodex } from './paths.mjs';
import { rotateForLaunch } from './presets.mjs';
import { loadState } from './state.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const AGENT = fileURLToPath(new URL('./agent.mjs', import.meta.url));

function parseArgs(argv) {
  const args = { port: null, restart: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') args.port = Number(argv[++i]);
    else if (argv[i] === '--no-restart') args.restart = false;
  }
  return args;
}

function codexRunning() {
  const out = spawnSync('tasklist', ['/FI', 'IMAGENAME eq ChatGPT.exe', '/NH'], { encoding: 'utf8', windowsHide: true });
  return /ChatGPT\.exe/i.test(out.stdout || '');
}

function stopCodex() {
  spawnSync('taskkill', ['/IM', 'ChatGPT.exe', '/T', '/F'], { windowsHide: true });
}

function startAgent(port) {
  // Keep the resident helper tiny; the whole lite agent is a single Node process (~45 MB RSS).
  const child = spawn(process.execPath, ['--max-old-space-size=64', AGENT, '--port', String(port), '--idle', '120'], {
    detached: true, stdio: 'ignore', windowsHide: true, cwd: process.cwd(),
  });
  child.unref();
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  let state = loadState();
  if (!state) { console.error('尚未设置壁纸，请先运行 set <图片或视频>。'); process.exitCode = 1; return; }
  const port = args.port ?? state.port ?? 9335;

  if (await portOpen(port)) {
    await applyCss(port, buildCss(state));
    startAgent(port);
    console.log('Codex 已在带壁纸模式运行，已刷新样式。');
    return;
  }

  const codex = findCodex();
  if (!codex) { console.error('未找到 Microsoft Store 版 Codex（OpenAI.Codex）。'); process.exitCode = 1; return; }
  const profile = codexProfile(codex);
  if (!profile) { console.error('无法定位 Codex 的 profile 目录。'); process.exitCode = 1; return; }

  if (codexRunning()) {
    if (!args.restart) {
      console.error('Codex 当前以普通模式运行。完全退出它，或允许 lite 重启它（默认）。');
      process.exitCode = 2;
      return;
    }
    stopCodex();
    await sleep(1200);
  }

  // This is a fresh Codex launch (not the "already running" refresh above), so
  // the optional player advances here before Codex reads its native theme.
  try {
    const picked = await rotateForLaunch();
    if (picked) {
      state = picked.state;
      console.log(`播放器：切换到预设《${picked.preset.title || picked.preset.id}》。`);
      if (picked.themeError) console.warn(`播放器已切换壁纸，但写入原生配色失败：${picked.themeError}`);
    }
  } catch (error) {
    console.warn(`播放器轮换失败，继续使用当前壁纸：${error.message}`);
  }

  startAgent(port);
  const child = spawn(codex.exe, [
    '--remote-debugging-address=127.0.0.1',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
  ], { detached: true, stdio: 'ignore', windowsHide: false });
  child.unref();

  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    await sleep(500);
    if (await portOpen(port)) {
      await applyCss(port, buildCss(state));
      console.log(`已启动带壁纸的 Codex（CDP 127.0.0.1:${port}）。`);
      return;
    }
  }
  console.error('Codex 已启动，但 30 秒内没有出现本机调试端口。Codex 可能忽略了启动参数；请检查版本是否仍支持 --remote-debugging-port。');
  process.exitCode = 1;
}

run().catch((error) => { console.error(error.message); process.exitCode = 1; });
