# CodeX-Skin-Studio-lite

把一张静态壁纸放进 Codex 桌面版的聊天界面背后，并自动让 Codex 的界面配色跟随壁纸。

这是 [Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio) 的**极简分支**：不播放视频、不渲染实时场景、不扫描整个壁纸库、不常驻管理器窗口。只要一张图，或从一段动态壁纸里截一帧，就能用。

> 非 OpenAI 官方项目，与 OpenAI、Wallpaper Engine、Codex Skin Studio 均无隶属关系。

## 它和完整版有什么不同

| | Codex Skin Studio | CodeX-Skin-Studio-lite |
|---|---|---|
| 壁纸 | 视频 / 实时 Scene / Web / 图片 / 播单 | **单张静态图片**（可截视频帧） |
| 场景渲染 | WebWallGL 实时渲染 | **无** |
| 管理器 | WPF 管理器窗口 + 托盘 + 自动轮播 | **无界面 CLI** |
| 配色 | 每张壁纸单独保存 | **按图片自动生成一套**（写入 Codex 原生主题） |
| 体积 | 安装包约 137 MB | **纯脚本，无 npm 依赖** |
| 启动 | 独立管理器 / “带壁纸启动”快捷方式 | **替换桌面 Codex 图标**（原图标自动备份） |
| 依赖 | 安装包内置运行时 | Node.js 22+、ffmpeg |

## 特性

- **截帧即可**：给一个 MP4/WebM，或任意 JPG/PNG，选一个时间点，导出成静态壁纸。
- **背景不糊**：不使用 `backdrop-filter` 毛玻璃。壁纸保持清晰，只叠一层可调的压暗/提亮遮罩，白字（深色主题）或黑字（浅色主题）自然清晰。
- **自动配色**：从图片取平均色与主色，生成 `accent / surface / ink / contrast`，写入 Codex 自己的 `config.toml` 的 `[desktop]` 主题字段。**即使你用官方入口启动 Codex，这套配色也会生效**。
- **没有额外图标**：`install` 会把桌面的 `Codex.lnk` 改成指向一个隐藏启动脚本（图标、名称不变），点击它就直接进入带壁纸的 Codex。原快捷方式会备份。
- **用完即走**：没有常驻管理器；关闭带壁纸的 Codex，代理会自动退出，调试端口随之消失。
- **可调**：玻璃底色、模糊（默认 0）、遮罩强度、深浅模式都可以用一条命令调整。

## 要求

- Windows 10/11 x64。
- **Microsoft Store 版 Codex 桌面版**（包名 `OpenAI.Codex`）。Codex CLI 和网页版不适用。
- **Node.js 22.12+**。
- **ffmpeg**（在 PATH 中，或用 `FFMPEG` 环境变量指定）。
- 可选：Wallpaper Engine（仅在你想直接从 WE 视频截帧时需要；图片壁纸不需要）。

## 安装

```powershell
git clone https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite.git D:\Apps\CodeX-Skin-Studio-lite
cd D:\Apps\CodeX-Skin-Studio-lite
```

不需要 `npm install`，项目没有第三方依赖。

## 快速开始

```powershell
# 1. 选一张壁纸：图片，或从视频里截一帧（秒）
node bin/codex-skin-lite.mjs set "D:\steam\benti\steamapps\workshop\content\431960\3373338973\你自己的视频.mp4" --at 5

# 2. 把桌面 Codex 图标换成 lite 启动入口（原快捷方式自动备份）
node bin/codex-skin-lite.mjs install

# 3. 双击桌面上的 Codex 图标
```

第一次 `set` 会同时：

1. 用 ffmpeg 导出 `data/wallpaper.jpg`（2560 宽）和 `data/wallpaper.inject.jpg`（1600 宽，注入用）；
2. 分析图片，生成配色并写入 `%USERPROFILE%\.codex\config.toml` 的 `[desktop]`；
3. 如果此时已有带调试端口的 Codex 在运行，立即刷新注入样式。

**原生配色需要重启 Codex 才会读取**；通过 `install` 后的桌面图标启动会自动带上调试端口并应用壁纸。

## 常用命令

