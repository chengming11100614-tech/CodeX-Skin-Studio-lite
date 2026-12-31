import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { codexConfigPath } from './paths.mjs';
import { chromeTheme } from './palette.mjs';

function literal(value) {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`;
  if (value && typeof value === 'object') {
    return `{ ${Object.entries(value).map(([k, v]) => `${k} = ${literal(v)}`).join(', ')} }`;
  }
  return JSON.stringify(value);
}

/** Split a TOML document into a section header and its body lines. */
function sectionBounds(lines, name) {
  const start = lines.findIndex((line) => line.trim() === `[${name}]`);
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^\s*\[/.test(lines[i])) { end = i; break; }
  }
  return { start, end };
}

/** Set string/number/table keys inside [desktop] without disturbing the rest of config.toml. */
export function writeDesktopSettings(entries, { configPath = codexConfigPath() } = {}) {
  if (!existsSync(configPath)) throw new Error(`找不到 Codex 配置：${configPath}。请先启动一次 Codex 桌面版。`);
  const original = readFileSync(configPath, 'utf8');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  let lines = original.split(/\r?\n/);
  let bounds = sectionBounds(lines, 'desktop');
  if (!bounds) {
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    lines.push('', '[desktop]');
    bounds = sectionBounds(lines, 'desktop');
  }
  for (const [key, value] of Object.entries(entries)) {
    const rendered = `${key} = ${literal(value)}`;
    const pattern = new RegExp(`^\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*=`);
    const existing = lines.findIndex((line, i) => i > bounds.start && i < bounds.end && pattern.test(line));
    if (existing >= 0) lines[existing] = rendered;
    else {
      let insertAt = bounds.end;
      while (insertAt > bounds.start + 1 && lines[insertAt - 1].trim() === '') insertAt--;
      lines.splice(insertAt, 0, rendered);
      bounds = sectionBounds(lines, 'desktop');
    }
  }
  const backup = `${configPath}.codex-lite-backup`;
  if (!existsSync(backup)) copyFileSync(configPath, backup);
  writeFileSync(configPath, lines.join(eol));
  return configPath;
}

/** Apply the palette as Codex's own chrome theme (works with the plain official launcher too). */
export function applyNativeTheme(palette) {
  const dark = chromeTheme(palette, 'dark');
  const light = chromeTheme(palette, 'light');
  const entries = {
    appearanceTheme: palette.mode,
    appearanceLightChromeTheme: light,
    appearanceDarkChromeTheme: dark,
  };
  return { configPath: writeDesktopSettings(entries), entries };
}
