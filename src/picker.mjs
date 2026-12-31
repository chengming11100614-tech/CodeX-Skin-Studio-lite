import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyWallpaper } from './apply.mjs';
import { findFfmpeg } from './paths.mjs';
import { DATA_DIR } from './paths.mjs';
import { durationOf, scanLibrary } from './we-library.mjs';

const HTML = readFileSync(fileURLToPath(new URL('./picker.html', import.meta.url)), 'utf8');
const MIME = { '.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };

function parseArgs(argv) {
  const args = { port: 0, open: true, timeout: 1800 };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--port') args.port = Number(argv[++i]);
    else if (argv[i] === '--no-open') args.open = false;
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
  res.writeHead(200, { 'content-type': type, 'cache-control': 'max-age=300', 'x-content-type-options': 'nosniff' });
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

function frameCachePath(itemId, t) {
  const safeId = itemId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  return join(DATA_DIR, 'frames', `${safeId}-${Math.round(t * 20)}.jpg`);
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
  const cacheDir = join(DATA_DIR, 'frames');
  if (!existsSync(cacheDir)) mkdirSync(cacheDir, { recursive: true });
  const durations = new Map();
  let lastActivity = Date.now();
  let server;

  const getDuration = (item) => {
    if (!item.isVideo) return 0;
    if (!durations.has(item.id)) durations.set(item.id, durationOf(item.file));
    return durations.get(item.id);
  };

  const checkToken = (url) => url.searchParams.get('token') === token;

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
        const items = [...byId.values()].map(({ id, title, type, author, source, isVideo, hasPreview }) => ({ id, title, type, author, source, isVideo, hasPreview }));
        return sendJson(res, 200, { items });
      }
      const item = byId.get(url.searchParams.get('id'));
      if (req.method === 'GET' && url.pathname === '/api/info') {
        if (!item) return sendJson(res, 404, { error: '未找到壁纸' });
        return sendJson(res, 200, { id: item.id, title: item.title, type: item.type, isVideo: item.isVideo, hasPreview: item.hasPreview, duration: getDuration(item) });
      }
      if (req.method === 'GET' && url.pathname === '/api/preview') {
        if (!item) return sendJson(res, 404, { error: '未找到壁纸' });
        return serveFile(res, item.preview, MIME[extname(item.preview || '').toLowerCase()] || 'application/octet-stream');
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
      if (req.method === 'POST' && url.pathname === '/api/apply') {
        const body = JSON.parse((await readBody(req)) || '{}');
        const selected = byId.get(body.id);
        if (!selected) return sendJson(res, 404, { error: '未找到壁纸' });
        if (!selected.isVideo && body.allowPreview !== true) {
          return sendJson(res, 409, { error: 'lite 默认不应用场景/网页壁纸（不加载场景组件，也不渲染场景）。请选择视频类壁纸，或在选择器里显式勾选“显示场景/网页（仅预览图）”。' });
        }
        let source;
        let at;
        if (selected.isVideo) {
          if (!selected.file || !existsSync(selected.file)) return sendJson(res, 409, { error: '视频文件不存在' });
          at = Number(body.at);
          if (!Number.isFinite(at)) return sendJson(res, 400, { error: '缺少截帧时间' });
          const duration = getDuration(selected);
          at = Math.max(0, Math.min(at, duration ? Math.max(0, duration - 0.05) : at));
          source = selected.file;
        } else {
          if (!selected.preview || !existsSync(selected.preview)) return sendJson(res, 409, { error: '这个项目没有可用的预览图' });
          source = selected.preview;
        }
        const result = await applyWallpaper(source, { at });
        return sendJson(res, 200, {
          ok: true,
          title: selected.title,
          frameAt: result.frame.at,
          mode: result.palette.mode,
          injected: result.injected,
          note: result.injected
            ? '壁纸已应用，玻璃配色已更新；原生强调色在下次启动 Codex 后生效。'
            : '壁纸和配色已保存；请通过桌面 Codex 图标启动带壁纸的 Codex。',
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/quit') {
        sendJson(res, 200, { ok: true });
        setTimeout(() => { server.close(); process.exit(0); }, 120);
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
      server.close();
      process.exit(0);
    }
  }, 30000);
  idleTimer.unref?.();

  console.log(`找到 ${items.length} 张已下载的 Wallpaper Engine 壁纸。`);
  console.log(`选择器地址（在浏览器中打开）：${url}`);
  console.log('选择后点击“应用”，完成后可在页面底部关闭选择器。');
  if (args.open) {
    spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', `Start-Process '${url}'`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  }
}