```powershell
node bin/codex-skin-lite.mjs set <图片|视频> [--at 5] [--mode auto|light|dark]
                              [--glass 0.07] [--blur 0] [--scrim 0.38] [--port 9335]

node bin/codex-skin-lite.mjs tune [--glass 0.07] [--blur 0] [--scrim 0.38] [--mode light|dark]
node bin/codex-skin-lite.mjs launch [--port 9335] [--no-restart]
node bin/codex-skin-lite.mjs apply  [--port 9335]
node bin/codex-skin-lite.mjs status
node bin/codex-skin-lite.mjs install   [--port 9335]
node bin/codex-skin-lite.mjs uninstall [--purge]
```

| 参数 | 默认 | 含义 |
|---|---|---|
| `--glass` | `0.07` | 主区域和侧栏的底色不透明度。`0` = 完全透明，`1` = 完全不透明 |
| `--blur` | `0` | 毛玻璃半径。默认 0：**不模糊，只压暗背景** |
| `--scrim` | `0.38` | 壁纸上的遮罩强度。深色模式遮黑，浅色模式遮白。越大字越清楚、背景越暗 |
| `--mode` | `auto` | `auto` 按图片平均亮度选深/浅；也可以强制 `light` 或 `dark` |
| `--at` | `3` | 视频截帧时间（秒） |
| `--port` | `9335` | 本机 CDP 调试端口 |

想更清楚：`--scrim 0.5`；想更通透：`--scrim 0.25 --glass 0`。

`tune` 只改参数，不重新截帧；会立即刷新正在运行的 Codex 样式，代理会在 2 秒内重读状态。

## 工作原理

1. **截帧**：`ffmpeg -ss N -i video.mp4 -frames:v 1` → `data/wallpaper.jpg`。
2. **取色**：ffmpeg 把图片缩到 64×64 的原始 RGB，计算平均色/亮度/高饱和主色；据此决定深/浅模式，生成 Codex 原生的 `appearanceLightChromeTheme` / `appearanceDarkChromeTheme`。
3. **写原生主题**：只改 `~/.codex/config.toml` 的 `[desktop]` 段中 `appearanceTheme`、`appearanceLightChromeTheme`、`appearanceDarkChromeTheme` 三个键，其他配置原样保留；第一次修改前备份为 `config.toml.codex-lite-backup`。
4. **注入背景**：启动器用官方 `ChatGPT.exe` 加上 `--remote-debugging-address=127.0.0.1 --remote-debugging-port=9335 --user-data-dir=<官方 profile>` 启动；代理通过本机 CDP 向主窗口插入一小段 CSS：
   - 固定背景图（`body::before`）；
   - 压暗/提亮遮罩（`body::after`）；
   - 去掉 Codex 自带的顶部/底部渐隐和 `backing-*` 白底伪元素，避免出现黑条；
   - 主区域/侧栏只保留很淡的底色，默认不模糊。
5. **保持**：代理每 2 秒检查样式是否存在（Codex 重载页面后自动补回）；关闭 Codex 后自动退出。

## 关于“直接打开 Codex”

Codex 没有 DSH 那样的插件扩展点。要把图片放到 Web 渲染层背后，只能通过 Chromium 的调试接口；而调试接口要求进程**启动时**就带参数。

所以 lite 的做法是：

- 不改 Codex 安装包、不装 Electron 运行时、不常驻管理器；
- 桌面 `Codex` 图标改为调用一个**隐藏的 VBS 启动脚本**，它用官方 `ChatGPT.exe` 加上调试参数启动（图标/名称仍是 Codex，原快捷方式备份为 `Codex.lnk.codex-lite-backup`）；
- **官方开始菜单入口保持原样**：从那里打开的是未注入的 Codex，但原生配色仍然生效（因为配色写在 `config.toml` 里）。

如果你完全不想让快捷方式走参数：只用 `set` 而不运行 `install`，然后从官方入口启动——你会得到自动配色，但不会看到壁纸图片。

## 安全边界

- 调试端口只绑定 `127.0.0.1:9335`，其他电脑无法直接连接。
- CDP **没有认证**。只要带壁纸的 Codex 在运行，同机其他进程可以连接该端口，读取/操作该窗口，以渲染进程权限执行 JS。
- 端口随 Codex 进程退出而关闭；关闭 Codex 或退出受管实例即可结束暴露。
- 不要把端口转发、代理或隧道到其他机器；只在可信的个人设备上使用。
- `install` 会在桌面创建备份 `Codex.lnk.codex-lite-backup`；`uninstall` 会还原原始快捷方式。

## 已知限制

