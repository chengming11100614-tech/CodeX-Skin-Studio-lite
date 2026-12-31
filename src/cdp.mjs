/** Minimal Chrome DevTools Protocol helper (no dependencies; Node 22 global WebSocket). */

export async function listPages(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2500) });
  if (!res.ok) throw new Error(`CDP HTTP ${res.status}`);
  const list = await res.json();
  return list.filter((t) => t.type === 'page' && typeof t.url === 'string' && t.url.startsWith('app://-'));
}

export class CdpPage {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.id = 0;
    this.pending = new Map();
  }

  async open() {
    this.ws = new WebSocket(this.wsUrl);
    this.ws.addEventListener('message', (ev) => {
      const message = JSON.parse(ev.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message || JSON.stringify(message.error)));
        else resolve(message.result);
      }
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP WebSocket 连接超时')), 5000);
      this.ws.addEventListener('open', () => { clearTimeout(timer); resolve(); });
      this.ws.addEventListener('error', () => { clearTimeout(timer); reject(new Error('CDP WebSocket 连接失败')); });
    });
    return this;
  }

  send(method, params = {}, timeoutMs = 8000) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(`CDP ${method} 超时`)); }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => { clearTimeout(timer); resolve(value); },
        reject: (error) => { clearTimeout(timer); reject(error); },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(`页面脚本错误：${result.exceptionDetails.text || 'unknown'}`);
    return result.result?.value;
  }

  close() {
    try { this.ws?.close(); } catch { /* ignore */ }
  }
}

export async function portOpen(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1200) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Find the Codex main window (the page that owns the app shell / sidebar) and
 * install or replace the lite stylesheet. Returns the target title once applied.
 */
export async function applyCss(port, css) {
  const pages = await listPages(port);
  for (const page of pages) {
    const client = new CdpPage(page.webSocketDebuggerUrl);
    try {
      await client.open();
      const isMain = await client.evaluate('Boolean(document.querySelector("aside.app-shell-left-panel") || document.querySelector("aside"))');
      if (!isMain) { client.close(); continue; }
      const expression = `(() => {
        const css = ${JSON.stringify(css)};
        let style = document.getElementById('codex-skin-lite-style');
        if (!style) {
          style = document.createElement('style');
          style.id = 'codex-skin-lite-style';
          document.documentElement.appendChild(style);
        }
        style.textContent = css;
        return { title: document.title, length: style.textContent.length };
      })()`;
      const result = await client.evaluate(expression);
      client.close();
      return { applied: true, target: page.id, title: result.title };
    } catch (error) {
      client.close();
      // A detached or busy window should not prevent trying the next target.
      if (String(error.message).includes('app-shell')) throw error;
    }
  }
  return { applied: false };
}

export async function hasStyle(port) {
  const pages = await listPages(port);
  for (const page of pages) {
    const client = new CdpPage(page.webSocketDebuggerUrl);
    try {
      await client.open();
      const present = await client.evaluate('Boolean(document.getElementById("codex-skin-lite-style"))');
      client.close();
      if (present) return true;
    } catch { client.close(); }
  }
  return false;
}
