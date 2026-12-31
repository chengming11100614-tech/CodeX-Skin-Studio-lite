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

/**
 * Keep one CDP connection per open Codex renderer window. Missing or reloaded
 * windows are (re)injected on the next pass; the chat, detached conversations
 * and other app views must all carry the same skin.
 */
async function syncWindows(clients, port, css, force) {
  let pages = [];
  try { pages = await listPages(port); } catch { /* port went away; let caller idle */ }
  const ids = new Set(pages.map((page) => page.id));
  for (const [id, client] of clients) {
    if (!ids.has(id)) {
      try { client.close(); } catch { /* ignore */ }
      clients.delete(id);
    }
  }
  for (const page of pages) {
    let client = clients.get(page.id);
    try {
      if (!client) {
        client = new CdpPage(page.webSocketDebuggerUrl);
        await client.open();
        clients.set(page.id, client);
        await client.evaluate(styleExpression(css));
      } else if (force) {
        await client.evaluate(styleExpression(css));
      } else {
        const present = await client.evaluate(`Boolean(document.getElementById(${JSON.stringify(STYLE_ID)}))`);
        if (!present) await client.evaluate(styleExpression(css));
      }
    } catch {
      try { client?.close(); } catch { /* ignore */ }
      clients.delete(page.id);
    }
  }
  return clients.size;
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
    const clients = new Map();
    const count = await syncWindows(clients, port, css, true);
    for (const client of clients.values()) client.close();
    if (!count) { console.error('没有找到带侧栏的 Codex 窗口。'); process.exitCode = 1; return; }
    console.log(`已注入壁纸样式（${count} 个窗口）。`);
    return;
  }

  if (!acquireLock()) { console.log('已有 lite 代理在运行，跳过。'); return; }
  process.on('exit', releaseLock);
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));

  const clients = new Map();
  let idleSince = Date.now();
  let force = true;
  for (;;) {
    if (!(await portOpen(port))) {
      for (const client of clients.values()) client.close();
      clients.clear();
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
          force = true;
        }
      }
      await syncWindows(clients, port, css, force);
      force = false;
    } catch {
      for (const client of clients.values()) client.close();
      clients.clear();
      force = true;
    }
    await sleep(1500);
  }
  for (const client of clients.values()) client.close();
  releaseLock();
}

run().catch((error) => {
  console.error(error.message);
  releaseLock();
  process.exitCode = 1;
});
