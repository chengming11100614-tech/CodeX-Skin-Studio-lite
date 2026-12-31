# CodeX-Skin-Studio-lite

A static wallpaper and an automatically matching UI palette for the Codex desktop app on Windows. One image — or one frame cut from a Wallpaper Engine video — is enough.

This is an extremely small derivative of [Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio): no wallpaper video playback, no resident scene runtime, no theme library, no manager window. What goes into Codex is always one still image, but while choosing a wallpaper the picker can temporarily run a scene or web project so you can pick a state and freeze it.

> Not affiliated with OpenAI, Wallpaper Engine, or Codex Skin Studio.

## Why lite

| | Codex Skin Studio | lite |
|---|---|---|
| Wallpaper | video / live scene / web / image / playlist | **one still image** (video frame, paused scene frame or captured web frame) |
| Scene runtime | WebWallGL, live and resident | **temporary WebWallGL preview inside the picker only; never loaded in Codex** |
| Manager | WPF window + tray + rotation | **CLI only** |
| Palette | saved per wallpaper | **derived automatically from the image** and written into Codex's native theme |
| Style | packaged runtime | **plain Node.js scripts, no npm dependencies**; vendored WebWallGL (MIT) is a single file used only for previews |
| Entry | manager / "launch with wallpaper" | **replaces the desktop Codex shortcut** (original backed up) |
| Dependencies | packaged runtime | Node.js 22+, ffmpeg; Chrome or Edge for live preview/capture |

## Features

- Extract a still frame from an MP4/WebM at a chosen second, use any JPG/PNG, or pause a scene / freeze a web project in the picker and capture that state.
- **DSH-style glass**: the sidebar and composer use `backdrop-filter: blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)` with a readability base, a soft sheen and a hairline edge. The tint is **coloured, derived from the wallpaper's dominant hue** (not black). The transcript stays sharp behind a tinted scrim.
- Derive accent/surface/ink plus `glassTint` / `scrimTint` from the image and write the native theme into `%USERPROFILE%\.codex\config.toml` under `[desktop]` (`appearanceTheme`, `appearanceLightChromeTheme`, `appearanceDarkChromeTheme`). The official Start Menu entry also gets this palette.
- Picking a new wallpaper automatically re-derives the glass tint, scrim tint and native theme. Use `--tint #rrggbb` to override the glass colour, or `--tint auto` to go back to automatic.
- The desktop `Codex` shortcut is rewritten to invoke the official `ChatGPT.exe` with a local debugging port and a hidden VBS launcher. The original shortcut is backed up as `Codex.lnk.codex-lite-backup`.
- `install` also adds a **Codex 换壁纸** desktop icon. The picker opens in its own Edge/Chrome window (a throwaway browser profile, not a tab in your everyday browser) and lists your **downloaded Wallpaper Engine wallpapers**. Video projects use a frame slider; scene projects can be started with WebWallGL inside that picker window, paused when they reach the state you want, then captured; web projects run in a sandboxed iframe on a separate local origin so you can interact and capture the current frame. SceneScript, particles and boolean user components are off by default in scene previews. **What goes into Codex is only the captured image — no Wallpaper Engine components are loaded or applied there, and Wallpaper Engine itself never needs to start.** “使用预览图” (use preview image) is always available as a fallback.
- **Other views and extra windows**: Space, Dots, plugins, code review and other views inside the same app shell also receive a translucent, wallpaper-tinted surface via overridden Codex surface tokens; detached Codex windows receive the same injected CSS.
- **Calmer input bar**: looping CSS animations inside the composer, Codex loading shimmers and the keyboard-navigation ring animation are disabled, so no progress-bar-like strip flashes on the glass input.
- A tiny background agent keeps the CSS injected across all open Codex app windows while the skinned Codex is running and exits when the port closes.
- **Memory**: the resident footprint is one Node agent, about **45–55 MB** working set on Windows (a little more with additional Codex windows); there is no resident video player, scene renderer, manager window or tray app. The picker starts a temporary Edge/Chrome window and loads WebWallGL only while you are choosing a wallpaper.

## Requirements

- Windows 10/11 x64
- Microsoft Store Codex app (`OpenAI.Codex`)
- Node.js 22.12+
- ffmpeg in `PATH` (or `FFMPEG` env var)
- Optional: Chrome or Edge for live scene/web preview and capture (without it, the picker falls back to your default browser and only video frames/preview images are usable)
- Optional: a Wallpaper Engine install, only for reading downloaded projects with the picker (you can also `set` an image or video directly)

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

Use the **Codex 换壁纸** desktop icon (created by `install`), or run `node bin/codex-skin-lite.mjs pick`. The picker opens in its **own Chrome/Edge window** using a temporary browser profile. It lists projects found under `steamapps\workshop\content\431960` and `wallpaper_engine\projects` and searches by title; video, scene, web and other projects are all listed.

- **Video**: a time slider and live frame previews. Frames come from the raw video file, so engine overlays are absent.
- **Scene**: press “实时运行” (Run live). The bundled WebWallGL loads the scene inside the picker window — no Wallpaper Engine process is started. Let it reach the state you want, optionally press “暂停” (Pause), then press “截取当前画面” (Capture frame). SceneScript, particles and boolean user properties are disabled in the preview, and scene audio is muted. If loading fails, press “使用预览图” (Use preview image).
- **Web**: press “实时运行”. The project runs in a sandboxed iframe on a separate local origin; click, drag and wait as you like. A web page cannot be truly paused, so “截取当前画面” freezes the current moment. Projects that need iCUE, a Wallpaper Engine browser environment or external APIs may stay blank or hang; use the preview image fallback in that case.
- **Use preview image**: any scene/web project can instead use its author preview (`preview.*`), which may contain baked-in components and may be low resolution.

