/**
 * Live preview for Scene / Web Wallpaper Engine projects.
 *
 * The picker runs its own short-lived Chromium window. Scene projects are
 * rendered with the bundled WebWallGL runtime; web projects run in an
 * iframe on a separate local origin. A still frame is captured through CDP
 * only when the user explicitly asks for it.
 */
import http from 'node:http';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  createReadStream, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { DATA_DIR } from './paths.mjs';
import { CdpPage } from './cdp.mjs';
import { widgetLayerIdsForItem } from './scene-meta.mjs';

const ROOT = resolve(join(import.meta.dirname, '..'));
const ENGINE_PATH = join(ROOT, 'vendor', 'webwallgl', 'webwallgl.global.min.js');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.bmp': 'image/bmp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.pkg': 'application/octet-stream',
  '.tex': 'application/octet-stream',
  '.mdl': 'application/octet-stream',
  '.vert': 'text/plain; charset=utf-8',
  '.frag': 'text/plain; charset=utf-8',
  '.glsl': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const WE_SHIM = `<script>
(function () {
  function reportError(message) {
    try { parent.postMessage({ source: 'codex-skin-lite-live', type: 'error', message: String(message || '未知错误') }, '*'); } catch (e) {}
  }
  window.addEventListener('error', function (event) {
    // Resource failures have no message/error; only surface real script errors.
    if (!event || (!event.error && !event.message)) return;
    reportError('网页脚本错误：' + (event.message || (event.error && event.error.message) || '未知错误'));
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event && event.reason;
    reportError('网页脚本错误：' + (reason && reason.message ? reason.message : reason));
  });
  var listener = window.wallpaperPropertyListener || {};
  function noop() {}
  ['applyUserProperties', 'applyGeneralProperties', 'setPaused', 'setVolume', 'setPlaybackState'].forEach(function (name) {
    if (typeof listener[name] !== 'function') listener[name] = noop;
  });
  window.wallpaperPropertyListener = listener;
  ['wallpaperRegisterAudioListener', 'wallpaperRegisterMediaListener', 'wallpaperRegisterMediaPropertiesListener',
   'wallpaperRegisterMediaThumbnailListener', 'wallpaperRegisterMediaStatusListener'].forEach(function (name) {
    if (typeof window[name] !== 'function') window[name] = noop;
  });
  function feedDefaults() {
    try {
      fetch('project.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (project) {
        if (!project) return;
        var props = (project.general && project.general.properties) || {};
        var values = {};
        Object.keys(props).forEach(function (key) {
          var prop = props[key];
          if (prop && Object.prototype.hasOwnProperty.call(prop, 'value')) values[key] = { value: prop.value };
        });
        try { window.wallpaperPropertyListener.applyGeneralProperties(project.general || {}); } catch (e) {}
        try { window.wallpaperPropertyListener.applyUserProperties(values); } catch (e) {}
      }).catch(function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', feedDefaults, { once: true });
  else feedDefaults();
})();
</script>`;

function injectShim(html) {
  if (!/<head[^>]*>/i.test(html)) return WE_SHIM + html;
  return html.replace(/<head[^>]*>/i, (head) => head + WE_SHIM);
}

/**
 * Layer names that belong to a player, media visualizer, clock or other UI
 * widget rather than to the wallpaper artwork. WebWallGL runs with SceneScript
 * disabled by default, so script-gated widgets render in their saved layout;
 * hiding matching layers keeps captures clean. This name heuristic is
 * supplemented by known media asset layer ids from `scene-meta.mjs` and can be
 * disabled from the picker (`widgets=0`).
 */
