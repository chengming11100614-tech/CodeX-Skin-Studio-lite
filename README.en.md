# CodeX-Skin-Studio-lite

A static wallpaper and an automatically matching UI palette for the Codex desktop app on Windows. One image — or one frame cut from a Wallpaper Engine video — is enough.

This is an extremely small derivative of [Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio): no video playback, no scene renderer, no theme library, no manager window.

> Not affiliated with OpenAI, Wallpaper Engine, or Codex Skin Studio.

## Why lite

| | Codex Skin Studio | lite |
|---|---|---|
| Wallpaper | video / live scene / web / image / playlist | **one still image** (can be a video frame) |
| Scene runtime | WebWallGL | **none** |
| Manager | WPF window + tray + rotation | **CLI only** |
| Palette | saved per wallpaper | **derived automatically from the image** and written into Codex's native theme |
| Style | packaged runtime | **plain Node.js scripts, no npm dependencies** |
| Entry | manager / "launch with wallpaper" | **replaces the desktop Codex shortcut** (original backed up) |

## Features

- Extract a still frame from an MP4/WebM at a chosen second, or use any JPG/PNG.
- **DSH-style glass**: the sidebar and composer use `backdrop-filter: blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)` with a readability base, a soft sheen and a hairline edge. The tint is **coloured, derived from the wallpaper's dominant hue** (not black). The transcript stays sharp behind a tinted scrim.
- Derive accent/surface/ink plus `glassTint` / `scrimTint` from the image and write the native theme into `%USERPROFILE%\.codex\config.toml` under `[desktop]` (`appearanceTheme`, `appearanceLightChromeTheme`, `appearanceDarkChromeTheme`). The official Start Menu entry also gets this palette.
- Picking a new wallpaper automatically re-derives the glass tint, scrim tint and native theme. Use `--tint #rrggbb` to override the glass colour, or `--tint auto` to go back to automatic.
- The desktop `Codex` shortcut is rewritten to invoke the official `ChatGPT.exe` with a local debugging port and a hidden VBS launcher. The original shortcut is backed up as `Codex.lnk.codex-lite-backup`.
- `install` also adds a **Codex 换壁纸** desktop icon. It opens a local picker listing your **downloaded Wallpaper Engine wallpapers**. By default only **video projects** are shown (real frames, with a frame slider); scene/web projects are hidden unless you enable their preview images. **No Wallpaper Engine scene components are loaded or applied.** Wallpaper Engine itself does not need to run.
- A tiny background agent keeps the CSS injected while the skinned Codex is running and exits when the port closes.
- **Memory**: the resident footprint is one Node agent, about **45–50 MB** working set on Windows; there is no video player, scene renderer, manager window or tray app.

## Requirements

- Windows 10/11 x64
- Microsoft Store Codex app (`OpenAI.Codex`)
- Node.js 22.12+
- ffmpeg in `PATH` (or `FFMPEG` env var)

## Install

```powershell
git clone https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite.git D:\Apps\CodeX-Skin-Studio-lite
cd D:\Apps\CodeX-Skin-Studio-lite
```

No `npm install` is required.

## Quick start

```powershell
# 1) pick a wallpaper (image, or a frame at 5s from a video)
node bin/codex-skin-lite.mjs set "D:\path\to\wallpaper.mp4" --at 5

# 2) make the desktop Codex icon launch the skinned instance
node bin/codex-skin-lite.mjs install

# 3) double-click the desktop Codex icon
```

`set` writes the image into `data/`, derives the palette (including the coloured glass tint), updates `config.toml`, and refreshes the running window if the port is already open. The glass tint changes immediately; the native theme is read on the next Codex start.

### Changing the wallpaper

Use the **Codex 换壁纸** desktop icon (created by `install`), or run `node bin/codex-skin-lite.mjs pick`. A local page opens in your default browser and lists projects found under `steamapps\workshop\content\431960` and `wallpaper_engine\projects`. By default it shows only video projects, with a time slider and live frame previews. Scene/web projects are hidden; tick “显示场景/网页（仅预览图）” to show their project preview images. Those previews may already contain author-rendered components and may be low resolution — lite never runs the scene, never reads its component properties, and never applies its components. Video frames come from the raw video file, so engine overlays are absent. Nothing is played or rendered. If the list is empty, set `WALLPAPER_ENGINE_DIR` to your Wallpaper Engine install directory.

The picker server reads local project files only, binds to a random `127.0.0.1` port with a one-time token, and exits when you press its close button (or after 30 idle minutes). ffmpeg/ffprobe are used only while picking frames.

### Memory

The only resident piece is the Agent process (about 45–50 MB working set in testing; started with `--max-old-space-size=64`). It exits within 120 seconds after the Codex debugging port closes. The picker page lives in your browser and is not a resident process of lite. Codex's own memory is not part of this figure.

## Commands

