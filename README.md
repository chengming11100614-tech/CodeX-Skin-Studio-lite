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
- **DSH 风格玻璃**：侧栏和输入卡使用 `backdrop-filter: blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`，叠可读性底色、轻微高光和细边；玻璃颜色自动取自壁纸主色调（彩色，不是黑色）。对话正文区域保持清晰，仅整体压暗。
- **自动配色**：从图片取平均色与主色，生成 `accent / surface / ink / contrast`，并派生出 `glassTint`（玻璃色）与 `scrimTint`（遮罩色）。写入 Codex 自己的 `config.toml` 的 `[desktop]` 主题字段。**即使你用官方入口启动 Codex，这套配色也会生效**。
- **选壁纸即换色**：每次通过选择器或 `set` 换图，都会自动重新生成玻璃色、遮罩色和原生主题；侧栏/输入卡颜色立即更新，原生强调色在下次启动 Codex 时生效。也可用 `--tint #rrggbb` 手动指定玻璃色。
- **没有额外图标**：`install` 会把桌面的 `Codex.lnk` 改成指向一个隐藏启动脚本（图标、名称不变），点击它就直接进入带壁纸的 Codex。原快捷方式会备份。
- **壁纸选择器**：桌面新增“Codex 换壁纸”。默认列出可截取真实帧的**视频类**已下载 Wallpaper Engine 壁纸（workshop + 本地项目），用滑块选帧；场景/网页项目默认隐藏，勾选后才会显示（只能使用作者预览图）。**不加载、不应用任何 Wallpaper Engine 场景组件**，也不启动引擎。
- **省内存**：常驻只有一个很小的 Node 代理（实测约 45–50 MB 工作集）；没有视频/场景渲染器，也没有管理器窗口。ffmpeg/ffprobe 只在换壁纸时短暂运行。
- **用完即走**：关闭带壁纸的 Codex，代理会自动退出，调试端口随之消失。
- **可调**：玻璃不透明度（默认 0.68）、模糊（16px）、遮罩（0.32）、玻璃颜色（自动或手动）、深浅模式都可以用一条命令调整。

## 要求

- Windows 10/11 x64。
- **Microsoft Store 版 Codex 桌面版**（包名 `OpenAI.Codex`）。Codex CLI 和网页版不适用。
- **Node.js 22.12+**。
- **ffmpeg**（在 PATH 中，或用 `FFMPEG` 环境变量指定）。
- 可选：Wallpaper Engine（仅在使用自带的壁纸选择器时需要；也可以直接 `set` 一张图片或视频）。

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

**玻璃配色立即生效，原生主题（如原生强调色）需要重启 Codex 才会读取**；通过 `install` 后的桌面图标启动会自动带上调试端口并应用壁纸。

## 换壁纸：用“Codex 换壁纸”

`install` 会在桌面创建 **Codex 换壁纸**。双击它会打开一个本地选择器（默认浏览器），列出你**已下载的 Wallpaper Engine 壁纸**：

- 列表来自 Steam 库的 `steamapps\workshop\content\431960` 和 Wallpaper Engine 的 `projects` 目录，读取每个项目的 `project.json`（标题、类型、预览图）。
- 顶部搜索框按标题过滤。
- **默认只显示视频类**。场景/网页类需要 Wallpaper Engine 的场景渲染，lite 不渲染；勾选“显示场景/网页（仅预览图）”后才会列出它们。
- **视频类**：右侧出现时长和“选择帧”滑块（秒）。拖动即可实时预览这一帧，点击“应用为 Codex 壁纸”后就固定在这一帧。抽取的是**原始视频文件**的帧，不会叠加任何 Wallpaper Engine 组件（时钟、音频可视化、粒子、脚本等）。
- **场景 / 网页类（可选）**：没有可逐帧截取的视频文件。lite 只用项目自带的预览图（`preview.gif/jpg/png`）作为静态图片；不会运行场景、不会读取或应用其组件属性。预览图本身如果已包含作者录制的组件，或分辨率较低，lite 无法修复。
- 应用后：只保存图片并重算配色——**玻璃色 / 遮罩色跟着这张壁纸重新生成**。如果 Codex 正以带壁纸模式运行，侧栏和输入卡的颜色立即更新；原生主题写入 `config.toml`，在下次启动 Codex 时生效。**最终写入的只有图片和配色，不包含任何场景组件。**
- **不需要启动 Wallpaper Engine**；选择器只读取硬盘上的项目文件。视频帧由 ffmpeg 抽取。

