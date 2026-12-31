import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyWallpaper } from './apply.mjs';
import { CdpPage, listPages } from './cdp.mjs';
import { findFfmpeg } from './paths.mjs';
import { DATA_DIR } from './paths.mjs';
import {
  activatePreset, composePresetTitle, deletePreset, getPreset, listPresets, normalizePlayer, resetPlayerProgress,
  savePresetFromImage, updatePlayerConfig, videoFrameLabel,
} from './presets.mjs';
import { loadState } from './state.mjs';
import { durationOf, scanLibrary } from './we-library.mjs';
import {
  startLiveServer, launchPickerWindow, killPickerWindow, capturePickerRegion, pickerTargetAlive, findBrowser,
} from './live.mjs';

const HTML = readFileSync(fileURLToPath(new URL('./picker.html', import.meta.url)), 'utf8');
const MIME = { '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

function parseArgs(argv) {
  const args = { port: 0, open: true, timeout: 1800, headless: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') args.port = Number(argv[++i]);
    else if (argv[i] === '--no-open') args.open = false;
    else if (argv[i] === '--headless') args.headless = true;
    else if (argv[i] === '--timeout') args.timeout = Number(argv[++i]);
  }
  return args;
}

function sendJson(res, code, object) {
  const body = JSON.stringify(object);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  res.end(body);
}

function serveFile(res, path, type) {
  if (!path || !existsSync(path)) return sendJson(res, 404, { error: '文件不存在' });
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
  createReadStream(path).pipe(res);
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) { reject(new Error('请求体过大')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function readBinaryBody(req, limit = 64 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) { reject(new Error('图片过大')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeIdOf(itemId) {
  return itemId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
}

function frameCachePath(itemId, t) {
  return join(DATA_DIR, 'frames', `${safeIdOf(itemId)}-${Math.round(t * 20)}.jpg`);
}

function liveCapturePath(itemId) {
  return join(DATA_DIR, 'live', `${safeIdOf(itemId)}.jpg`);
}

const FALLBACK_CODEX_WINDOW = {
  available: false,
  width: 1440,
  height: 900,
  theme: 'light',
  sidebarRatio: 0.19,
  composer: { x: 0.363, y: 0.899, width: 0.478, height: 0.085 },
};

/**
 * Read the current Codex window metrics (CSS pixels) for the picker's "how it
 * will look in Codex" frame. Purely read-only: connect to the existing debug
 * port, evaluate size/layout on the largest app page, and disconnect.
 */
async function codexWindowMetrics() {
  let pages;
  try {
    pages = await listPages(Number(loadState()?.port) || 9335);
  } catch {
    return { ...FALLBACK_CODEX_WINDOW };
  }
  let best = null;
  for (const page of pages) {
    const client = new CdpPage(page.webSocketDebuggerUrl);
    try {
      await client.open();
      const result = await client.send('Runtime.evaluate', {
        returnByValue: true,
        expression: `(() => {
          const W = window.innerWidth, H = window.innerHeight;
          const aside = document.querySelector('aside.app-shell-left-panel');
          const ar = aside ? aside.getBoundingClientRect() : null;
          let composer = null;
          for (const el of document.querySelectorAll('[class*="ComposerLayoutRoot"]')) {
            const r = el.getBoundingClientRect();
            if (r.width > 60 && r.height > 30 && r.top >= H * 0.5) {
              composer = { x: r.x / W, y: r.y / H, width: r.width / W, height: r.height / H };
              break;
            }
          }
          const theme = document.documentElement.getAttribute('data-theme')
            || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
          return JSON.stringify({ width: W, height: H, theme, sidebarRatio: ar ? ar.width / W : null, composer });
        })()`,
      }, 3000);
      if (result.exceptionDetails) throw new Error('window metrics evaluate failed');
      const info = JSON.parse(result.result?.value || '{}');
      if (!(info.width > 0) || !(info.height > 0)) continue;
      if (!best || info.width * info.height > best.width * best.height) best = info;
    } catch {
      // A detached, loading or busy window must not break the preview.
    } finally {
      client.close();
    }
  }
  if (!best) return { ...FALLBACK_CODEX_WINDOW };
  return {
    available: true,
    width: best.width,
    height: best.height,
    theme: best.theme === 'dark' ? 'dark' : 'light',
    sidebarRatio: Number.isFinite(best.sidebarRatio) ? Math.max(0, Math.min(0.5, best.sidebarRatio)) : 0.19,
    composer: best.composer && best.composer.width > 0 && best.composer.height > 0
      ? best.composer
      : FALLBACK_CODEX_WINDOW.composer,
  };
}

function extractFrame(file, t, out) {
  const tmp = `${out}.tmp-${process.pid}.jpg`;
  const result = spawnSync(findFfmpeg(), [
    '-y', '-loglevel', 'error', '-ss', String(Math.max(0, t)), '-i', file, '-frames:v', '1',
    '-vf', "scale='min(960,iw)':-2", '-q:v', '4', tmp,
  ], { encoding: 'utf8', windowsHide: true });
  if (result.error) throw new Error(`ffmpeg 启动失败：${result.error.message}`);
  if (result.status !== 0 || !existsSync(tmp)) throw new Error('ffmpeg 截帧失败');
  renameSync(tmp, out);
}

export async function startPicker(argv = []) {
  const args = parseArgs(argv);
  const items = scanLibrary();
  const byId = new Map(items.map((item) => [item.id, item]));
  const token = randomBytes(12).toString('hex');
  for (const dir of ['frames', 'live']) {
    const path = join(DATA_DIR, dir);
    if (!existsSync(path)) mkdirSync(path, { recursive: true });
  }
  const durations = new Map();
  const live = await startLiveServer(items);
  let managed = null;
  let lastActivity = Date.now();
  let server;
  let closed = false;
  let windowWatch = null;

  const getDuration = (item) => {
    if (!item.isVideo) return 0;
    if (!durations.has(item.id)) durations.set(item.id, durationOf(item.file));
    return durations.get(item.id);
  };

  const checkToken = (url) => url.searchParams.get('token') === token;

  const shutdown = () => {
    if (closed) return;
    closed = true;
    try { if (windowWatch) clearInterval(windowWatch); } catch { /* ignore */ }
    killPickerWindow(managed);
    managed = null;
    try { live.server.close(); } catch { /* ignore */ }
    try { server?.close(); } catch { /* ignore */ }
  };

  const handler = async (req, res) => {
    lastActivity = Date.now();
    const url = new URL(req.url, 'http://127.0.0.1');
    if (!checkToken(url)) return sendJson(res, 403, { error: '无效的会话令牌' });
    try {
      if (req.method === 'GET' && url.pathname === '/') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
        res.end(HTML);
        return;
      }
      if (req.method === 'GET' && url.pathname === '/api/library') {
        const rows = [...byId.values()].map(({ id, title, type, author, source, isVideo, hasPreview, sceneOptions }) => ({
          id, title, type, author, source, isVideo, hasPreview,
          sceneOptions: Array.isArray(sceneOptions) ? sceneOptions : [],
          livePath: type === 'scene' ? `scene/${id}/` : (type === 'web' ? `web/${id}/` : null),
          hasCapture: !isVideo && existsSync(liveCapturePath(id)),
        }));
        return sendJson(res, 200, { items: rows, liveBase: live.base, captureReady: Boolean(managed) });
      }
      const item = byId.get(url.searchParams.get('id'));
      if (req.method === 'GET' && url.pathname === '/api/codex-window') {
        return sendJson(res, 200, await codexWindowMetrics());
      }
      if (req.method === 'GET' && url.pathname === '/api/player') {
        const state = loadState();
        const player = normalizePlayer(state?.player);
        const presets = listPresets().map((preset) => ({
          id: preset.id,
          title: preset.title,
          kind: preset.kind || '',
          at: preset.at ?? null,
          source: preset.source || '',
          createdAt: preset.createdAt || null,
          updatedAt: preset.updatedAt || null,
          panX: preset.panX ?? 50,
          panY: preset.panY ?? 50,
          zoom: preset.zoom ?? 100,
          flipX: preset.flipX === true,
          mode: preset.mode || 'light',
        }));
        return sendJson(res, 200, {
          ...player,
          presets,
          activePreset: state?.activePreset || null,
          configured: Boolean(state),
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/player/config') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const player = updatePlayerConfig({ enabled: body.enabled, list: body.list });
        return sendJson(res, 200, { ok: true, player });
      }
      if (req.method === 'POST' && url.pathname === '/api/player/reset') {
        return sendJson(res, 200, { ok: true, player: resetPlayerProgress() });
      }
      if (req.method === 'POST' && url.pathname === '/api/presets/activate') {
        const body = JSON.parse((await readBody(req)) || '{}');
        if (!getPreset(body.id)) return sendJson(res, 404, { error: '预设不存在或已被删除。' });
        const result = await activatePreset(body.id);
        const name = result.preset.title || result.preset.id;
        return sendJson(res, 200, {
          ok: true,
          title: name,
          preset: { id: result.preset.id, title: result.preset.title || '' },
          injected: result.injected,
          note: result.injected
            ? `已切换到预设《${name}》；玻璃配色和位置已立即更新，原生强调色在下次启动 Codex 后生效。`
            : `已切换到预设《${name}》；请通过桌面 Codex 图标启动带壁纸的 Codex。`,
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/presets/delete') {
        const body = JSON.parse((await readBody(req)) || '{}');
        if (!getPreset(body.id)) return sendJson(res, 404, { error: '预设不存在或已被删除。' });
        const preset = deletePreset(body.id);
        return sendJson(res, 200, { ok: true, id: preset.id, title: preset.title || '' });
      }
      if (req.method === 'GET' && url.pathname === '/api/info') {
        if (!item) return sendJson(res, 404, { error: '未找到壁纸' });
        return sendJson(res, 200, {
          id: item.id, title: item.title, type: item.type, isVideo: item.isVideo, hasPreview: item.hasPreview,
          sceneOptions: item.sceneOptions || [],
          duration: getDuration(item), hasCapture: !item.isVideo && existsSync(liveCapturePath(item.id)),
        });
      }
      if (req.method === 'GET' && url.pathname === '/api/preview') {
        if (!item) return sendJson(res, 404, { error: '未找到壁纸' });
        return serveFile(res, item.preview, MIME[extname(item.preview || '').toLowerCase()] || 'application/octet-stream');
      }
      if (req.method === 'GET' && url.pathname === '/api/live-image') {
        if (!item) return sendJson(res, 404, { error: '未找到壁纸' });
        return serveFile(res, liveCapturePath(item.id), 'image/jpeg');
      }
      if (req.method === 'GET' && url.pathname === '/api/frame') {
        if (!item) return sendJson(res, 404, { error: '未找到壁纸' });
        if (!item.isVideo) return serveFile(res, item.preview, MIME[extname(item.preview || '').toLowerCase()] || 'application/octet-stream');
        if (!item.file || !existsSync(item.file)) return sendJson(res, 404, { error: '视频文件不存在' });
        const duration = getDuration(item);
        const requested = Number(url.searchParams.get('t')) || 0;
        const t = Math.max(0, Math.min(requested, duration ? Math.max(0, duration - 0.05) : requested));
        const out = frameCachePath(item.id, t);
        if (!existsSync(out) || statSync(out).size === 0) extractFrame(item.file, t, out);
        return serveFile(res, out, 'image/jpeg');
      }
      // Scene projects are rendered by WebWallGL inside the picker at their
      // native resolution; the iframe hands the encoded JPEG back to the page,
      // which uploads the raw bytes here. This path does not need the managed
      // browser's CDP connection (so it also works in a normal fallback tab).
      if (req.method === 'POST' && url.pathname === '/api/live-capture-upload') {
        const selected = byId.get(url.searchParams.get('id'));
        if (!selected) return sendJson(res, 404, { error: '未找到壁纸' });
        if (!['scene', 'web'].includes(selected.type)) return sendJson(res, 400, { error: '只有场景/网页壁纸支持实时截取' });
        const bytes = await readBinaryBody(req);
        if (!bytes.length) return sendJson(res, 400, { error: '没有收到图像数据' });
        if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
          return sendJson(res, 400, { error: '图像格式不正确' });
        }
        const out = liveCapturePath(selected.id);
        const tmp = `${out}.tmp-${process.pid}.jpg`;
        try {
          writeFileSync(tmp, bytes);
          renameSync(tmp, out);
        } catch (error) {
          try { if (existsSync(tmp)) renameSync(tmp, `${tmp}.failed`); } catch { /* ignore */ }
          return sendJson(res, 500, { error: `保存原分辨率截图失败：${error.message}` });
        }
        let preset = null;
        let presetError = null;
        try {
          const flipParam = url.searchParams.get('flipX');
          const saved = savePresetFromImage(out, {
            title: composePresetTitle(selected.title, url.searchParams.get('variantLabel')),
            kind: selected.type,
            panX: url.searchParams.get('panX'),
            panY: url.searchParams.get('panY'),
            zoom: url.searchParams.get('zoom'),
            flipX: flipParam === null ? undefined : ['1', 'true'].includes(flipParam.toLowerCase()),
            baseState: loadState() || undefined,
          });
          preset = { id: saved.preset.id, title: saved.preset.title, created: saved.created };
        } catch (error) {
          presetError = error.message;
        }
        return sendJson(res, 200, { ok: true, bytes: bytes.length, preset, presetError });
      }
      if (req.method === 'POST' && url.pathname === '/api/save-frame') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const selected = byId.get(body.id);
        if (!selected) return sendJson(res, 404, { error: '未找到壁纸' });
        if (!selected.isVideo) return sendJson(res, 400, { error: '只有视频支持仅保存取帧为预设' });
        if (!selected.file || !existsSync(selected.file)) return sendJson(res, 409, { error: '视频文件不存在' });
        let at = Number(body.at);
        if (!Number.isFinite(at)) return sendJson(res, 400, { error: '缺少截帧时间' });
        const duration = getDuration(selected);
        at = Math.max(0, Math.min(at, duration ? Math.max(0, duration - 0.05) : at));
        try {
          const saved = savePresetFromImage(selected.file, {
            title: composePresetTitle(selected.title, videoFrameLabel(at)),
            kind: 'video',
            at,
            panX: body.panX,
            panY: body.panY,
            zoom: body.zoom,
            flipX: body.flipX === true,
            baseState: loadState() || undefined,
          });
          return sendJson(res, 200, {
            ok: true,
            at,
            preset: { id: saved.preset.id, title: saved.preset.title, created: saved.created },
          });
        } catch (error) {
          return sendJson(res, 500, { error: `保存取帧预设失败：${error.message}` });
        }
      }
      if (req.method === 'POST' && url.pathname === '/api/live-capture') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const selected = byId.get(body.id);
        if (!selected) return sendJson(res, 404, { error: '未找到壁纸' });
        if (!['scene', 'web'].includes(selected.type)) return sendJson(res, 400, { error: '只有场景/网页壁纸支持实时截取' });
        if (!managed) {
          return sendJson(res, 409, { error: '当前选择器不是在内置窗口里打开，无法实时截取；请重新运行 picker（需要 Edge 或 Chrome）。' });
        }
        if (!liveCapturePath(selected.id).endsWith('.jpg')) return sendJson(res, 400, { error: '无效的壁纸' });
        const out = liveCapturePath(selected.id);
        const tmp = `${out}.tmp-${process.pid}.jpg`;
        try {
          await capturePickerRegion(managed.wsUrl, body.rect, tmp);
          renameSync(tmp, out);
        } catch (error) {
          try { if (existsSync(tmp)) renameSync(tmp, `${tmp}.failed`); } catch { /* ignore */ }
          return sendJson(res, 500, { error: error.message });
        }
        let preset = null;
        let presetError = null;
        try {
          const saved = savePresetFromImage(out, {
            title: composePresetTitle(selected.title, body.variantLabel),
            kind: selected.type,
            panX: body.panX,
            panY: body.panY,
            zoom: body.zoom,
            flipX: body.flipX === true,
            baseState: loadState() || undefined,
          });
          preset = { id: saved.preset.id, title: saved.preset.title, created: saved.created };
        } catch (error) {
          presetError = error.message;
        }
        return sendJson(res, 200, { ok: true, preset, presetError });
      }
      if (req.method === 'POST' && url.pathname === '/api/apply') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const selected = byId.get(body.id);
        if (!selected) return sendJson(res, 404, { error: '未找到壁纸' });
        let source;
        let at;
        let sourceKind = 'video';
        if (selected.isVideo) {
          if (!selected.file || !existsSync(selected.file)) return sendJson(res, 409, { error: '视频文件不存在' });
          at = Number(body.at);
          if (!Number.isFinite(at)) return sendJson(res, 400, { error: '缺少截帧时间' });
          const duration = getDuration(selected);
          at = Math.max(0, Math.min(at, duration ? Math.max(0, duration - 0.05) : at));
          source = selected.file;
        } else {
          const capture = liveCapturePath(selected.id);
          if (body.allowPreview === true) {
            // An explicit "use preview" choice wins over an older live capture.
            if (!selected.preview || !existsSync(selected.preview)) return sendJson(res, 409, { error: '这个项目没有可用的预览图' });
            source = selected.preview;
            sourceKind = 'preview';
          } else if (['scene', 'web'].includes(selected.type) && existsSync(capture)) {
            source = capture;
            sourceKind = 'capture';
          } else {
            return sendJson(res, 409, {
              error: selected.type === 'scene' || selected.type === 'web'
                ? '请先“实时运行”并截取当前画面；或明确选择“使用预览图”。'
                : '这个项目只能使用预览图；请先点击“使用预览图”。',
            });
          }
        }
        const presetKind = selected.isVideo ? 'video' : (sourceKind === 'capture' ? selected.type : 'preview');
        const result = await applyWallpaper(source, {
          at, panX: body.panX, panY: body.panY, zoom: body.zoom, flipX: body.flipX === true,
          presetTitle: selected.title, presetKind, presetVariant: sourceKind === 'capture' ? body.variantLabel : '',
        });
        const kindNote = selected.isVideo ? `（第 ${Number(at).toFixed(1)} 秒）` : sourceKind === 'capture' ? '（实时截取画面）' : '（项目预览图）';
        const presetNote = result.preset
          ? '，并已自动保存为预设（可在“播放器”里加入列表）'
          : result.presetError ? `，但预设保存失败：${result.presetError}` : '';
        return sendJson(res, 200, {
          ok: true,
          title: selected.title,
          frameAt: result.frame.at,
          mode: result.palette.mode,
          injected: result.injected,
          sourceKind,
          preset: result.preset ? { id: result.preset.id, title: result.preset.title, created: result.presetCreated } : null,
          presetError: result.presetError || null,
          note: result.injected
            ? `壁纸已应用${kindNote}，玻璃配色已更新${presetNote}；原生强调色在下次启动 Codex 后生效。`
            : `壁纸和配色已保存${kindNote}${presetNote}；请通过桌面 Codex 图标启动带壁纸的 Codex。`,
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/quit') {
        sendJson(res, 200, { ok: true });
        setTimeout(() => { shutdown(); process.exit(0); }, 150);
        return;
      }
      return sendJson(res, 404, { error: '未找到接口' });
    } catch (error) {
      try { sendJson(res, 500, { error: error.message }); } catch { /* connection already gone */ }
    }
  };

  server = http.createServer((req, res) => { handler(req, res); });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(args.port, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/?token=${token}`;

  const idleTimer = setInterval(() => {
    if (Date.now() - lastActivity > args.timeout * 1000) {
      shutdown();
      process.exit(0);
    }
  }, 30000);
  idleTimer.unref?.();

  console.log(`找到 ${items.length} 张已下载的 Wallpaper Engine 壁纸。`);
  console.log(`选择器地址：${url}`);
  console.log('视频可直接选帧；场景/网页可点“实时运行”。场景按原生分辨率截取并隐藏日期/文字层。');
  if (args.open) {
    if (findBrowser()) {
      try {
        managed = await launchPickerWindow(url, { headless: args.headless });
        if (managed) {
          console.log('已打开独立选择器窗口（实时运行和截取都在这个窗口里进行）。');
          if (process.env.CODEX_LITE_DEBUG) console.log(`CDP ${managed.debugPort} ${managed.wsUrl}`);
          windowWatch = setInterval(async () => {
            if (!managed || closed) return;
            if (!(await pickerTargetAlive(managed.debugPort, url))) {
              shutdown();
              process.exit(0);
            }
          }, 5000);
          windowWatch.unref?.();
        }
      } catch (error) {
        console.warn(`独立窗口启动失败：${error.message}`);
      }
    }
    if (!managed) {
      console.warn('未启动独立 Edge/Chrome 窗口；场景仍可在默认浏览器中原分辨率截取，网页实时截取不可用。');
      spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Start-Process '${url}'`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    }
  }
}