Applying a choice writes **one image** and recomputes the glass/scrim palette. If a skinned Codex is running, the sidebar/composer colours update immediately; the native theme is read on the next Codex start. The output is only an image plus palette — no scene components are applied, and nothing keeps running in Codex. If the list is empty, set `WALLPAPER_ENGINE_DIR` to your Wallpaper Engine install directory.

The picker reads local project files, binds its Node server to a random `127.0.0.1` port with a one-time token, and exits when you press its close button (or after 30 idle minutes). Live capture needs Chrome/Edge; the picker opens a throwaway browser window with a temporary local debugging port that exists only while that window is open. Closing it closes the ports. ffmpeg/ffprobe are used only while picking frames.

### Memory

The only resident piece is the Agent process (about 45–55 MB working set in testing, rising slightly with extra Codex windows; started with `--max-old-space-size=64`). It exits within 120 seconds after the Codex debugging port closes. While you are choosing a wallpaper, the picker runs a Node server and a temporary Chrome/Edge window; WebWallGL is loaded only in that window and nothing scene-related remains after it closes. Browser-window memory is not part of the resident agent figure. Codex's own memory is not included.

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
5. The agent injects a small stylesheet into every open Codex app window: fixed wallpaper (`body::before`), a tinted scrim (`body::after`), transparency for Codex's backing/fade layers, and DSH-style glass on the sidebar and composer. The blur lives on `::before` pseudo-elements so the panels do not become containing blocks for fixed-position Codex popovers. The transcript itself stays sharp. Surface/background CSS variables inside `[data-app-shell-main-surface]` are tinted so Space, Dots and other views are translucent too, and composer/loading/navigation shimmer animations are switched off.
6. The CSS is re-applied if a page reloads or a new app window appears; the agent exits when the port has been gone for 120 s. The picker uses WebWallGL and a separate local-origin iframe only while you run a preview and press capture; WebWallGL is never loaded in Codex or the resident agent.

### Why is a launcher still needed?

Codex has no plugin API. A stylesheet can only be added through Chromium's DevTools Protocol, and that port must be requested when the process starts. `install` therefore rewrites the desktop shortcut to a hidden VBS that runs the official executable with that flag. The store Start-menu entry remains a plain, native launch (it still receives the native palette from `config.toml`).

## Security

The debugging port binds to `127.0.0.1:9335` only, but CDP has **no authentication**: any local process can connect while the skinned Codex is running. Do not forward or tunnel the port. Closing the skinned Codex closes it.

The picker starts a temporary Chrome/Edge window with a throwaway profile and a random localhost debugging port used only to capture the preview. That browser window and port end when the picker closes. Web wallpapers run in a sandboxed iframe on a separate local origin, so project scripts cannot read the picker's one-time token; scene previews run with SceneScript disabled. Do not expose the picker or its browser debugging port to other machines.

## Known limits

- Windows + Store Codex only.
- What Codex displays is always a still image; no video playback and no live scene/web wallpaper in Codex. For continuous motion, use the full Skin Studio.
- Scene/web previews depend on the project itself. Some scenes need extra Wallpaper Engine assets or unsupported WebGL features; some web projects depend on iCUE, external sign-in or browser APIs. They may be blank, fail or run slowly. Use “使用预览图” (preview image); that image may contain author-recorded components and may be low resolution.
- Scene previews turn off SceneScript, particles and boolean user properties, but do not guarantee hiding every base texture/text layer. Only the captured image is written to Codex — no runnable components.
- Live preview and capture need Chrome or Edge; without one the picker falls back to your default browser and only video frames/preview images are usable. An extra browser window is open while picking.
- A web page cannot be truly paused; capture freezes the moment you press the button.
- The picker is a Chromium window launched by a Node server, not a native app; its servers run only while picking.
- The translucent Space/Dots pages depend on Codex's current CSS variable names; a major Codex update may require updating `src/css.mjs`.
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

Independent rewrite, inspired by (with one MIT-licensed runtime vendored directly):

- **[WebWallGL](https://github.com/oneincase/webwallgl)** — oneincase, MIT. Browser-side Wallpaper Engine scene renderer. `vendor/webwallgl/webwallgl.global.min.js` and its MIT license are included verbatim and used only for the picker's temporary scene preview and capture. Loading, pausing and capturing are wired up in this project for the picker; the engine itself is not loaded by Codex or the resident agent.
- **[Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio)** — Howltan-Neo, MIT. Local CDP injection and Codex's native appearance theme fields.
- **[dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)** — elysia395, MIT. The glass recipe (`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`), readability base, soft sheen/hairline edge, and the glass/scrim/blur/tint tuning model. Lite applies it to Codex's sidebar, composer and other views. Its WebWallGL renderer adapter was a reference for understanding the WebWallGL API; lite's own picker live page is separate.
- **Codex Dynamic Skin** — CCDawn. The shared renderer used by Skin Studio; upstream lineage. Lite uses WebWallGL only for choosing a scene frame and still saves a still image.
- **21st.dev Base UI** — cited by Skin Studio for native controls; no UI is shipped in lite.
- **OpenAI Codex** — host application.

Except for the vendored WebWallGL runtime, no source code from these projects is copied here. See [NOTICE.md](NOTICE.md) for details.

## License

MIT — see [LICENSE](LICENSE). The vendored WebWallGL engine is MIT-licensed; its license is at [vendor/webwallgl/LICENSE](vendor/webwallgl/LICENSE).
