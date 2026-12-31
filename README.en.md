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
- **No frosted glass by default**: the wallpaper stays sharp, a scrim darkens it in dark mode, and native white text stays readable. Glass tint and blur are still tunable.
- Derive accent/surface/ink from the image and write them into `%USERPROFILE%\.codex\config.toml` under `[desktop]` (`appearanceTheme`, `appearanceLightChromeTheme`, `appearanceDarkChromeTheme`). The official Start Menu entry also gets this palette.
- The desktop `Codex` shortcut is rewritten to invoke the official `ChatGPT.exe` with a local debugging port and a hidden VBS launcher. The original shortcut is backed up as `Codex.lnk.codex-lite-backup`.
- A tiny background agent keeps the CSS injected while the skinned Codex is running and exits when the port closes.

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

`set` writes the image into `data/`, derives the palette, updates `config.toml`, and refreshes the running window if the port is already open. The native palette is read on the next Codex start.

## Commands

```powershell
node bin/codex-skin-lite.mjs set <file> [--at 5] [--mode auto|light|dark]
                              [--glass 0.07] [--blur 0] [--scrim 0.38] [--port 9335]
node bin/codex-skin-lite.mjs tune [--glass 0.07] [--blur 0] [--scrim 0.38] [--mode light|dark]
node bin/codex-skin-lite.mjs launch [--port 9335] [--no-restart]
node bin/codex-skin-lite.mjs apply  [--port 9335]
node bin/codex-skin-lite.mjs status
node bin/codex-skin-lite.mjs install   [--port 9335]
node bin/codex-skin-lite.mjs uninstall [--purge]
```

- `--glass` (default `0.07`): tint alpha of the main pane and sidebar.
- `--blur` (default `0`): optional frosted-glass radius; zero keeps the wallpaper sharp.
- `--scrim` (default `0.38`): darken (dark mode) or lighten (light mode) strength.
- `--mode`: `auto` chooses dark/light from the image's average luminance.
- `--at`: frame time in seconds for videos (default 3).

`tune` updates the style immediately without extracting the frame again.

## How it works

1. ffmpeg extracts the frame and samples a 64×64 RGB thumbnail.
2. Average colour, luminance, and the most saturated colours produce the palette.
3. Three keys inside the `[desktop]` table of `config.toml` are updated; a backup (`config.toml.codex-lite-backup`) is made once.
4. The launcher starts the official `ChatGPT.exe` with `--remote-debugging-address=127.0.0.1 --remote-debugging-port=9335 --user-data-dir=<Codex profile>`.
5. The agent injects a small stylesheet: fixed wallpaper (`body::before`), scrim (`body::after`), transparent backing/fade layers, and optional glass tint.
6. The CSS is re-applied if the page reloads; the agent exits when the port has been gone for 120 s.

### Why is a launcher still needed?

Codex has no plugin API. A stylesheet can only be added through Chromium's DevTools Protocol, and that port must be requested when the process starts. `install` therefore rewrites the desktop shortcut to a hidden VBS that runs the official executable with that flag. The store Start-menu entry remains a plain, native launch (it still receives the native palette from `config.toml`).

## Security

The debugging port binds to `127.0.0.1:9335` only, but CDP has **no authentication**: any local process can connect while the skinned Codex is running. Do not forward or tunnel the port. Closing the skinned Codex closes it.

## Known limits

- Windows + Store Codex only.
- Still images only; no video or Wallpaper Engine scenes.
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
- **[dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)** — elysia395, MIT. The sharp wallpaper + darkened scrim + readable text direction and tuning model.
- **Codex Dynamic Skin** — CCDawn. The shared renderer used by Skin Studio; upstream lineage only, since lite has no scene runtime.
- **21st.dev Base UI** — cited by Skin Studio for native controls; no UI is shipped in lite.
- **OpenAI Codex** — host application.

No source code from these projects is copied here. See [NOTICE.md](NOTICE.md) for details.

## License

MIT — see [LICENSE](LICENSE).