如果列表为空：确认 Wallpaper Engine 已下载壁纸；或用环境变量 `WALLPAPER_ENGINE_DIR` 指向 WE 安装目录（例如 `D:\steam\...\common\wallpaper_engine`）。

选择器页面底部有“关闭选择器”按钮；关闭后本地 Node 服务会立即退出。页面只监听 `127.0.0.1` 的随机端口，并带有一次性令牌。

也可以直接运行：

```powershell
node bin/codex-skin-lite.mjs pick
```

## 内存占用

- **常驻**：只有一个 Agent 进程（带壁纸的 Codex 运行时存在）。启动参数含 `--max-old-space-size=64`；本机实测 Windows 工作集约 **45–50 MB**，私有内存约 57 MB。Codex 退出后，端口关闭 120 秒内自动退出。
- **换壁纸时**：短暂运行 ffmpeg/ffprobe 和选择器 Node 服务；选择器页面在浏览器中打开，浏览器标签的内存由浏览器自身管理，不属于 lite 常驻。
- **没有**：视频播放器、WebWallGL/场景渲染器、WPF 管理器、托盘程序、自动轮播服务。
- Codex 自身的进程和内存不算在 lite 内。完整版 Skin Studio 的渲染器+管理器通常按 GB 计。

## 常用命令

```powershell
node bin/codex-skin-lite.mjs set <图片|视频> [--at 5] [--mode auto|light|dark]
                              [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto] [--port 9335]

node bin/codex-skin-lite.mjs tune [--glass 0.68] [--blur 16] [--scrim 0.32] [--tint #rrggbb|auto] [--mode light|dark]
node bin/codex-skin-lite.mjs launch [--port 9335] [--no-restart]
node bin/codex-skin-lite.mjs apply  [--port 9335]
node bin/codex-skin-lite.mjs pick   [--no-open] [--port 0]
node bin/codex-skin-lite.mjs status
node bin/codex-skin-lite.mjs install   [--port 9335]
node bin/codex-skin-lite.mjs uninstall [--purge]
```

| 参数 | 默认 | 含义 |
|---|---|---|
| `--glass` | `0.68` | 侧栏/输入卡玻璃的不透明度（颜色来自壁纸主色或 `--tint`）。`0` = 完全透明，`1` = 完全不透明 |
| `--blur` | `16` | 毛玻璃半径（px）；`0` = 关闭模糊。玻璃配方里 `saturate(1.8) brightness(1.04) contrast(1.01)` 固定 |
| `--scrim` | `0.32` | 整页遮罩强度。遮罩色是壁纸色调的暗版（深色模式）或亮版（浅色模式），不是纯黑/纯白 |
| `--tint` | `auto` | 玻璃颜色。`auto` 跟随壁纸主色调；也可以给 `#rrggbb` 手动指定 |
| `--mode` | `auto` | `auto` 按图片平均亮度选深/浅；也可以强制 `light` 或 `dark` |
| `--at` | `3` | 视频截帧时间（秒） |
| `--port` | `9335` | 本机 CDP 调试端口 |

想更清楚：`--scrim 0.45` 或 `--glass 0.78`；想更通透：`--glass 0.45 --scrim 0.25`；想换玻璃颜色：`tune --tint "#3b6ea5"`；想回到自动取色：`tune --tint auto`。

`tune` 只改参数，不重新截帧；会立即刷新正在运行的 Codex 样式，代理会在 2 秒内重读状态。

## 工作原理

