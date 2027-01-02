# CodeX-Skin-Studio-lite

A static wallpaper and an automatically matching UI palette for the Codex desktop app on Windows. One image — or one frame cut from a Wallpaper Engine video — is enough.

This is an extremely small derivative of [Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio): no wallpaper video playback, no resident scene runtime, no theme library, no manager window. What goes into Codex is always one still image, but while choosing a wallpaper the picker can temporarily run a scene or web project so you can pick a state and freeze it.

> Not affiliated with OpenAI, Wallpaper Engine, or Codex Skin Studio.

## Why lite

| | Codex Skin Studio | lite |
|---|---|---|
| Wallpaper | video / live scene / web / image / playlist | **one still image** (video frame, paused scene frame or captured web frame; optional launch-time preset rotation) |
| Scene runtime | WebWallGL, live and resident | **temporary WebWallGL preview inside the picker only; never loaded in Codex** |
| Manager | WPF window + tray + rotation | **CLI + optional player panel inside the picker** (no resident manager) |
| Palette | saved per wallpaper | **derived automatically from the image** and written into Codex's native theme |
| Style | packaged runtime | **plain Node.js scripts, no npm dependencies**; vendored WebWallGL (MIT) is a single file used only for previews |
| Entry | manager / "launch with wallpaper" | **replaces the desktop Codex shortcut** (original backed up) |
| Dependencies | packaged runtime | Node.js 22+, ffmpeg/ffprobe; Chrome or Edge for live preview/capture |

## Features

