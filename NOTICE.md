# Notices and Credits

CodeX-Skin-Studio-lite is an independent, community-made project. It is not
affiliated with, endorsed by, or sponsored by OpenAI, Wallpaper Engine, Codex
Skin Studio, or DeepSeek Harness.

## Prior art and inspiration

This project exists because the following open-source projects explored the
problem first. Their ideas, observed behaviour, and documentation shaped this
implementation. The only third-party source included here is the
MIT-licensed WebWallGL runtime described below; everything else was written
from scratch after reading, running, and probing the Codex desktop client and
the projects below.

### WebWallGL (vendored)

- Author: [oneincase](https://github.com/oneincase)
- Source: https://github.com/oneincase/webwallgl
- License: MIT (copied verbatim to `vendor/webwallgl/LICENSE`)
- Bundled file: `vendor/webwallgl/webwallgl.global.min.js`

WebWallGL is a browser-side Wallpaper Engine scene renderer. It is loaded only
in the picker's temporary Edge/Chrome window when the user chooses
"实时运行" for a Scene project. It is never loaded by the Codex renderer or by
the resident Node agent. The loading page, watching for errors, pausing and
capture flow are implemented in this project; the renderer itself is the
unmodified upstream bundle. The picker uses WebWallGL's public scene API for
loading, pausing and teardown, and its editor runtime link for native-resolution
single-frame capture and text-layer visibility.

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

CodeX-Skin-Studio-lite is a deliberately much smaller take: what goes into
Codex is always one still image, the palette is derived automatically, and
there is no manager window, playlist or autoplay. A scene or web wallpaper can
be previewed temporarily in the picker (scenes via the vendored WebWallGL) and
captured at native/high resolution as that one image; scene date/text layers
are hidden during capture and it does not keep running in Codex.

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
- Its WebWallGL renderer adapter was a reference for understanding the
  `createScene` / `httpSource` / pause / release API. The picker's own live
  page, native-resolution capture and text-layer hiding are implemented
  separately in this project.

### Codex Dynamic Skin

- Author: [CCDawn](https://github.com/CCDawn)
- Source: https://github.com/CCDawn/Codex-Dynamic-Skin
- License: see the repository

Codex Skin Studio credits this project as the source of its shared renderer.
CodeX-Skin-Studio-lite uses WebWallGL only for temporary Scene previews in the
picker and saves a still image; no code from Codex Dynamic Skin is included. It
is acknowledged as part of the upstream lineage.

### 21st.dev Base UI

- https://dev.21st.dev/@mui/library/base-ui

Codex Skin Studio cites it as a reference for native controls and component
composition. Lite has no manager window, so it is credited only for that
upstream lineage.

### OpenAI Codex and Wallpaper Engine

- Codex desktop client (`OpenAI.Codex`, Microsoft Store build) — the host
  application whose local CDP interface and `config.toml` settings are used.
- Wallpaper Engine — the user's source of dynamic wallpapers. This project
  extracts video frames with ffmpeg and reads Scene/Web project files for
  picker previews (scenes are rendered by WebWallGL); it does not bundle or
  call the Wallpaper Engine application itself.

## Licenses

This project is released under the MIT License; see [LICENSE](LICENSE).
WebWallGL is also MIT-licensed and is vendored verbatim; its license text is
at [vendor/webwallgl/LICENSE](vendor/webwallgl/LICENSE). The other projects
credited above retain their own copyright and licenses. Refer to their
repositories for their license texts.

## Contact

Issues and improvements: https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite/issues
