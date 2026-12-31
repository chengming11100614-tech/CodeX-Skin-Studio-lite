# Notices and Credits

CodeX-Skin-Studio-lite is an independent, community-made project. It is not
affiliated with, endorsed by, or sponsored by OpenAI, Wallpaper Engine, Codex
Skin Studio, or DeepSeek Harness.

## Prior art and inspiration

This project exists because the following open-source projects explored the
problem first. Their ideas, observed behaviour, and documentation shaped this
implementation. **No source code from them is copied into this repository**;
the scripts here were written from scratch after reading, running, and probing
the Codex desktop client and the projects below.

### Codex Skin Studio

- Author: [Howltan-Neo](https://github.com/Howltan-Neo)
- Source: https://github.com/Howltan-Neo/Codex-Skin-Studio
- License: MIT

What we learned:

- That the Codex desktop renderer can be styled by injecting CSS through the
  Chromium DevTools Protocol on a local debugging port.
- The names and shape of Codex's native appearance fields
  (`appearanceTheme`, `appearanceLightChromeTheme`,
  `appearanceDarkChromeTheme`, `surface`, `ink`, `accent`, `semanticColors`).
- Practical details of launching the Microsoft Store build with its own
  `--user-data-dir`, and of keeping codex theming non-invasive.
- README structure and the habit of documenting risks honestly.

CodeX-Skin-Studio-lite is a deliberately much smaller take: a single static
wallpaper, automatic palette derivation, no video, no scene renderer, no
manager window, and no autoplay.

### dsh-wallpaper-engine (DSH Wallpaper Engine)

- Author: [elysia395](https://github.com/elysia395)
- Source: https://github.com/elysia395/dsh-wallpaper-engine
- License: MIT

What we learned:

- The visual direction used here: keep the wallpaper sharp, darken it with a
  scrim (or lighten it in light mode), and let the native white/dark text do
  the work. Frosted glass is optional, not required.
- Parameterising the experience as glass tint / scrim / blur / appearance mode
  instead of hard-coding a single look.
- Native integration feeling: the wallpaper and the UI should look like one
  surface, without abrupt hard-edged panels.

### Codex Dynamic Skin

- Author: [CCDawn](https://github.com/CCDawn)
- Source: https://github.com/CCDawn/Codex-Dynamic-Skin
- License: see the repository

Codex Skin Studio credits this project as the source of its shared renderer.
CodeX-Skin-Studio-lite uses no live scene renderer, so none of that code is
used here; it is acknowledged as part of the upstream lineage.

### 21st.dev Base UI

- https://dev.21st.dev/@mui/library/base-ui

Codex Skin Studio cites it as a reference for native controls and component
composition. Lite has no manager window, so it is credited only for that
upstream lineage.

### OpenAI Codex and Wallpaper Engine

- Codex desktop client (`OpenAI.Codex`, Microsoft Store build) — the host
  application whose local CDP interface and `config.toml` settings are used.
- Wallpaper Engine — the user's source of dynamic wallpapers; this project only
  extracts a still frame from a video file, with ffmpeg, and does not bundle or
  call Wallpaper Engine.

## Licenses

This project is released under the MIT License; see [LICENSE](LICENSE).
The projects credited above retain their own copyright and licenses. Refer to
their repositories for their license texts.

## Contact

Issues and improvements: https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite/issues