- **Light, clean picker**: the picker uses a light blue-and-white palette, rounded cards and responsive spacing. It stacks into a single column on narrow windows, keeps the apply bar visible while scrolling, and sorts the library by type or title, with title search and a live result count.
- Extract a still frame from an MP4/WebM at a chosen second, use any JPG/PNG, or pause a scene / freeze a web project in the picker and capture that state.
- **Many presets from one source**: save different seconds of the same video (for example the first and third second) or different scene options (morning/noon/evening, weather, …) as separate presets. The video panel has a “仅保存当前帧为预设” button to collect frames **without switching the active wallpaper**. Titles automatically include the frame time or option labels; select several of them in the “播放器” panel to build a launch loop. Different image content creates a new preset; adjusting zoom, position or horizontal flip on the same image updates that preset.
- **Horizontal flip**: mirror the wallpaper left-to-right in addition to zoom/position. The horizontal position slider keeps its visual meaning (left/right on screen), and the flip setting is saved with every preset.
- **DSH-style glass**: the sidebar and composer use `backdrop-filter: blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)` with a readability base, a soft sheen and a hairline edge. The tint is **coloured, derived from the wallpaper's dominant hue** (not black). The transcript stays sharp behind a tinted scrim.
- Derive accent/surface/ink plus `glassTint` / `scrimTint` from the image and write the native theme into `%USERPROFILE%\.codex\config.toml` under `[desktop]` (`appearanceTheme`, `appearanceLightChromeTheme`, `appearanceDarkChromeTheme`). The official Start Menu entry also gets this palette.
- Picking a new wallpaper automatically re-derives the glass tint, scrim tint and native theme. Use `--tint #rrggbb` to override the glass colour, or `--tint auto` to go back to automatic.
- The desktop `Codex` shortcut is rewritten to invoke the official `ChatGPT.exe` with a local debugging port and a hidden VBS launcher. The original shortcut is backed up as `Codex.lnk.codex-lite-backup`.
- `install` also adds a **Codex 换壁纸** desktop icon. The picker opens in its own Edge/Chrome window (a throwaway browser profile, not a tab in your everyday browser) and lists your **downloaded Wallpaper Engine wallpapers**. Video projects use a frame slider; scene projects can be started with WebWallGL inside that picker window, paused when they reach the state you want, then captured; web projects run in a sandboxed iframe on a separate local origin so you can interact and capture the current frame. Scene previews read the project's combo options (time of day, weather, style, …), hide date/clock/signature text layers, and also hide music-player, audio-bar/visualizer, album/vinyl, clock/date and other UI widget layers by default (detected by layer name and known player asset packs; uncheck “隐藏播放器/UI组件” in the live controls to retain them), and default to SceneScript off — tick “运行 SceneScript” in the live controls when a scene option or animation needs it. Particles, scene audio and boolean user properties remain off. Capture is a single frame through WebWallGL at the **scene's native resolution** (for example 3840×2160 instead of the picker window's 1600×900). Web projects can be captured at 2× the preview pixel size. **What goes into Codex is only the captured image — no Wallpaper Engine components are loaded or applied there, and Wallpaper Engine itself never needs to start.** “使用预览图” (use preview image) is always available as a fallback.
- **Zoom and position the wallpaper against your Codex window**: once a video frame, captured scene/web frame or preview image is available, the picker shows a preview box with the same aspect ratio as your current Codex window, with **zoom**, **horizontal position** and **vertical position** as equally weighted controls below it, plus a **horizontal flip** checkbox. Zoom 100% fits the whole wallpaper in the window; it can go down to 10% for extra margin and up to 300% for a zoomed crop. Position is saved as percentages and Codex uses `background-position`. The default 100% shows the whole image; “填满窗口” (fill window) restores a cover crop. Zoom, position and flip are saved in presets; “水平位置” keeps its visual meaning after flipping (0% stays the left side of the displayed image, 100% the right). The sidebar/composer in the box are only an approximate interface mask and can be hidden.
- **Optional wallpaper player**: every captured/applied result is saved as a preset (image, palette, zoom, position, horizontal flip and glass settings). Different frames of one video and different scene option combinations become separate presets, and their titles include the frame time or option labels so they can be selected together in the loop. Check presets in the “播放器” panel in the picker, order them, and enable launch rotation. On each fresh Codex launch through the skinned desktop shortcut, it switches to the next preset in the list that has not been played yet; after all have been played, it starts over. It is off by default; leave it off for fixed single-wallpaper mode.
- **Other views and extra windows**: Space, Dot chat, plugins, code review and other views also receive translucent, wallpaper-tinted surfaces. Surface/background CSS tokens are overridden at the app's root layers, and Dot's own root panes (`messaging-root`, `thread-pane`) — which hard-code an opaque light background in CSS modules — are made transparent too; Dot message bubbles still use the translucent wallpaper-tinted background token. Detached Codex windows receive the same injected CSS.
- **Calmer input bar**: looping CSS animations inside the composer, Codex loading shimmers and the keyboard-navigation ring animation are disabled, so no progress-bar-like strip flashes on the glass input.
- A tiny background agent keeps the CSS injected across all open Codex app windows while the skinned Codex is running and exits when the port closes.
- **Memory**: the resident footprint is one Node agent, about **45–55 MB** working set on Windows (a little more with additional Codex windows and with the 2.5K CSS copy); there is no resident video player, scene renderer, manager window or tray app. The picker starts a temporary Edge/Chrome window and loads WebWallGL only while you are choosing a wallpaper.

## Requirements

- Windows 10/11 x64
- Microsoft Store Codex app (`OpenAI.Codex`)
- Node.js 22.12+
- ffmpeg and ffprobe in `PATH` (or `FFMPEG` / `FFPROBE` env vars)
- Optional: Chrome or Edge for the managed live-preview window and web capture (without it, the picker falls back to your default browser; scenes and preview images still work there, but live web capture does not)
- Optional: a Wallpaper Engine install, only for reading downloaded projects with the picker (you can also `set` an image or video directly)

## Install

### Manual download / clone

Download the **complete repository** to a permanent directory such as `D:\Apps\CodeX-Skin-Studio-lite`; do not download just a single file. On GitHub you can use **Code → Download ZIP**, or:

```powershell
git clone https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite.git D:\Apps\CodeX-Skin-Studio-lite
cd D:\Apps\CodeX-Skin-Studio-lite
```

No `npm install` is required. Prepare Node.js, ffmpeg/ffprobe and the Microsoft Store Codex listed under Requirements, then run once from that directory:

```powershell
node bin\codex-skin-lite.mjs install
```

This builds both desktop entries:

- **Codex 换壁纸**: our engine's wallpaper picker, created as `Codex 换壁纸.lnk` on the desktop.
- **Codex**: retargets the existing desktop Codex shortcut to the skinned launch (a hidden `wscript.exe` running `data\launch.vbs`); an existing shortcut is first backed up as `Codex.lnk.codex-lite-backup`.

Use `node bin\codex-skin-lite.mjs status` to inspect `shortcut`, `pickerShortcut`, `launcher` and `codexExe`. First open “Codex 换壁纸”, choose and apply a wallpaper, then fully quit Codex and start it from the desktop Codex icon. Save your work first if Codex is running (the new launcher restarts it). Do not move the project directory or uninstall the Node used during `install`; rerun `install` if the project moves.

<a id="agent-install"></a>
### Let an Agent install it

Paste the following into an AI Agent on Windows:

<details>
<summary><strong>Expand Agent install instructions (copy to the Agent)</strong></summary>

```text
Please install CodeX-Skin-Studio-lite on my Windows PC. Project URL:
https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite

First confirm Windows 10/11 x64 and check for Microsoft Store Codex (OpenAI.Codex), Node.js 22.12+, and ffmpeg and ffprobe on PATH. Tell me exactly what is missing.
Download the complete repository to a permanent directory (for example D:\Apps\CodeX-Skin-Studio-lite; use git clone or download and extract the ZIP, then do not move or delete it). If the directory is already this project, update it with git pull.

From the project directory run:
node bin\codex-skin-lite.mjs install

It builds two desktop entries:
1. “Codex 换壁纸”: our engine's wallpaper picker;
2. “Codex”: the skinned launch (the original desktop shortcut is backed up as Codex.lnk.codex-lite-backup).
Do not manually overwrite other desktop shortcuts. Then run:
node bin\codex-skin-lite.mjs status
Check that shortcut, pickerShortcut, launcher and codexExe are valid, and whether shortcutBackup was created. Tell me the install directory and the results.

Do not close, restart or force-quit the Codex instance I am using or any other app.
Finally, remind me to open “Codex 换壁纸”, pick and apply a wallpaper, then fully quit Codex and start it from the desktop Codex icon before the skinned launch takes effect.
```

</details>

## Quick start

```powershell
# 1) pick a wallpaper (image, or a frame at 5s from a video)
node bin/codex-skin-lite.mjs set "D:\path\to\wallpaper.mp4" --at 5 --zoom 100

# 2) build both desktop entries: Codex 换壁纸 + the skinned Codex launch
node bin/codex-skin-lite.mjs install

# 3) double-click the desktop Codex icon
```

`set` writes the image into `data/`, derives the palette (including the coloured glass tint), updates `config.toml`, and refreshes the running window if the port is already open. It also saves the image as a preset under `data/presets/` for the optional launch player. The full copy supports up to 8192 px wide and the CSS copy is generated at up to 2560 px wide; neither is upscaled. The glass tint changes immediately; the native theme is read on the next Codex start.

### Changing the wallpaper

Use the **Codex 换壁纸** desktop icon (created by `install`), or run `node bin/codex-skin-lite.mjs pick`. The picker opens in its **own Chrome/Edge window** using a temporary browser profile. It lists projects found under `steamapps\workshop\content\431960` and `wallpaper_engine\projects` and searches by title; video, scene, web and other projects are all listed.

- **Video**: a time slider and live frame previews. Frames come from the raw video file, so engine overlays are absent. Applying a frame saves an independent preset titled with its time (for example “Hatsune Miku · 1.0 秒”); applying another second creates another preset without overwriting the first. “仅保存当前帧为预设” saves the selected frame as a preset without changing the active wallpaper, which is handy for collecting many frames first; applying that same frame later reuses the preset.
- **Scene**: press “实时运行” (Run live). The bundled WebWallGL loads the scene inside the picker window — no Wallpaper Engine process is started. Let it reach the state you want, optionally press “暂停” (Pause), then press “截取当前画面” (Capture frame). SceneScript is off by default; tick “运行 SceneScript” in the live controls and run/pause again when a script-driven option or animation is needed. Particles, scene audio and boolean user properties remain off, and date/clock/signature text layers stay hidden. Capture is rendered as a single frame by WebWallGL at the **scene's native resolution** (e.g. 3840×2160), independent of the picker window or display size. If loading fails, press “使用预览图” (Use preview image).
- **Scene options (time of day etc.)**: selecting a scene shows “场景选项” below the preview with the project's combo properties (read from `project.json`) such as time of day, weather, style or background. Choose an option, run live again (or change it while live and wait for the update), then capture. Different option combinations become separate presets with option labels in the title when the resulting images differ. Tick “运行 SceneScript” if an option depends on scripts. Scenes that switch appearance automatically from the computer clock without exposing a combo property do not get a synthetic time-of-day selector; wait for the desired state or use the preview image.
- **Scene overlay cleanup (music players, audio bars, albums, clocks …)**: live preview and capture hide all text layers plus player/audio-bar/visualizer/album/vinyl/clock/date widget layers identified by layer name or by known Wallpaper Engine player asset packs (workshop 2499516781, 2652493753, 2978738836), including their frame and border pieces. “隐藏播放器/UI组件” is checked by default; uncheck it to retain those components, then rerun the live preview before capturing. Cleanup is name/asset based, so custom-named or differently packaged components may still need scene-specific handling.
- **Web**: press “实时运行”. The project runs in a sandboxed iframe on a separate local origin; click, drag and wait as you like. A web page cannot be truly paused, so “截取当前画面” freezes the current state at 2× the preview's pixel size (for example 1045×587 in the preview becomes 2090×1174). Projects that need iCUE, a Wallpaper Engine browser environment or external APIs may stay blank or hang; use the preview image fallback in that case.
- **Use preview image**: any scene/web project can instead use its author preview (`preview.*`), which may contain baked-in components and may be low resolution. The preview image does not reflect currently selected scene options.
- **Zoom, position and flip in the Codex window preview**: after a video frame, scene/web capture or preview image is ready, the “在 Codex 窗口中的缩放与位置” box appears below. It reads the current Codex window's dimensions and approximate sidebar/composer layout through the local debugging port (read-only; it falls back to a 16:10 preview when Codex is not running with that port). The zoom slider defaults to 100% (the whole image fits the window), can shrink to 10%, and can zoom to 300% for a crop. Drag the wallpaper or use the horizontal/vertical sliders to move it; “适应窗口” resets zoom to 100%, “填满窗口” computes a cover zoom for the current window, “回到居中” resets to 50%/50%, and “左右反转” mirrors the wallpaper horizontally. Applying saves zoom, position and flip with the image and injects them immediately into the running Codex.
- **Auto presets and player**: every applied wallpaper is saved as a preset; scene/web captures are saved as presets immediately, even before applying, and “仅保存当前帧为预设” collects video frames without activating them. Different video frames and scene option combinations become separate presets with time/option labels. The “播放器” button at the top of the sidebar opens the player panel, where you can include presets, reorder them, enable launch rotation, or apply any preset as the single current wallpaper.

Applying a choice writes **one image, its zoom/position/flip and the palette**. If a skinned Codex is running, the sidebar/composer colours and wallpaper zoom/position update immediately; the native theme is read on the next Codex start. The output is only an image, zoom/position/flip and a palette — no scene components are applied, and nothing keeps running in Codex. If the list is empty, set `WALLPAPER_ENGINE_DIR` to your Wallpaper Engine install directory.

The picker reads local project files, binds its Node server to a random `127.0.0.1` port with a one-time token, and exits when you press its close button (or after 30 idle minutes). Web capture needs the managed Chrome/Edge window and its temporary local debugging port, which exists only while that window is open. Without a managed window the picker falls back to your default browser: scenes and preview images still work there, but live web capture does not. Closing the picker closes the ports. ffmpeg/ffprobe are used only while picking frames and reading image dimensions.

### Wallpaper player (optional)

The “播放器” button at the top of the picker sidebar opens an optional launch-time rotator. It is off by default; with it off, lite behaves like the normal fixed single-wallpaper mode.

- **Presets**: every `set` or picker “应用为 Codex 壁纸” saves the current image (full-size and 2.5K CSS copies), palette, glass/blur/scrim settings, zoom, position, horizontal flip and title as a preset under `data/presets/<id>/`. Each scene/web “截取当前画面” also saves a preset immediately, even before applying; a later apply of that same capture writes the final zoom/position back to that preset. The same full image (identified by SHA-256) is updated in place rather than duplicated; flip is a display setting of that same image and does not create a second preset.
- **Many frames / scene variants**: applying the same video at different seconds — or collecting them with “仅保存当前帧为预设” without switching the active wallpaper — creates separate presets titled with their times (e.g. “Hatsune Miku · 1.0 秒” and “Hatsune Miku · 3.0 秒”). Capturing a scene under different scene options creates separate presets with option labels when the images differ. Select all of them in the player and arrange the order to define the launch loop.
- **List and enable**: open “播放器”, check the presets you want, reorder them with ↑/↓, and check “启动 Codex 时自动轮换”. The list order is the play order. “设为当前” applies a preset immediately as the single wallpaper.
- **Rotation on launch**: each time a new Codex is started through the skinned desktop shortcut (or `launch`), the first preset in the list that has not been played in this cycle becomes the wallpaper. After all have been played, the next launch starts over from the top. Running `launch` again while Codex is already open only refreshes the current style and does not advance progress. Played progress lives in `data/state.json` (`player.played`) and can be cleared with “重置播放进度”.
- **No recapture**: rotation just copies the saved image files and state/palette before Codex starts. It does not run ffmpeg, WebWallGL or a scene renderer, and it adds no resident process.
- **Single-paper mode**: the player toggle is independent of applying a single wallpaper. Applying one while the player is enabled does not disable it; the next fresh launch still follows the list. Uncheck “启动 Codex 时自动轮换” to keep a fixed wallpaper.
- **Launch entry points**: starting Codex from the official Start Menu does not go through the lite launcher, so it does not rotate (the native palette still applies). Use the skinned desktop icon or `launch` for the player.
- **Disk use**: presets are stored under `data/presets/` with full-size and 2.5K CSS copies; delete them from the player panel. `uninstall --purge` removes them with `data/`.

### Memory

The only resident piece is the Agent process (about 45–55 MB working set in testing, rising slightly with extra Codex windows; started with `--max-old-space-size=64`). It exits within 120 seconds after the Codex debugging port closes. While you are choosing a wallpaper, the picker runs a Node server and a temporary Chrome/Edge window; WebWallGL is loaded only in that window and nothing scene-related remains after it closes. Browser-window memory is not part of the resident agent figure. Codex's own memory is not included. The optional launch player is not resident — it only copies one preset during startup — and adds no ffmpeg, renderer, tray app or timer. Presets consume disk space under `data/presets/`.

## Commands

```powershell
node bin/codex-skin-lite.mjs set <file> [--at 5] [--mode auto|light|dark] [--flip-x]
                              [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto]
                              [--pan-x 50] [--pan-y 50] [--zoom 100] [--port 9335]
node bin/codex-skin-lite.mjs tune [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto] [--mode light|dark]
                                  [--pan-x 50] [--pan-y 50] [--zoom 100] [--flip-x|--flip-x false]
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
- `--pan-x` (default `50`): horizontal wallpaper position (0 = left, 50 = centre, 100 = right), matching the picker's horizontal slider. `set` resets to 50 when omitted; `tune` keeps the current value when omitted.
- `--pan-y` (default `50`): vertical wallpaper position (0 = top, 50 = centre, 100 = bottom), matching the picker's vertical slider.
- `--zoom` (default `100`): wallpaper zoom, where 100 fits the whole image in the window; range 10–300. Values below 100 shrink it further, above 100 zoom in for a crop. `set` resets to 100 when omitted; `tune` keeps the current value when omitted.
- `--flip-x` (off by default): mirror the wallpaper horizontally. `set --flip-x` enables it; `tune --flip-x` enables it and `tune --flip-x false` disables it. If omitted, `set` starts unflipped and `tune` keeps the current value. The horizontal position still follows the visible left/right after flipping.
- `--at`: frame time in seconds for videos (default 3).

`tune` updates the style immediately without extracting the frame again. To shrink an already-applied wallpaper, use `tune --zoom 60`; to move it only, use `tune --pan-x 35 --pan-y 60`; to mirror it use `tune --flip-x` and to stop mirroring use `tune --flip-x false`.

The player has no extra launch flags; configure its list and toggle in the picker’s “播放器” panel. Every `set`/apply saves a preset automatically, and `status` reports `presets`, `activePreset` and a `player` summary.

## How it works

1. ffmpeg extracts the frame and samples a 64×64 RGB thumbnail.
2. Average colour, luminance, and the most saturated colours produce the palette.
3. Three keys inside the `[desktop]` table of `config.toml` are updated; a backup (`config.toml.codex-lite-backup`) is made once.
4. When the optional player is enabled, before starting a fresh Codex the launcher selects the next unplayed preset from its list, copies that preset's image into the active wallpaper files, and writes the state, zoom/position/flip and native theme; after all list entries have been played, it starts from the top again. Video frames and scene option combinations are separate presets. The launcher then starts the official `ChatGPT.exe` with `--remote-debugging-address=127.0.0.1 --remote-debugging-port=9335 --user-data-dir=<Codex profile>`.
5. The agent injects a small stylesheet into every open Codex app window: fixed wallpaper (`body::before`), a tinted scrim (`body::after`), transparency for Codex's backing/fade layers, and DSH-style glass on the sidebar and composer. At 100% zoom the wallpaper uses `background-size: contain`; other zoom values are derived from the viewport and the saved image aspect ratio, with the saved `panX/panY` percentages applied as `background-position`. When flipped, the background layer gets `scaleX(-1)` and the X background-position is inverted so the position still means the visible left/right. The blur lives on `::before` pseudo-elements so the panels do not become containing blocks for fixed-position Codex popovers. The transcript itself stays sharp. Surface/background CSS variables are overridden at the app's root layers (`:root`, `html`, `body`, `#root`), the app's `Renderer-*` root, nested `[data-theme]` scopes and shell layers, including Dot message background tokens, and the background utility classes used by Dot chat (`bg-surface`, `bg-background-primary`, `bg-background-dot-message`, etc.) are overridden directly. Dot's own root panes (`messaging-root`, `thread-pane`), which hard-code an opaque light background in CSS modules rather than reading tokens, are also made transparent. Space, Dot chat and other views are therefore translucent too, and composer/loading/navigation shimmer animations are switched off.
6. The CSS is re-applied if a page reloads or a new app window appears; the agent exits when the port has been gone for 120 s. The picker uses WebWallGL and a separate local-origin iframe only while you run a preview and press capture; WebWallGL is never loaded in Codex or the resident agent.

### Why is a launcher still needed?

Codex has no plugin API. A stylesheet can only be added through Chromium's DevTools Protocol, and that port must be requested when the process starts. `install` therefore rewrites the desktop shortcut to a hidden VBS that runs the official executable with that flag. The store Start-menu entry remains a plain, native launch (it still receives the native palette from `config.toml`).

## Security

The debugging port binds to `127.0.0.1:9335` only, but CDP has **no authentication**: any local process can connect while the skinned Codex is running. Do not forward or tunnel the port. Closing the skinned Codex closes it.

The picker starts a temporary Chrome/Edge window with a throwaway profile and a random localhost debugging port used for web capture. Scene captures are rendered inside the picker page by WebWallGL and saved through the picker's one-time-token endpoint, without CDP screenshots. That browser window and port end when the picker closes. Web wallpapers run in a sandboxed iframe on a separate local origin, so project scripts cannot read the picker's one-time token. Selecting a scene also reads its layer metadata locally from `scene.pkg`/`scene.json` to recognise known player/audio/album asset packs for cleanup; these files are not uploaded. Scene previews do not run SceneScript by default; ticking “运行 SceneScript” runs the scene's scripts in the picker-page-origin scene iframe, so enable it only for local scene projects you trust. Do not expose the picker or its browser debugging port to other machines.

## Known limits

- Windows + Store Codex only.
- What Codex displays is always a still image; no video playback and no live scene/web wallpaper in Codex. For continuous motion, use the full Skin Studio. The optional player only switches to another still preset at Codex launch; it is not a timed slideshow.
- The player advances only on a **fresh** Codex launch through the skinned desktop icon or `launch`; the official Start Menu launch does not rotate. Rotation happens before the new Codex process starts, so if that startup then fails, the progress may already have advanced by one.
- Scene/web previews depend on the project itself. Some scenes need extra Wallpaper Engine assets or unsupported WebGL features; some web projects depend on iCUE, external sign-in or browser APIs. They may be blank, fail or run slowly. Use “使用预览图” (preview image); that image may contain author-recorded components and may be low resolution.
- Scene previews keep particles, scene audio and boolean user properties off, and hide all text layers; player/UI widgets are cleaned up by layer name and known media asset packs, so custom-named components or ones rendered by unsupported engine features may remain. Uncheck “隐藏播放器/UI组件” to retain them. SceneScript is off by default and can be enabled manually in the live controls. Scene options only come from explicit combo properties in the project; an automatic time-of-day change driven by a script and the computer clock has no synthetic selector unless the project exposes an option. Date, clock or text baked into an image/video texture, or drawn directly by SceneScript, cannot be removed. Only the captured image is written to Codex — no runnable components.
- Live web capture needs the managed Chrome/Edge window; without one the picker falls back to your default browser, where scenes can still capture at native resolution but live web capture is unavailable. An extra browser window is open while picking.
- A web page cannot be truly paused; capture freezes the moment you press the button.
- The picker is a Chromium window launched by a Node server, not a native app; its servers run only while picking.
- The translucent Space and Dot pages depend on Codex's current CSS variable names; a major Codex update may require updating `src/css.mjs`.
- ffmpeg and ffprobe are required for frame extraction and image conversion.
- Zoom is relative to the fit-to-window size: 100% shows the whole wallpaper and values below 100% leave gutter space around it; use “填满窗口” or a higher zoom for a cover crop. Zoomed values depend on the image aspect ratio recorded when the wallpaper was applied (ffprobe).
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

- **[WebWallGL](https://github.com/oneincase/webwallgl)** — oneincase, MIT. Browser-side Wallpaper Engine scene renderer. `vendor/webwallgl/webwallgl.global.min.js` and its MIT license are included verbatim and used only for the picker's temporary scene preview and capture. Loading, pausing and teardown use its public scene API; single-frame native-resolution capture and text-layer visibility use its editor runtime link. The engine itself is not loaded by Codex or the resident agent.
- **[Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio)** — Howltan-Neo, MIT. Local CDP injection and Codex's native appearance theme fields.
- **[dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)** — elysia395, MIT. The glass recipe (`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`), readability base, soft sheen/hairline edge, and the glass/scrim/blur/tint tuning model. Lite applies it to Codex's sidebar, composer and other views. Its WebWallGL renderer adapter was a reference for understanding the WebWallGL API; lite's own picker live page is separate.
- **Codex Dynamic Skin** — CCDawn. The shared renderer used by Skin Studio; upstream lineage. Lite uses WebWallGL only for choosing a scene frame and still saves a still image.
- **21st.dev Base UI** — cited by Skin Studio for native controls; no UI is shipped in lite.
- **OpenAI Codex** — host application.

Except for the vendored WebWallGL runtime, no source code from these projects is copied here. See [NOTICE.md](NOTICE.md) for details.

## License

MIT — see [LICENSE](LICENSE). The vendored WebWallGL engine is MIT-licensed; its license is at [vendor/webwallgl/LICENSE](vendor/webwallgl/LICENSE).