- 仅 Windows + Microsoft Store 版 Codex；不适用于 Codex CLI、网页版。
- 只支持静态图片，不播放视频、不渲染 Wallpaper Engine 的 Scene。要动态效果请用完整版 Skin Studio。
- Codex 的浏览器面板（内嵌网页）保持自身不透明背景，不参与壁纸。
- Codex 更新可能改变 DOM 类名/结构；本项目用 `[class*="backing-"]`、`[class*="footer-"][class*="shiftWithTranscript"]` 等宽松选择器，但极端情况下可能需要更新 `src/css.mjs`。
- 原生配色字段依赖 `config.toml`；如果 Codex 未来改了设置存储位置，需要同步调整 `src/codex-config.mjs`。
- 启动时会自动结束正在运行的普通 Codex 再以带参数方式重启（可用 `--no-restart` 禁止）；未保存的草稿请先保存。

## 卸载

```powershell
# 还原桌面 Codex 快捷方式，并停止代理；保留壁纸和设置
node bin/codex-skin-lite.mjs uninstall

# 同时删除 data/（壁纸、状态、启动脚本）
node bin/codex-skin-lite.mjs uninstall --purge
```

原生主题字段不会自动删除；如需完全恢复，编辑 `%USERPROFILE%\.codex\config.toml` 的 `[desktop]`，删掉 `appearanceTheme`、`appearanceLightChromeTheme`、`appearanceDarkChromeTheme` 三行（或用备份 `config.toml.codex-lite-backup` 覆盖）。

## 常见问题

**黑条 / 顶部一条黑带？**
早期版本会保留 Codex 的 `content-fade` 与 `footer` 渐隐层；当前版本已经在注入样式里禁用它们。如果更新 Codex 后又出现，请把 `src/css.mjs` 里对应的 `[class*="..."]` 选择器补全。

**背景太糊？**
lite 默认 `blur 0`，不糊。如果你之前用 `--blur` 调过，执行 `tune --blur 0`。

**文字看不清？**
提高 `--scrim`（例如 `0.5`），或降低 `--glass` 让底色更透明的同时用遮罩保证对比。

**端口被占用？**
`--port 9336` 换一个端口；桌面图标的启动参数由 `install` 生成，需要重新 `install --port 9336`。

**Codex 更新后没效果？**
先运行 `status` 看端口是否在监听；再 `apply` 看是否能找到主窗口；类名变化时按上文更新 `src/css.mjs`。

## 代码致敬 / Credits

本项目是在阅读和实际使用以下项目后，**独立重写**的极简实现；没有复制它们的源码。思路、字段命名和 README 组织方式明显受益于它们：

- **[Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio)**（作者 [Howltan-Neo](https://github.com/Howltan-Neo)，MIT）
  - 它证明了通过本机 CDP 给 Codex 注入界面样式、以及读取 Codex 原生 `appearance*ChromeTheme` 字段的可行性。
  - 它的 9 包源码部署、Store 版启动器、`%LOCALAPPDATA%` profile 处理，都是本项目“为什么还要启动参数”的参照。
  - 本项目把它的“视频/场景/管理器/库”大幅删减为“一张图 + 自动配色”，并重写了全部脚本。
- **[dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)**（作者 [elysia395](https://github.com/elysia395)，MIT）
  - 它把壁纸、暗化、玻璃和字体做成原生 DSH 插件，效果和可读性平衡得很好。
  - lite 的“背景压暗 + 白字清晰、不要毛玻璃”的视觉方向，以及调参思路（玻璃/遮罩/模糊/深浅）来自对它的使用和观察。
- **[Codex Dynamic Skin](https://github.com/CCDawn/Codex-Dynamic-Skin)**（CCDawn）
  - Skin Studio 的共享渲染器来自这个项目；lite 不使用实时场景渲染，但它是这条 Codex 皮肤工具链的上游基础。
- **21st.dev Base UI**
  - Skin Studio 的原生控件与组件组合参考；lite 没有管理器窗口，不直接使用，但在上游 README 致谢中出现。
- **OpenAI Codex** 桌面客户端及其公开的 `config.toml` / CDP 行为。
- 感谢所有愿意把自己折腾出来的皮肤工具开源的人。

本项目采用 [MIT License](LICENSE)。上述项目的许可证和版权归各自作者所有。

## 免责声明

本项目是非官方社区工具，不修改 Codex 安装包，也不代表 OpenAI 或 Wallpaper Engine 的立场。使用前请自行评估本机调试端口的安全边界；因使用本工具造成的任何数据损失、账号问题或兼容性问题，作者不承担责任。