```powershell
node bin/codex-skin-lite.mjs set <file> [--at 5] [--mode auto|light|dark]
                              [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto] [--port 9335]
node bin/codex-skin-lite.mjs tune [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto] [--mode light|dark]
node bin/codex-skin-lite.mjs launch [--port 9335] [--no-restart]
node bin/codex-skin-lite.mjs apply  [--port 9335]
node bin/codex-skin-lite.mjs pick   [--no-open] [--port 0]
node bin/codex-skin-lite.mjs status
node bin/codex-skin-lite.mjs install   [--port 9335]
node bin/codex-skin-lite.mjs uninstall [--purge]
```

- `--glass` (default `0.68`): opacity of the sidebar/composer glass. `0` = fully transparent, `1` = fully opaque.
- `--blur` (default `16`): frosted-glass radius in px; `0` disables the blur. The recipe keeps `saturate(1.8) brightness(1.04) contrast(1.01)`.
- `--scrim` (default `0.32`): strength of the tinted page scrim (a dark tint of the wallpaper hue in dark mode, a light tint in light mode).
- `--tint` (default `auto`): glass colour. `auto` follows the wallpaper's dominant hue; `#rrggbb` sets it manually.
- `--mode`: `auto` chooses dark/light from the image's average luminance.
- `--at`: frame time in seconds for videos (default 3).

`tune` updates the style immediately without extracting the frame again.

## How it works

1. ffmpeg extracts the frame and samples a 64×64 RGB thumbnail.
2. Average colour, luminance, and the most saturated colours produce the palette.
3. Three keys inside the `[desktop]` table of `config.toml` are updated; a backup (`config.toml.codex-lite-backup`) is made once.
4. The launcher starts the official `ChatGPT.exe` with `--remote-debugging-address=127.0.0.1 --remote-debugging-port=9335 --user-data-dir=<Codex profile>`.
5. The agent injects a small stylesheet: fixed wallpaper (`body::before`), a tinted scrim (`body::after`), transparency for Codex's backing/fade layers, and DSH-style glass on the sidebar and composer. The blur lives on `::before` pseudo-elements so the panels do not become containing blocks for fixed-position Codex popovers. The transcript itself stays sharp.
6. The CSS is re-applied if the page reloads; the agent exits when the port has been gone for 120 s.

### Why is a launcher still needed?

Codex has no plugin API. A stylesheet can only be added through Chromium's DevTools Protocol, and that port must be requested when the process starts. `install` therefore rewrites the desktop shortcut to a hidden VBS that runs the official executable with that flag. The store Start-menu entry remains a plain, native launch (it still receives the native palette from `config.toml`).

## Security

The debugging port binds to `127.0.0.1:9335` only, but CDP has **no authentication**: any local process can connect while the skinned Codex is running. Do not forward or tunnel the port. Closing the skinned Codex closes it.

## Known limits

- Windows + Store Codex only.
- Still images only; no video playback or Wallpaper Engine scene rendering. Scene/web projects are hidden by default; if enabled they can only use their author preview image (possibly with baked-in components, possibly low resolution), not arbitrary frames.
- lite never loads or applies Wallpaper Engine scene components — it only handles images and raw video frames.
- The picker is a local browser page (Node server) rather than a native window; the server runs only while picking.
- ffmpeg and ffprobe are required for frame extraction and image conversion.
- Codex's embedded browser panel keeps its own opaque background.
- Codex updates can change DOM class names. The selectors are deliberately broad (`[class*="backing-"]`, `[class*="footer-"][class*="shiftWithTranscript"]`, `[class*="content-fade-height"]`), but `src/css.mjs` may need an update.
- Launching when a plain Codex is already running restarts it with the debug flag (use `--no-restart` to avoid this).

## Uninstall

```powershell
node bin/codex-skin-lite.mjs uninstall          # restore desktop shortcut, stop agent
node bin/codex-skin-lite.mjs uninstall --purge  # also remove data/
```

The three appearance keys in `config.toml` are left in place; remove them or restore `config.toml.codex-lite-backup` for a completely clean state.

## Credits

Independent rewrite, inspired by:

- **[Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio)** — Howltan-Neo, MIT. Local CDP injection and Codex's native appearance theme fields.
- **[dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)** — elysia395, MIT. The glass recipe (`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`), readability base, soft sheen/hairline edge, and the glass/scrim/blur/tint tuning model. Lite applies it to Codex's sidebar and composer and does not render scenes or components.
- **Codex Dynamic Skin** — CCDawn. The shared renderer used by Skin Studio; upstream lineage only, since lite has no scene runtime.
- **21st.dev Base UI** — cited by Skin Studio for native controls; no UI is shipped in lite.
- **OpenAI Codex** — host application.

No source code from these projects is copied here. See [NOTICE.md](NOTICE.md) for details.

## License

MIT — see [LICENSE](LICENSE).