export function isSceneWidgetName(name) {
  if (!name) return false;
  let s = String(name);
  s = s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');
  s = s.replace(/[_\-./\\:|,;()[\]{}<>+*=?!'"`~@#$%^&]+/g, ' ');
  s = s.replace(/\s+/g, ' ').trim().toLowerCase();
  if (!s) return false;
  // Chinese layer names are common for clock/date/player components.
  const raw = String(name);
  if (/(?:播放器|音乐播放器|音频播放器|媒体播放器|音乐组件|音频条|音频频谱|频谱|均衡器|可视化|唱片|专辑封面|专辑边框|专辑阴影|音量|进度条|播放按钮|暂停按钮|播放控制|随机播放|循环播放|时钟|日期组件|星期组件|时间组件|日历|倒计时|计时器|天气组件|天气预报|帧率|控制器|按钮|开关|滑块|面板|组件|浮层|覆盖层)/.test(raw)) return true;
  if (/^player/.test(s)) return true;
  if (/\b(?:music|media|audio|video)\s*player\b/.test(s)) return true;
  if (/(?:^|\s)(?:music|media|audio|video)\s*(?:controls?|widget|ui|panel|info|display|bars?|visuali[sz]er|spectrum|equalizer)/.test(s)) return true;
  if (/(?:^|\s)(?:volume|speaker|mute|playlist|shuffle|repeat|skip|rewind|fastforward|progressbar|progress\s*bar|seekbar|seek\s*bar|thumbnail|albumart|album\s*art|album\s*border|album\s*shadow|artwork|cover\s*art|vinyl|visuali[sz]er|equalizer|spectrum|waveform|audio\s*bars?|audiobars?|sound\s*bars?|soundbars?|trackname|track\s*name|track\s*title|song\s*title|artist\s*title)(?:\s|$)/.test(s)) return true;
  if (/^(?:album|albuim)\b/.test(s)) return true;
  if (/^(?:play|pause|playpause|play\s*pause|skip|skip\s*next|skip\s*back|next|prev|previous|volume|mute|shuffle|repeat|loop|fast\s*forward|rewind)(?:\s*(?:button|btn|icon|control))?$/.test(s)) return true;
  if (/\b(?:play|pause|skip|next|prev|previous|volume|mute|shuffle|repeat|loop)\b.*\b(?:button|btn|icon|control)\b/.test(s)) return true;
  if (/\btrack\s*\d+\s*(?:button|btn)\b/.test(s)) return true;
  if (/^(?:tracks?|track\s*list|track\s*buttons?)$/.test(s)) return true;
  if (/\b(?:widget|hud|overlay|tooltip|popup|menu|button|btn|slider|toggle|checkbox|controller|panel|toolbar|dialog)\b/.test(s)) return true;
  if (/\b(?:clock|calendar|weekday|countdown|stopwatch|timer|weather|forecast|temperature|fps|framerate|frame\s*rate)\b/.test(s)) return true;
  return false;
}

const SCENE_WIDGET_HELPER = `var isSceneWidgetName = ${isSceneWidgetName.toString()};`;

const SCENE_PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body { margin:0; width:100%; height:100%; overflow:hidden; background:#000; }
  #host { position:fixed; inset:0; }
  canvas { display:block; width:100% !important; height:100% !important; }
</style>
</head>
<body>
<div id="host"></div>
<script src="./engine.js"></script>
<script>
(function () {
  ${SCENE_WIDGET_HELPER}
  var post = function (type, extra, transfer) {
    try { parent.postMessage(Object.assign({ source: 'codex-skin-lite-live', type: type }, extra || {}), '*', transfer || []); } catch (e) {}
  };
  var sleep = function (ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); };
  var nextFrame = function () { return new Promise(function (resolve) { requestAnimationFrame(function () { setTimeout(resolve, 0); }); }); };
  // WebWallGL keeps a public runtime link (Symbol.for("webwallgl.runtime-link"))
  // that leads from the SceneInstance to its editor controls. The plain
  // createScene handle does not expose capture()/getLayers(), while the editor
  // controls do. This lets us capture a true native-resolution still without
  // resizing the live picker viewport.
  function editorOf(instance) {
    try {
      var links = globalThis[Symbol.for('webwallgl.runtime-link')];
      var rt = links && links.get(instance);
      return (rt && rt.sceneCtl && rt.sceneCtl.editor) || null;
    } catch (e) { return null; }
  }
  try {
    if (!window.WebWallGL) throw new Error('WebWallGL 未加载');
    var runSceneScripts = false;
    var hideWidgetLayers = true;
    try {
      var liveParams = new URLSearchParams(location.search);
      runSceneScripts = liveParams.get('scripts') === '1';
      hideWidgetLayers = liveParams.get('widgets') !== '0';
    } catch (e) {}
    var host = document.getElementById('host');
    var inst = null;
    var editor = null;
    var properties = {};
    var ready = false;
    var textLayerCount = 0;
    var widgetLayerCount = 0;
    var knownWidgetLayerIds = /*__SCENE_WIDGET_IDS__*/[];
    var knownWidgetIds = {};
    try {
      knownWidgetLayerIds.forEach(function (id) { knownWidgetIds[String(id)] = true; });
    } catch (e) {}
    var captureWidth = 0;
    var captureHeight = 0;
    function captureSize() {
      var info = (inst && inst.info) || {};
      var w = Number(info.width) || 0;
      var h = Number(info.height) || 0;
      if (!(w > 0)) w = Number(inst && inst.canvas && inst.canvas.width) || 3840;
      if (!(h > 0)) h = Number(inst && inst.canvas && inst.canvas.height) || 2160;
      // WebWallGL's single-frame capture accepts up to 8192 px.
      var scale = Math.min(1, 8192 / Math.max(w, h));
      return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
    }
    function hideSceneOverlays() {
      if (!editor || !editor.getLayers || !editor.setLayerProps) return Promise.resolve();
      var layers = [];
      try { layers = editor.getLayers(); } catch (e) { layers = []; }
      var texts = [];
      var widgets = [];
      layers.forEach(function (layer) {
        if (!layer) return;
        if (layer.kind === 'text') { texts.push(layer); return; }
        if (hideWidgetLayers && layer.kind !== 'sound' && layer.kind !== 'particle'
            && (knownWidgetIds[String(layer.id)] || isSceneWidgetName(layer.name))) {
          widgets.push(layer);
        }
      });
      // Batch the edits: sequential awaits make heavy scenes (80+ text and
      // widget layers at 4K) take several seconds to settle.
      var jobs = texts.concat(widgets).map(function (layer) {
        return editor.setLayerProps(layer.id, { visible: false }).catch(function () {});
      });
      return Promise.all(jobs).then(function () {
        textLayerCount = texts.length;
        widgetLayerCount = widgets.length;
        return nextFrame();
      });
    }
    function applyOptions() {
      // createScene + load does not preserve options.properties; apply them
      // after the first frame so user-property component switches really work.
      try { inst.setProperties(properties); } catch (e) {}
      return sleep(160).then(function () {
        editor = editorOf(inst);
        return hideSceneOverlays();
      });
    }
    function doCapture(requestId) {
      if (!ready || !inst) { post('capture-error', { requestId: requestId, message: '场景还没有准备好' }); return; }
      if (!editor) editor = editorOf(inst);
      if (!editor || !editor.capture) {
        post('capture-error', { requestId: requestId, message: 'WebWallGL 没有提供原分辨率单帧输出接口' });
        return;
      }
      var size = captureSize();
      var wasPaused = false;
      try {
        wasPaused = inst.paused === true;
        if (!wasPaused) inst.pause();
      } catch (e) {}
      Promise.resolve().then(function () {
        return hideSceneOverlays();
      }).then(function () {
        return editor.capture({ width: size.width, height: size.height, type: 'image/jpeg', quality: 0.95 });
      }).then(function (blob) {
        return blob.arrayBuffer().then(function (buffer) {
          if (!wasPaused) { try { inst.resume(); } catch (e) {} }
          post('capture-result', {
            requestId: requestId, width: size.width, height: size.height,
            mime: blob.type, size: blob.size, buffer: buffer
          }, [buffer]);
        });
      }).catch(function (err) {
        if (!wasPaused) { try { inst.resume(); } catch (e) {} }
        post('capture-error', { requestId: requestId, message: String(err && err.message ? err.message : err) });
      });
    }
    Promise.resolve().then(function () {
      return fetch('./files/project.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    }).then(function (project) {
      var props = (project.general && project.general.properties) || {};
      Object.keys(props).forEach(function (key) {
        var prop = props[key] || {};
        // Wallpaper Engine "组件" switches default to off: bool props only.
        if (prop.type === 'bool') properties[key] = false;
      });
      inst = WebWallGL.createScene(host, {
        fit: 'cover',
        fps: 30,
        volume: 0,
        renderDpr: 1,
        scripts: runSceneScripts,
        audio: null,
        media: null,
        autoQuality: false,
        quality: { particles: 'off' },
        features: { particles: false, text: false, components: false },
        properties: properties
      });
      inst.on('error', function (err) { post('error', { message: String(err && err.message ? err.message : err) }); });
      inst.on('ready', function (info) { post('ready', { info: info }); });
      post('loading');
      return inst.load(WebWallGL.httpSource(new URL('./files/', location.href).href)).then(function () {
        try { inst.pause(); } catch (e) {}
        return applyOptions();
      }).then(function () {
        try { inst.resume(); } catch (e) {}
        // Let user-property bindings settle, then apply the overlay cleanup
        // again so preview and capture start from the same clean state.
        return sleep(80).then(function () { return hideSceneOverlays(); });
      }).then(function () {
        ready = true;
        var size = captureSize();
        captureWidth = size.width;
        captureHeight = size.height;
        post('running', {
          info: inst.info || {},
          captureWidth: captureWidth,
          captureHeight: captureHeight,
          textLayers: textLayerCount,
          widgetLayers: widgetLayerCount,
          editor: !!editor
        });
      }).catch(function (err) {
        post('error', { message: String(err && err.message ? err.message : err) });
      });
    }).catch(function (err) {
      post('error', { message: String(err && err.message ? err.message : err) });
    });

    window.addEventListener('message', function (event) {
      if (event.source !== parent) return;
      var data = event.data || {};
      if (data.source !== 'codex-skin-lite-picker' || !inst) return;
      try {
        if (data.type === 'pause') { inst.pause(); post('paused', { paused: true }); }
        else if (data.type === 'resume') { inst.resume(); post('paused', { paused: false }); }
        else if (data.type === 'state') { post('state', { paused: inst.paused === true }); }
        else if (data.type === 'capture') { doCapture(data.requestId); }
        else if (data.type === 'set-properties' && data.properties && typeof data.properties === 'object') {
          var requestId = data.requestId || 0;
          var wasPaused = inst.paused === true;
          // Apply while running briefly even if the user paused the scene;
          // property switches (time of day etc.) still need a frame to draw.
          if (wasPaused) { try { inst.resume(); } catch (e) {} }
          try {
            Object.keys(data.properties).forEach(function (key) { properties[key] = data.properties[key]; });
            inst.setProperties(properties);
            sleep(wasPaused ? 180 : 140).then(function () {
              if (wasPaused) { try { inst.pause(); } catch (e) {} }
              post('properties', { requestId: requestId, paused: inst.paused === true });
            }).catch(function (err) {
              if (wasPaused) { try { inst.pause(); } catch (e) {} }
              post('properties-error', { requestId: requestId, message: String(err && err.message ? err.message : err) });
            });
          } catch (err) {
            if (wasPaused) { try { inst.pause(); } catch (e) {} }
            post('properties-error', { requestId: requestId, message: String(err && err.message ? err.message : err) });
          }
        }
      } catch (err) {
        post('error', { message: String(err && err.message ? err.message : err) });
      }
    });
    window.addEventListener('pagehide', function () { try { if (inst) inst.release(); } catch (e) {} });
  } catch (err) {
    post('error', { message: String(err && err.message ? err.message : err) });
  }
})();
</script>
</body>
</html>`;

function renderScenePage(widgetIds) {
  const ids = (Array.isArray(widgetIds) ? widgetIds : [])
    .map((id) => Number(id))
    .filter((id) => Number.isFinite(id));
  return SCENE_PAGE.replace('/*__SCENE_WIDGET_IDS__*/[]', JSON.stringify(ids));
}

function decodePart(value) {
  try { return decodeURIComponent(value); } catch { return null; }
}

/** Resolve a request path inside a project directory, refusing traversal/symlinks. */
function safeProjectFile(baseDir, rel) {
  let target;
  try {
    const root = realpathSync(baseDir);
    target = resolve(root, rel);
    if (target !== root && !target.startsWith(root + sep)) return null;
    const real = realpathSync(target);
    if (real !== root && !real.startsWith(root + sep)) return null;
    if (!statSync(real).isFile()) return null;
    return real;
  } catch {
    return null;
  }
}

function serveBytes(res, bytes, type) {
  res.writeHead(200, {
    'content-type': type, 'content-length': bytes.length, 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  });
  res.end(bytes);
}

/** Serve one project file, including Range support for scene.pkg streaming. */
function serveProjectFile(req, res, baseDir, rel, { shim = false, defaultEntry = null } = {}) {
  let clean = (rel || '').replace(/^[\\/]+/, '');
  if (!clean || clean.endsWith('/')) clean += defaultEntry || '';
  if (!clean) { res.writeHead(404); res.end('not found'); return; }
  const file = safeProjectFile(baseDir, decodePart(clean) || '');
  if (!file) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('file not found'); return; }
  const ext = extname(file).toLowerCase();
  let type = MIME[ext] || 'application/octet-stream';
  if (shim && (ext === '.html' || ext === '.htm')) {
    try { return serveBytes(res, Buffer.from(injectShim(readFileSync(file, 'utf8'))), type); }
    catch { res.writeHead(500); res.end('read error'); return; }
  }
  const size = statSync(file).size;
  const headers = {
    'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  };
  const range = req.headers.range;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
    if (!match || (!match[1] && !match[2])) {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      res.end();
      return;
    }
    let start;
    let end;
    if (!match[1]) {
      const suffix = Number(match[2]);
      start = Math.max(0, size - suffix);
      end = size - 1;
    } else {
      start = Number(match[1]);
      end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= size) {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      res.end();
      return;
    }
    res.writeHead(206, { ...headers, 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
    createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, 'content-length': size });
  createReadStream(file).pipe(res);
}

/**
 * Start the separate-origin live preview server.
 * `items` is the scanned library; only Scene/Web projects are exposed.
 */
export async function startLiveServer(items) {
  const token = randomBytes(12).toString('hex');
  const byId = new Map(items.map((item) => [item.id, item]));
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const prefix = `/live/${token}/`;
      if (!url.pathname.startsWith(prefix)) { res.writeHead(404); res.end('not found'); return; }
      const rest = url.pathname.slice(prefix.length);
      const segments = rest.split('/');
      const kind = segments[0];
      const id = segments[1];
      const item = byId.get(id);
      if (!item || !['scene', 'web'].includes(item.type)) { res.writeHead(404); res.end('not found'); return; }
      if (kind === 'scene') {
        const tail = segments.slice(2).join('/');
        if (!tail) {
          res.writeHead(200, {
            'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
            'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
          });
          res.end(renderScenePage(widgetLayerIdsForItem(item)));
          return;
        }
        if (tail === 'engine.js') {
          if (!existsSync(ENGINE_PATH)) { res.writeHead(404); res.end('engine missing'); return; }
          res.writeHead(200, {
            'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store',
            'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
          });
          createReadStream(ENGINE_PATH).pipe(res);
          return;
        }
        if (tail.startsWith('files/')) {
          serveProjectFile(req, res, item.dir, tail.slice('files/'.length));
          return;
        }
        res.writeHead(404); res.end('not found');
        return;
      }
      // Web wallpaper: serve every project file on this separate origin.
      const tail = segments.slice(2).join('/');
      let rel = decodePart(tail) || '';
      if (!rel) {
        const entry = relative(item.dir, item.file).replace(/\\/g, '/');
        rel = entry && !entry.startsWith('..') ? entry : 'index.html';
      }
      serveProjectFile(req, res, item.dir, rel, { shim: true, defaultEntry: 'index.html' });
    } catch {
      try { res.writeHead(500); res.end('live preview error'); } catch { /* gone */ }
    }
  });
  await new Promise((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolveListen);
  });
  const port = server.address().port;
  return { server, port, token, base: `http://127.0.0.1:${port}/live/${token}` };
}

/** Locate a Chromium-family browser. */
export function findBrowser() {
  const candidates = [
    process.env.CODEX_LITE_BROWSER,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) || null;
}

async function freePort() {
  return new Promise((resolvePort, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(() => resolvePort(port));
    });
  });
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

/**
 * Launch a dedicated Chromium app window for the picker with local CDP enabled.
 * The window uses a throwaway profile; the Node server can screenshot its page.
 */
export async function launchPickerWindow(pickerUrl, { headless = false } = {}) {
  const browser = findBrowser();
  if (!browser) return null;
  const debugPort = await freePort();
  const profileDir = join(DATA_DIR, 'picker-browser');
  try { rmSync(profileDir, { recursive: true, force: true }); } catch { /* locked by a previous run */ }
  mkdirSync(profileDir, { recursive: true });
  const common = [
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${profileDir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-sync', '--no-service-autorun',
    '--disable-features=msEdgeSync,msEdgeSignin,msEdgeFirstRunExperience',
    '--mute-audio', '--window-size=1500,980',
  ];
  const args = headless
    ? ['--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', ...common, pickerUrl]
    : [`--app=${pickerUrl}`, ...common];
  const child = spawn(browser, args, { stdio: 'ignore', windowsHide: false });
  const originPrefix = new URL(pickerUrl).origin + '/';
  let target = null;
  for (let attempt = 0; attempt < 40 && !target; attempt++) {
    await sleep(300);
    if (child.exitCode !== null) break;
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`, { signal: AbortSignal.timeout(1200) });
      if (!response.ok) continue;
      const list = await response.json();
      target = list.find((t) => t.type === 'page' && typeof t.url === 'string' && t.url.startsWith(originPrefix));
    } catch { /* browser still starting */ }
  }
  if (!target) {
    killPickerWindow({ child, profileDir });
    throw new Error('无法启动选择器窗口（Chromium 没有响应）');
  }
  return { browser, child, debugPort, wsUrl: target.webSocketDebuggerUrl, profileDir };
}

/** Close the browser launched for the picker. */
export function killPickerWindow(managed) {
  if (!managed) return;
  try {
    if (process.platform === 'win32' && managed.child?.pid) {
      spawnSync('taskkill', ['/PID', String(managed.child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } else if (managed.child && managed.child.exitCode === null) {
      managed.child.kill('SIGKILL');
    }
  } catch { /* already gone */ }
  try {
    setTimeout(() => { try { rmSync(managed.profileDir, { recursive: true, force: true }); } catch { /* locked */ } }, 1000).unref?.();
  } catch { /* ignore */ }
}

/** Is the picker page still open in the managed window? */
export async function pickerTargetAlive(debugPort, pickerUrl) {
  try {
    const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`, { signal: AbortSignal.timeout(1200) });
    if (!response.ok) return false;
    const list = await response.json();
    const originPrefix = new URL(pickerUrl).origin + '/';
    return list.some((t) => t.type === 'page' && typeof t.url === 'string' && t.url.startsWith(originPrefix));
  } catch {
    return false;
  }
}

/**
 * Capture the live web-preview iframe out of the picker window as JPEG using
 * CDP. Scene captures do not use this path: they are rendered and encoded by
 * WebWallGL itself at the scene's native resolution.
 */
export async function capturePickerRegion(wsUrl, rect, outFile, scale = 2) {
  const client = new CdpPage(wsUrl);
  await client.open();
  try {
    const x = Math.max(0, Math.floor(Number(rect?.x) || 0));
    const y = Math.max(0, Math.floor(Number(rect?.y) || 0));
    const width = Math.floor(Number(rect?.width) || 0);
    const height = Math.floor(Number(rect?.height) || 0);
    if (!(width > 0) || !(height > 0)) throw new Error('截取区域为空');
    // A web project has no single native resolution. Render the same laid-out
    // frame at 2x so it stays sharp on HiDPI displays and after resizing.
    const shotScale = Math.max(1, Math.min(4, Number(scale) || 2));
    const screenshot = await client.send('Page.captureScreenshot', {
      format: 'jpeg', quality: 94,
      clip: { x, y, width, height, scale: shotScale },
      captureBeyondViewport: false,
    }, 15000);
    const bytes = Buffer.from(screenshot.data, 'base64');
    if (!bytes.length) throw new Error('没有截到画面');
    writeFileSync(outFile, bytes);
    return bytes.length;
  } finally {
    client.close();
  }
}