1. **截帧**：`ffmpeg -ss N -i video.mp4 -frames:v 1` → `data/wallpaper.jpg`。
2. **取色**：ffmpeg 把图片缩到 64×64 的原始 RGB，计算平均色/亮度/高饱和主色；据此决定深/浅模式，生成 Codex 原生的 `appearanceLightChromeTheme` / `appearanceDarkChromeTheme`，并派生出 `glassTint`（彩色玻璃）与 `scrimTint`（带色调的压暗）。
3. **写原生主题**：只改 `~/.codex/config.toml` 的 `[desktop]` 段中 `appearanceTheme`、`appearanceLightChromeTheme`、`appearanceDarkChromeTheme` 三个键，其他配置原样保留；第一次修改前备份为 `config.toml.codex-lite-backup`。
4. **注入背景**：启动器用官方 `ChatGPT.exe` 加上 `--remote-debugging-address=127.0.0.1 --remote-debugging-port=9335 --user-data-dir=<官方 profile>` 启动；代理通过本机 CDP 向主窗口插入一小段 CSS：
   - 固定背景图（`body::before`）；
   - 带壁纸色调的压暗遮罩（`body::after`）；
   - 去掉 Codex 自带的顶部/底部渐隐和 `backing-*` 白底伪元素，避免出现黑条；
   - 侧栏和输入卡用 `::before` 载体做 DSH 风格玻璃（`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`、彩色 tint、可读性底色、轻微高光与 1px 边缘），避免面板自身变成 `position:fixed` 后代的包含块；
   - 对话正文区域保持透明，只透出压暗后的清晰壁纸。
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
- 场景/网页类默认不显示，也不能像视频那样任意选帧；勾选后只能使用作者预览图，可能含作者录制的组件、分辨率也可能不够。
- lite 不加载、不应用 Wallpaper Engine 场景组件；它只处理图片和视频帧。
- “Codex 换壁纸”是本地网页选择器（默认浏览器打开），不是原生窗口；它的 Node 服务只在选择时运行。
- 选择器与截帧依赖 `ffmpeg` / `ffprobe`（两者随常见 ffmpeg 发行包一起提供）。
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
lite 现在默认使用 DSH 风格玻璃：`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`。如果觉得糊，执行 `tune --blur 8` 或 `tune --blur 0`。玻璃只有侧栏和输入卡使用，对话正文区域不模糊。

**文字看不清？**
提高 `--scrim`（例如 `0.45`）或 `--glass`（例如 `0.78`）；也可以 `tune --tint "#2a2a2a"` 把玻璃调暗。玻璃颜色默认跟随壁纸主色调。

**场景壁纸怎么选不了？**
lite 不渲染 Wallpaper Engine 场景，也不会加载/应用场景组件，所以默认只列视频类。如果只想用某个场景的静态预览图，勾选选择器里的“显示场景/网页（仅预览图）”——那不是逐帧，且可能包含作者录制的组件或分辨率较低。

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
  - lite 采用它的玻璃配方思路：`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`、可读性底色、轻微高光/细边，以及玻璃/遮罩/模糊/深浅的调参模型；这部分被应用到 Codex 的侧栏和输入卡。lite 不渲染场景，因此也不会加载它的场景组件。
- **[Codex Dynamic Skin](https://github.com/CCDawn/Codex-Dynamic-Skin)**（CCDawn）
  - Skin Studio 的共享渲染器来自这个项目；lite 不使用实时场景渲染，但它是这条 Codex 皮肤工具链的上游基础。
- **21st.dev Base UI**
  - Skin Studio 的原生控件与组件组合参考；lite 没有管理器窗口，不直接使用，但在上游 README 致谢中出现。
- **OpenAI Codex** 桌面客户端及其公开的 `config.toml` / CDP 行为。
- 感谢所有愿意把自己折腾出来的皮肤工具开源的人。

本项目采用 [MIT License](LICENSE)。上述项目的许可证和版权归各自作者所有。

## 免责声明

本项目是非官方社区工具，不修改 Codex 安装包，也不代表 OpenAI 或 Wallpaper Engine 的立场。使用前请自行评估本机调试端口的安全边界；因使用本工具造成的任何数据损失、账号问题或兼容性问题，作者不承担责任。
