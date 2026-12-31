import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { CdpPage, listPages, portOpen } from './cdp.mjs';
import { buildCss, STYLE_ID } from './css.mjs';
import { dataPath, ensureDataDir, loadState, statePath } from './state.mjs';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function parseArgs(argv) {
  const args = { port: null, once: false, idle: 90 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') args.port = Number(argv[++i]);
    else if (argv[i] === '--once') args.once = true;
    else if (argv[i] === '--idle') args.idle = Number(argv[++i]);
  }
  return args;
}

async function findMain(port) {
  for (const page of await listPages(port)) {
    const client = new CdpPage(page.webSocketDebuggerUrl);
    try {
      await client.open();
      if (await client.evaluate('Boolean(document.querySelector("aside.app-shell-left-panel") || document.querySelector("aside"))')) return client;
      client.close();
    } catch { client.close(); }
  }
  return null;
}

function styleExpression(css) {
  return `(() => {
    let style = document.getElementById(${JSON.stringify(STYLE_ID)});
    if (!style) {
      style = document.createElement('style');
      style.id = ${JSON.stringify(STYLE_ID)};
      document.documentElement.appendChild(style);
    }
    style.textContent = ${JSON.stringify(css)};
    return style.textContent.length;
  })()`;
}

function lockPath() { return dataPath('agent.lock'); }

function acquireLock() {
  ensureDataDir();
  const path = lockPath();
  if (existsSync(path)) {
    const pid = Number(readFileSync(path, 'utf8').trim());
    if (pid && pid !== process.pid) {
      try { process.kill(pid, 0); return false; } catch { /* stale lock */ }
    }
  }
  writeFileSync(path, String(process.pid));
  return true;
}

function releaseLock() {
  try { unlinkSync(lockPath()); } catch { /* ignore */ }
}

async function run() {
  const args = parseArgs(process.argv.slice(2));
  const state = loadState();
  if (!state) { console.error('尚未设置壁纸，先运行 set 命令。'); process.exitCode = 1; return; }
  const port = args.port ?? state.port ?? 9335;
  let css = buildCss(state);
  let stamp = statSync(statePath()).mtimeMs;

  if (args.once) {
    const client = await findMain(port);
    if (!client) { console.error('没有找到带侧栏的 Codex 窗口。'); process.exitCode = 1; return; }
    await client.evaluate(styleExpression(css));
    client.close();
    console.log('已注入壁纸样式。');
    return;
  }

  if (!acquireLock()) { console.log('已有 lite 代理在运行，跳过。'); return; }
  process.on('exit', releaseLock);
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));

  let client = null;
  let idleSince = Date.now();
  for (;;) {
    if (!(await portOpen(port))) {
      if (Date.now() - idleSince > args.idle * 1000) break;
      await sleep(1500);
      continue;
    }
    idleSince = Date.now();
    try {
      const current = statSync(statePath()).mtimeMs;
      if (current !== stamp) {
        const next = loadState();
        if (next) {
          css = buildCss(next);
          stamp = current;
          if (client) await client.evaluate(styleExpression(css));
        }
      }
      if (!client) {
        client = await findMain(port);
        if (client) await client.evaluate(styleExpression(css));
      } else {
        const present = await client.evaluate(`Boolean(document.getElementById(${JSON.stringify(STYLE_ID)}))`);
        if (!present) await client.evaluate(styleExpression(css));
      }
    } catch {
      client?.close();
      client = null;
    }
    await sleep(2000);
  }
  client?.close();
  releaseLock();
}

run().catch((error) => {
  console.error(error.message);
  releaseLock();
  process.exitCode = 1;
});
