# CodeX-Skin-Studio-lite

把一张静态壁纸放进 Codex 桌面版的聊天界面背后，并自动让 Codex 的界面配色跟随壁纸。

这是 [Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio) 的**极简分支**：不播放壁纸视频、不常驻实时场景、不扫描整个壁纸库、不常驻管理器窗口。最终写入 Codex 的永远是一张图，但更换壁纸时可以从视频里选帧，也可以临时运行场景或网页，让你挑一个状态截成图片。

> 非 OpenAI 官方项目，与 OpenAI、Wallpaper Engine、Codex Skin Studio 均无隶属关系。

## 它和完整版有什么不同

| | Codex Skin Studio | CodeX-Skin-Studio-lite |
|---|---|---|
| 壁纸 | 视频 / 实时 Scene / Web / 图片 / 播单 | **单张静态图片**（视频帧、场景暂停帧或网页截取帧；可选启动时预设轮换） |
| 场景渲染 | WebWallGL 实时渲染并常驻 | **仅在选择器里临时用 WebWallGL 预览，截取成图；不写入 Codex** |
| 管理器 | WPF 管理器窗口 + 托盘 + 自动轮播 | **无界面 CLI + 选择器内的可选播放器面板**（无常驻管理器） |
| 配色 | 每张壁纸单独保存 | **按图片自动生成一套**（写入 Codex 原生主题） |
| 体积 | 安装包约 137 MB | **纯脚本，无 npm 依赖**；内嵌 WebWallGL（MIT）单文件用于临时预览 |
| 启动 | 独立管理器 / “带壁纸启动”快捷方式 | **替换桌面 Codex 图标**（原图标自动备份） |
| 依赖 | 安装包内置运行时 | Node.js 22+、ffmpeg/ffprobe；实时预览需要 Chrome 或 Edge |

## 特性

- **清爽的蓝白界面**：选择器使用浅色蓝白配色、圆角卡片和自适应间距；窄窗口自动变成上下布局，滚动时“应用为 Codex 壁纸”操作栏保持可见；壁纸列表可按类型或按标题排序，并可按标题搜索、显示当前数量。
- **静态画面即可**：给一个 MP4/WebM 或任意 JPG/PNG，选一个时间点；也可以在场景选择器里暂停后截取，或在网页壁纸里挑一个状态截取。
- **同一来源保存多张预设**：同一个视频可以在不同时间点各存一张（例如第一帧一张、第三秒一张），同一场景可以在不同下拉选项下各截一张（例如早、中、晚或天气）。视频还有“仅保存当前帧为预设”按钮，可以先收集多帧而**不切换当前壁纸**；每张独立保存，标题自动带时间或选项标签，在“播放器”里一起勾选即可按顺序循环。图像内容不同才会新增预设；同一张图调整缩放、位置或左右反转只会更新原预设。
- **左右反转**：除了缩放和位置，还可以把壁纸水平镜像；“水平位置”仍按屏幕上的视觉左右解释，镜像状态随预设保存。
- **DSH 风格玻璃**：侧栏和输入卡使用 `backdrop-filter: blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`，叠可读性底色、轻微高光和细边；玻璃颜色自动取自壁纸主色调（彩色，不是黑色）。对话正文区域保持清晰，仅整体压暗。
- **自动配色**：从图片取平均色与主色，生成 `accent / surface / ink / contrast`，并派生出 `glassTint`（玻璃色）与 `scrimTint`（遮罩色）。写入 Codex 自己的 `config.toml` 的 `[desktop]` 主题字段。**即使你用官方入口启动 Codex，这套配色也会生效**。
- **选壁纸即换色**：每次通过选择器或 `set` 换图，都会自动重新生成玻璃色、遮罩色和原生主题；侧栏/输入卡颜色立即更新，原生强调色在下次启动 Codex 时生效。也可用 `--tint #rrggbb` 手动指定玻璃色。
- **没有额外图标**：`install` 会把桌面的 `Codex.lnk` 改成指向一个隐藏启动脚本（图标、名称不变），点击它就直接进入带壁纸的 Codex。原快捷方式会备份。
- **壁纸选择器**：桌面新增“Codex 换壁纸”。它会在一个独立的 Edge/Chrome 小窗口里打开，列出已下载的 Wallpaper Engine 壁纸（workshop + 本地项目），可按标题搜索。视频用滑块选帧；场景点“实时运行”后由 WebWallGL 在**选择器窗口内**临时渲染，可读取项目的场景下拉选项（如早/中/晚、天气等），隐藏日期/时钟/署名等文字图层，并默认自动隐藏播放器、音频条/频谱、专辑/唱片、时钟/日期等组件图层（可在实时栏取消勾选保留）；SceneScript 默认关闭，需要脚本驱动的选项/动画时可在实时预览里勾选；粒子、场景音频和布尔用户属性仍关闭；截取由渲染器直接按**场景原生分辨率**输出（如 3840×2160，而不是选择器窗口的 1600×900）。网页类也可实时运行/交互后按预览的 2 倍像素截取当前画面（网页本身不能真正暂停，截取会定格那一瞬）。**最终写入 Codex 的始终只有一张图片，不会在 Codex 里加载或应用 Wallpaper Engine 组件，也不会启动 Wallpaper Engine 引擎**。“使用预览图”始终作为兜底。
- **按 Codex 窗口缩放与定位壁纸**：挑好视频帧、场景截取画面或预览图后，选择器会显示一个与当前 Codex 窗口同比例的预览框，下方把 **缩放**、**水平位置**、**垂直位置** 并列为同等参数，并提供“左右反转”。缩放 100% 会把整张壁纸完整适配窗口，最低可缩到 10%（留出更多余量），也可放大到 300% 再裁切；位置按百分比保存，在 Codex 中使用 `background-position`。默认 100% 显示全貌；点“填满窗口”可恢复铺满裁切。缩放、位置和左右反转都会保存进预设；反转后位置仍以屏幕上的视觉左右为准（0% 仍是画面左侧、100% 仍是右侧）。预览里的侧栏和输入卡只是大致遮挡示意，可以关闭。
- **可选壁纸播放器**：每次截取/应用的结果都会自动保存为预设（完整图片、配色、缩放、位置、左右反转和玻璃参数）。同一视频的不同取帧、同一场景的不同选项组合会分别形成独立预设，可在播放器里一起加入循环；标题会自动带秒数或选项标签以便区分。在“Codex 换壁纸”侧栏顶部的“播放器”里勾选列表、调整顺序并启用后，每次通过带壁纸的桌面图标重新启动 Codex 时，会轮换到列表中下一张还没播放过的预设；全部播完后从头循环。默认关闭，关闭时就是固定单张模式。
- **更多页面、多个窗口一起换肤**：侧栏、输入卡、对话正文之外，资料空间、Dot 聊天页、插件、代码审查等页面也会透出壁纸。样式在应用 `Renderer-*` 根、`[data-theme]` 作用域及各根节点全局覆盖 surface/background CSS 变量，并把 Dot 自己的根容器 `messaging-root`、`thread-pane`（CSS 模块里写死的不透明浅色底）单独设为透明；Dot 的消息气泡仍使用壁纸色调半透明底。额外的 Codex 窗口/分离窗口同样注入样式。
- **输入栏去干扰**：关闭输入卡里的循环加载 shimmer、键盘导航时的环形高亮动画，以及输入卡范围内的所有循环 CSS 动画，避免毛玻璃上出现像进度条一样闪烁的线。
- **省内存**：常驻只有一个很小的 Node 代理（实测约 45–55 MB 工作集，窗口越多或注入的 2.5K CSS 图越大时略增）；没有常驻视频/场景渲染器，也没有管理器窗口。实时预览时才临时启动 Edge/Chrome 窗口并在其中加载 WebWallGL；关闭选择器后不保留。ffmpeg/ffprobe 只在换壁纸时短暂运行。
- **用完即走**：关闭带壁纸的 Codex，代理会自动退出，调试端口随之消失。
- **可调**：玻璃不透明度（默认 0.68）、模糊（16px）、遮罩（0.32）、玻璃颜色（自动或手动）、深浅模式都可以用一条命令调整。

## 要求

- Windows 10/11 x64。
- **Microsoft Store 版 Codex 桌面版**（包名 `OpenAI.Codex`）。Codex CLI 和网页版不适用。
- **Node.js 22.12+**。
- **ffmpeg 和 ffprobe**（在 PATH 中，或分别用 `FFMPEG` / `FFPROBE` 环境变量指定）。
- 可选：Wallpaper Engine 安装（仅在使用自带的壁纸选择器读取已下载项目时需要；也可以直接 `set` 一张图片或视频）。
- 可选：Chrome 或 Edge（实时预览和网页截取使用临时受管窗口及调试端口；找不到时会退回默认浏览器打开，此时网页实时截取不可用，场景和预览图仍可用）。

## 安装

### 手动下载 / 克隆

把**完整仓库**下载到一个固定的目录，例如 `D:\Apps\CodeX-Skin-Studio-lite`，不要只下载单个文件。浏览器里可以在 GitHub 页面选 **Code → Download ZIP**，或者用 Git：

```powershell
git clone https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite.git D:\Apps\CodeX-Skin-Studio-lite
cd D:\Apps\CodeX-Skin-Studio-lite
```

不需要 `npm install`，项目没有第三方依赖。先按上面的“要求”准备好 Node.js、ffmpeg/ffprobe 和 Microsoft Store 版 Codex，然后在该目录运行一次：

```powershell
node bin\codex-skin-lite.mjs install
```

这条命令会构建桌面上的两个入口：

- **Codex 换壁纸**：我们引擎的壁纸选择器，桌面新建 `Codex 换壁纸.lnk`。
- **Codex**：把桌面原来的 Codex 快捷方式改成带壁纸的新启动方式（通过 `wscript.exe` 隐藏运行 `data\launch.vbs`）；如果原来已有快捷方式，会先备份为 `Codex.lnk.codex-lite-backup`。

用 `node bin\codex-skin-lite.mjs status` 检查 `shortcut`、`pickerShortcut`、`launcher` 和 `codexExe`。首次使用先双击“Codex 换壁纸”，选一张壁纸并点“应用为 Codex 壁纸”，之后完全退出 Codex，再从桌面 Codex 图标启动；如果 Codex 正在运行，请先保存工作（新启动器会重启它）。安装后不要移动项目目录或卸载安装时使用的 Node，移动后重新运行 `install`。

<a id="agent-install"></a>
### 交给 Agent 安装

把下面整段指令交给 Windows 上的 AI Agent：

<details>
<summary><strong>展开 Agent 安装指令（复制给 Agent）</strong></summary>

```text
请在我的 Windows 电脑上安装 CodeX-Skin-Studio-lite，项目地址：
https://github.com/chengming11100614-tech/CodeX-Skin-Studio-lite

先确认是 Windows 10/11 x64，并检查 Microsoft Store 版 Codex（OpenAI.Codex）、Node.js 22.12+，以及 PATH 里的 ffmpeg 和 ffprobe；缺少时告诉我具体缺什么。
把完整仓库下载到一个固定目录（例如 D:\Apps\CodeX-Skin-Studio-lite；可用 git clone，或下载 ZIP 解压，安装后不要移动或删除它）。如果该目录已经是此项目，用 git pull 更新。

进入项目目录后运行：
node bin\codex-skin-lite.mjs install

它会同时构建两个桌面入口：
1. “Codex 换壁纸”：我们引擎的壁纸选择器；
2. “Codex”：改为带壁纸的新启动方式（原桌面快捷方式备份为 Codex.lnk.codex-lite-backup）。
请不要再手动覆盖其他桌面快捷方式。随后运行：
node bin\codex-skin-lite.mjs status
确认 shortcut、pickerShortcut、launcher 和 codexExe 存在且可用，并检查 shortcutBackup 是否生成；告诉我安装目录与检查结果。

不要关闭、重启或强制结束我正在工作的 Codex 或其他应用。
最后提醒我：先打开“Codex 换壁纸”选一张壁纸并点“应用为 Codex 壁纸”，再完全退出 Codex、从桌面 Codex 图标启动，带壁纸模式才会生效。
```

</details>

## 快速开始

```powershell
# 1. 选一张壁纸：图片，或从视频里截一帧（秒）
node bin/codex-skin-lite.mjs set "D:\steam\benti\steamapps\workshop\content\431960\3373338973\你自己的视频.mp4" --at 5 --zoom 100

# 2. 构建桌面入口：Codex 换壁纸 + 带壁纸启动的 Codex（原快捷方式自动备份）
node bin/codex-skin-lite.mjs install

# 3. 双击桌面上的 Codex 图标
```

第一次 `set` 会同时：

1. 用 ffmpeg 导出 `data/wallpaper.jpg`（最长保留至 8192 宽，不放大）和 `data/wallpaper.inject.jpg`（2560 宽，注入用，不放大）；
2. 分析图片，生成配色并写入 `%USERPROFILE%\.codex\config.toml` 的 `[desktop]`；
3. 如果此时已有带调试端口的 Codex 在运行，立即刷新注入样式；
4. 把这个画面保存为一个预设（`data/presets/`），供可选的壁纸播放器使用。

**玻璃配色立即生效，原生主题（如原生强调色）需要重启 Codex 才会读取**；通过 `install` 后的桌面图标启动会自动带上调试端口并应用壁纸。

## 换壁纸：用“Codex 换壁纸”

`install` 会在桌面创建 **Codex 换壁纸**。双击它会启动本地选择器；选择器在一个**独立的 Chrome/Edge 窗口**里打开（使用临时浏览器配置，不占用你日常浏览器的标签页），列出你**已下载的 Wallpaper Engine 壁纸**：

- 列表来自 Steam 库的 `steamapps\workshop\content\431960` 和 Wallpaper Engine 的 `projects` 目录，读取每个项目的 `project.json`（标题、类型、预览图）。
- 顶部搜索框按标题过滤；视频、场景、网页和其他项目都会直接列出。
- **视频类**：右侧出现时长和“选择帧”滑块（秒）。拖动即可实时预览这一帧，点击“应用为 Codex 壁纸”后就固定在这一帧；这一帧会保存为独立预设，标题带秒数，例如《Hatsune Miku · 1.0 秒》。也可以点“仅保存当前帧为预设”：只收集这一帧，不切换当前壁纸，适合先存很多帧再一起加入播放器；之后应用同一帧会复用这个预设。再选另一时间保存/应用，就会得到另一张预设，互不覆盖。抽取的是**原始视频文件**的帧，不会叠加任何 Wallpaper Engine 组件（时钟、音频可视化、粒子、脚本等）。
- **场景类**：点“实时运行”，选择器内嵌的 WebWallGL 会加载场景（不需要启动 Wallpaper Engine）。等画面到达想要的状态后，可以点“暂停”，再点“截取当前画面”。预览默认关闭 SceneScript、粒子、场景音频和所有布尔用户属性，并隐藏全部文字图层（日期、时钟、署名、水印等）；同时按图层名和已知播放器/音频/唱片素材自动隐藏播放器、音频条/频谱、专辑/唱片框及日期/时钟等组件图层，需要保留时可取消实时控制栏的“隐藏播放器/UI组件”；需要脚本驱动的场景选项或动画时，可在实时控制栏勾选“运行 SceneScript”后重新运行。截取由 WebWallGL 直接按**场景原生分辨率**渲染单帧（如 3840×2160），不受选择器窗口或屏幕大小影响。如果场景加载失败，可点“使用预览图”兜底。
- **场景选项（含早/中/晚）**：选中场景后，画面下方会出现该项目的下拉属性（读取自 `project.json` 的 combo 选项），例如时段、天气、风格、背景等。修改选项后，需要重新实时运行并截取，或者直接在运行中修改等待画面更新；同一场景的不同选项组合可分别截取并保存为独立预设，标题会带选项标签。依赖 SceneScript 的选项请勾选“运行 SceneScript”。如果某个场景的早中晚变化是脚本按电脑时钟自动绘制、项目没有提供对应下拉属性，选择器不会凭空产生时段选项；可先用实时运行等待或使用预览图。
- **网页类**：点“实时运行”会在另一个本地端口的沙箱 iframe 里运行项目本身，可点击、拖动、等待动画。网页项目不能真正“暂停”，点击“截取当前画面”会把当前状态按预览区域的 2 倍像素（例如预览为 1045×587 时输出 2090×1174）定格成图片。部分网页壁纸依赖 iCUE、Wallpaper Engine 的浏览器环境或外部 API，可能空白或卡住；如果实时运行/截取失败，请用“使用预览图”。
- **使用预览图**：任何场景/网页项目都可以显式改用作者预览图（可能在录制时包含组件、分辨率较低）。
- **在 Codex 窗口预览里缩放和定位**：选定视频帧、场景截取画面或预览图后，页面下方出现“在 Codex 窗口中的缩放与位置”预览框。它会读取当前 Codex 窗口的宽高和大致侧栏/输入卡位置（仅通过本机调试端口只读查询；Codex 未开启调试端口时使用默认 16:10 比例）。下方“缩放”滑杆默认 100%（完整显示壁纸），最低可缩到 10%，放大超过 100% 后可拖动壁纸或用“水平位置/垂直位置”调整裁切；“适应窗口”回到 100%，“填满窗口”按当前 Codex 窗口铺满，“回到居中”恢复 50%/50%；“左右反转”可把壁纸水平镜像。取消“显示界面遮挡”可只看纯壁纸。缩放、位置、左右反转和图片一起保存，并立即注入正在运行的 Codex。
- **自动预设与播放器**：每次应用壁纸都会把结果保存为预设；场景/网页每次截取当前画面时也会立即保存预设，即使还没应用。视频的不同帧、场景的不同选项会因为生成的图片不同而各自形成预设；标题会自动附带秒数或选项标签。点侧栏顶部的“播放器”可勾选播放列表、调整顺序、启用启动时轮换，或把任一预设“设为当前”。详见“壁纸播放器（可选）”。
- 应用后：只保存**一张图片、缩放/位置和配色**——**玻璃色 / 遮罩色跟着这张壁纸重新生成**。如果 Codex 正以带壁纸模式运行，侧栏、输入卡以及壁纸缩放/位置立即更新；原生主题写入 `config.toml`，在下次启动 Codex 时生效。**最终写入的只有图片、缩放/位置和配色，不包含任何场景组件，也不会让场景继续在 Codex 里运行。**
- **不需要启动 Wallpaper Engine**。视频帧由 ffmpeg 抽取；场景预览由内嵌的 WebWallGL 在选择器窗口中临时渲染；网页项目也只在这个窗口里运行。

如果列表为空：确认 Wallpaper Engine 已下载壁纸；或用环境变量 `WALLPAPER_ENGINE_DIR` 指向 WE 安装目录（例如 `D:\steam\...\common\wallpaper_engine`）。

选择器页面底部有“关闭选择器”按钮；关闭后选择器的 Node 服务、独立浏览器窗口和临时调试端口都会退出。选择器只监听 `127.0.0.1` 的随机端口，并使用一次性令牌；网页截取使用的浏览器调试端口也只在本机开放，且只有在选择器窗口存在时才会启动。找不到 Chrome/Edge 时会退回默认浏览器打开：场景仍可实时预览并原生分辨率截取，网页实时截取不可用，视频帧/预览图仍可用。

也可以直接运行：

```powershell
node bin/codex-skin-lite.mjs pick
```

## 壁纸播放器（可选）

选择器侧栏顶部的“播放器”是一个可选的启动轮换器，默认关闭；关闭时就是普通的单张壁纸模式。

- **预设**：每次通过 `set` 或选择器“应用为 Codex 壁纸”时，程序会把当前图片（全尺寸 + 2.5K CSS 图）、配色、玻璃/模糊/遮罩参数、缩放、位置、左右反转和标题保存为 `data/presets/<id>/` 下的预设。场景/网页每次“截取当前画面”也会立即保存一个预设，即使还没应用；之后对同一画面点应用会用最终缩放和位置写回这个预设。同一张图片（按全尺寸图的 SHA-256）再次保存会更新原预设，不产生重复条目；左右反转属于同一张预设的显示参数，不单独新建预设。
- **同一视频多帧 / 同一场景多时段**：视频在不同秒数保存或应用，会各自保存为独立预设，标题例如《Hatsune Miku · 1.0 秒》和《Hatsune Miku · 3.0 秒》；可以用“仅保存当前帧为预设”先收集多帧而不切换当前壁纸。场景在不同选项组合下截取，也会各自保存为独立预设，标题附带选项标签（如《某个场景 · 傍晚》）。在播放器里把需要的预设都勾选，列表顺序就是循环顺序。例如列表为“第 1 帧 → 第 3 帧”，每次重新启动 Codex 就依次切换，播完后再回到第 1 帧。
- **列表与启用**：点“播放器”打开面板，勾选预设、用 ↑/↓ 调整顺序，再勾选“启动 Codex 时自动轮换”。面板里的“设为当前”可以把任一预设作为单张壁纸应用；列表顺序就是播放顺序。
- **启动时轮换**：每次通过带壁纸的桌面 Codex 图标（或 `launch`）**真正启动一个新的 Codex** 时，会从列表中取下一张还没播放过的预设作为壁纸；全部播完后从列表头开始循环。Codex 已经运行时再次运行 `launch`/点图标只会刷新样式，不会推进进度。轮换进度写在 `data/state.json` 的 `player.played`，可在播放器面板点“重置播放进度”。
- **不需要重新截取**：轮换只是在启动前把预设里的图片副本和配置写回当前壁纸，不重新运行 ffmpeg、WebWallGL 或场景渲染器，也不增加常驻进程。
- **单张模式**：播放器开关独立于单张应用；启用后，手动应用一张壁纸不会关闭播放器，下一次启动仍会按列表轮换。想固定使用当前这一张，取消“启动 Codex 时自动轮换”即可。
- **启动入口**：从官方开始菜单直接打开 Codex 时不会经过 lite 启动器，因此也不会轮换（原生配色仍然生效）。要使用播放器，请用带壁纸的桌面 Codex 图标或 `launch`。
- **预设磁盘占用**：预设存放在 `data/presets/`，包含全尺寸图和 2.5K CSS 图；可在播放器面板删除，`uninstall --purge` 也会一并清理。

## 内存占用

- **常驻**：只有一个 Agent 进程（带壁纸的 Codex 运行时存在）。启动参数含 `--max-old-space-size=64`；本机实测 Windows 工作集约 **45–55 MB**（随打开的 Codex 窗口数量略增），私有内存约 57 MB。Codex 退出后，端口关闭 120 秒内自动退出。
- **换壁纸时**：短暂运行 ffmpeg/ffprobe、选择器 Node 服务，以及一个独立的 Chrome/Edge 选择器窗口。WebWallGL 只在这个窗口中加载；关闭选择器后不保留。浏览器窗口的内存属于浏览器，不计入常驻代理。
- **没有**：常驻视频播放器、常驻 WebWallGL/场景渲染器、WPF 管理器、托盘程序、定时轮播服务；Wallpaper Engine 本身也不会被启动。壁纸播放器只在启动 Codex 前短暂复制一个预设并写入状态/原生主题。
- Codex 自身的进程和内存不算在 lite 内。完整版 Skin Studio 的渲染器+管理器通常按 GB 计。

## 常用命令

```powershell
node bin/codex-skin-lite.mjs set <图片|视频> [--at 5] [--mode auto|light|dark] [--flip-x]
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

| 参数 | 默认 | 含义 |
|---|---|---|
| `--glass` | `0.68` | 侧栏/输入卡玻璃的不透明度（颜色来自壁纸主色或 `--tint`）。`0` = 完全透明，`1` = 完全不透明 |
| `--blur` | `16` | 毛玻璃半径（px）；`0` = 关闭模糊。玻璃配方里 `saturate(1.8) brightness(1.04) contrast(1.01)` 固定 |
| `--scrim` | `0.32` | 整页遮罩强度。遮罩色是壁纸色调的暗版（深色模式）或亮版（浅色模式），不是纯黑/纯白 |
| `--tint` | `auto` | 玻璃颜色。`auto` 跟随壁纸主色调；也可以给 `#rrggbb` 手动指定 |
| `--mode` | `auto` | `auto` 按图片平均亮度选深/浅；也可以强制 `light` 或 `dark` |
| `--pan-x` | `50` | 壁纸水平位置（0=最左，50=居中，100=最右），与预览框的水平滑杆一致。`set` 不指定时回到 50；`tune` 不指定时保留当前值 |
| `--pan-y` | `50` | 壁纸垂直位置（0=最上，50=居中，100=最下），与预览框的垂直滑杆一致 |
| `--zoom` | `100` | 壁纸缩放，100=整张完整适配窗口（默认）；范围 10–300，低于 100 继续缩小、高于 100 放大裁切。`set` 不指定时回到 100；`tune` 不指定时保留当前值 |
| `--flip-x` | 关 | 水平左右反转。`set --flip-x` 启用；`tune --flip-x` 启用、`tune --flip-x false` 关闭；不指定时保留当前值（`set` 默认关闭）。反转后“水平位置”仍按屏幕视觉左右解释 |
| `--at` | `3` | 视频截帧时间（秒） |
| `--port` | `9335` | 本机 CDP 调试端口 |

想更清楚：`--scrim 0.45` 或 `--glass 0.78`；想更通透：`--glass 0.45 --scrim 0.25`；想换玻璃颜色：`tune --tint "#3b6ea5"`；想回到自动取色：`tune --tint auto`。想缩小壁纸：`tune --zoom 60`；想只挪位置：`tune --pan-x 35 --pan-y 60`；想左右镜像：`tune --flip-x`，取消镜像：`tune --flip-x false`。默认 `100` 已完整显示整张壁纸。

`tune` 只改参数，不重新截帧；会立即刷新正在运行的 Codex 样式，代理会在 2 秒内重读状态。

壁纸播放器没有额外的启动参数；在“Codex 换壁纸”侧栏顶部的“播放器”里设置列表和开关。每次 `set`/应用都会自动保存预设，`status` 会输出 `presets`、`activePreset` 和 `player` 摘要。

## 工作原理

1. **截帧**：`ffmpeg -ss N -i video.mp4 -frames:v 1` → `data/wallpaper.jpg`。
2. **取色**：ffmpeg 把图片缩到 64×64 的原始 RGB，计算平均色/亮度/高饱和主色；据此决定深/浅模式，生成 Codex 原生的 `appearanceLightChromeTheme` / `appearanceDarkChromeTheme`，并派生出 `glassTint`（彩色玻璃）与 `scrimTint`（带色调的压暗）。
3. **写原生主题**：只改 `~/.codex/config.toml` 的 `[desktop]` 段中 `appearanceTheme`、`appearanceLightChromeTheme`、`appearanceDarkChromeTheme` 三个键，其他配置原样保留；第一次修改前备份为 `config.toml.codex-lite-backup`。
4. **播放器轮换（可选）**：播放器启用时，启动器在启动新的 Codex 前从列表里取下一张未播放的预设，把它的图片副本复制为当前壁纸，并写回状态、缩放、位置、左右反转、玻璃参数和原生主题；列表全部播完后从头循环。视频帧和场景选项组合各存各的预设；预设是快照，不需要重新截帧或渲染。
5. **注入背景**：启动器用官方 `ChatGPT.exe` 加上 `--remote-debugging-address=127.0.0.1 --remote-debugging-port=9335 --user-data-dir=<官方 profile>` 启动；代理通过本机 CDP 向所有 Codex 应用窗口（主窗口、分离聊天窗口、其他应用视图）插入一小段 CSS：
   - 固定背景图（`body::before`）：100% 时 `background-size: contain` 显示整张壁纸；其他缩放值按窗口尺寸和保存的图片宽高比计算，再用 `background-position` 应用 `panX/panY` 百分比；左右反转时给背景层加 `scaleX(-1)`，并把 `background-position` 的 X 反相，保证位置仍以屏幕视觉左右为准；
   - 带壁纸色调的压暗遮罩（`body::after`）；
   - 去掉 Codex 自带的顶部/底部渐隐和 `backing-*` 白底伪元素，避免出现黑条；
   - 侧栏和输入卡用 `::before` 载体做 DSH 风格玻璃（`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`、彩色 tint、可读性底色、轻微高光与 1px 边缘），避免面板自身变成 `position:fixed` 后代的包含块；
   - 对话正文区域保持透明，只透出压暗后的清晰壁纸；
   - 在应用各根节点（`:root`、`html`、`body`、`#root`、应用 `Renderer-*` 根、`[data-theme]` 作用域及应用外壳各层）全局覆盖 surface/background CSS 变量，并补充 Dot 消息气泡等变量；Dot 聊天组件实际使用的 `bg-surface`、`bg-background-primary`、`bg-background-dot-message` 等背景工具类也直接覆盖，不再只作用于 `[data-app-shell-main-surface]`；Dot 自己的根容器（`messaging-root`、`thread-pane`，不是变量驱动而是 CSS 模块里写死的不透明浅色底）也单独改为透明；
   - 关闭输入卡内的循环 CSS 动画、Codex 的加载 shimmer 和键盘导航环形高亮动画，去掉输入栏上像进度条一样闪烁的线。
6. **保持**：代理约每 1.5–2 秒检查所有应用窗口的样式是否存在（新开窗口、Codex 重载页面后自动补回）；关闭 Codex 后自动退出。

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
- 选择器的实时预览会启动一个使用临时浏览器 profile 的 Chrome/Edge 窗口，并开启一个随机本机调试端口用于网页截取；场景的原生分辨率截取由 WebWallGL 在选择器页面内完成，再通过选择器的一次性令牌接口保存，不依赖 CDP 截屏。关闭选择器后该窗口和端口会结束。网页项目运行在另一个本地源/sandbox iframe 中，无法读取选择器页面的令牌；场景预览默认不运行 SceneScript。选择场景时会在本地从 `scene.pkg`/`scene.json` 读取图层元数据，用来识别已知播放器/音频/唱片素材并清理；这些文件不会上传。勾选“运行 SceneScript”后，场景脚本会在选择器页面的同源场景 iframe 中运行，只对可信的本地场景项目启用。

## 已知限制

- 仅 Windows + Microsoft Store 版 Codex；不适用于 Codex CLI、网页版。
- 最终写入 Codex 的始终是一张静态图片；不播放视频，不在 Codex 里运行场景或网页。要持续动态效果请用完整版 Skin Studio。壁纸播放器也只是在启动 Codex 时切换另一张静态预设，不按时间定时换图。
- 壁纸播放器只在通过带壁纸的桌面图标或 `launch` **新启动** Codex 时轮换一次；从官方开始菜单入口打开 Codex 不会轮换。轮换发生在启动新 Codex 之前，如果 Codex 随后启动失败，播放进度可能已经推进了一张。
- 场景/网页预览依赖项目本身：有的场景需要 Wallpaper Engine 的额外资源或 WebGL 特性，有的网页项目依赖 iCUE、外部登录或特定浏览器 API，可能空白、报错或很慢。失败时请用“使用预览图”；那张图可能包含作者录制的组件，分辨率也可能较低。
- 场景预览默认关闭 SceneScript；可在实时预览里手动启用。场景选项会读取项目显式提供的下拉（combo）属性并传给 WebWallGL，修改后需要重新运行/截取。粒子、场景音频和布尔用户属性仍关闭，所有文字图层都会隐藏。播放器/UI 组件按图层名和已知媒体素材自动清理，自定义命名或需要游戏引擎渲染的组件可能无法完全识别，可在实时栏取消“隐藏播放器/UI组件”保留它们。如果日期、时钟或文字已经烘焙进图片/视频贴图，或由 SceneScript 直接用贴图绘制，就无法移除；没有对应下拉属性的自动时段变化（例如作者脚本按电脑时钟切换）不会被凭空提供时段选项。最终写入 Codex 的仍然只有截取出的图片，不包含可运行组件。
- 实时预览和网页截取使用独立的 Chrome/Edge 窗口；找不到时会退化为默认浏览器打开，此时场景仍可原生分辨率截取，但网页实时截取不可用。选择器打开期间会额外占用一个浏览器窗口。
- 网页本身不能真正暂停；截取的是你点击按钮那一刻的画面。
- “Codex 换壁纸”是本地选择器（独立 Chromium 窗口），不是原生窗口；它的 Node 服务只在选择时运行。
- 资料空间、Dot 聊天页等页面的半透明样式依赖 Codex 当前使用的 CSS 变量名；Codex 大版本更新后可能需要同步调整 `src/css.mjs`。
- 选择器与截帧依赖 `ffmpeg` / `ffprobe`（两者随常见 ffmpeg 发行包一起提供）。
- 缩放以“整张适配窗口”为 100%：100% 显示全貌，低于 100% 四周留空余，高于 100% 放大裁切。缩放值依赖应用壁纸时 ffprobe 读到的图片宽高比；窗口变化后会按同一比例相对适配尺寸缩放，不会固定为某个像素大小。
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

**场景/网页壁纸怎么用？**
在选择器里选中项目，点“实时运行”，等画面出来后选择想要的状态。场景可以点“暂停”再“截取当前画面”，会按场景原生分辨率输出，并自动隐藏日期/时钟/文字层及播放器/UI组件（后者可在实时栏取消勾选保留）；网页不能真正暂停，截取会按预览的 2 倍像素定格当前画面。场景画面下方的“场景选项”会列出项目提供的下拉选项（如早/中/晚、天气等），选择后重新运行并截取即可；依赖脚本的选项勾选“运行 SceneScript”。应用后写入 Codex 的只是那张图片，Codex 里不会运行动态场景或网页。如果实时运行失败、太慢或结果不对，点“使用预览图”（预览图不会应用当前场景选项）。截取/选帧完成后，可在“在 Codex 窗口中的缩放与位置”预览框里调缩放、拖壁纸、调位置滑杆或勾选“左右反转”，再点应用。

**壁纸播放器怎么用？**
先把你希望轮换的壁纸逐张选出来：场景/网页每次“截取当前画面”就会立即保存预设；视频帧或预览图在点“应用为 Codex 壁纸”时保存。同一个视频选不同秒数各应用一次，就会有多个带秒数标题的预设；同一个场景换不同“场景选项”各截取一次，就会有多个带选项标签的预设，彼此不会覆盖。点选择器侧栏顶部“播放器”，勾选这些预设、用 ↑/↓ 排序，再勾选“启动 Codex 时自动轮换”。之后每次通过带壁纸的桌面 Codex 图标重新启动 Codex，就会依次换成下一张还没播放过的预设，全部播完后从头循环。关闭这个开关就回到固定单张模式。同一画面重新应用（例如调整缩放、位置、左右反转或玻璃）只会更新原来的预设，不产生重复项。

**同一个视频想保存很多帧，同时放进播放器轮换？**
选这个视频后，拖动“选择帧”到第一处时间点，点“仅保存当前帧为预设”即可只收集这一帧而不切换当前壁纸；再选第三处时间点同样保存，会得到另一个带秒数的独立预设，互不覆盖。也可以改用“应用为 Codex 壁纸”（每次应用同样会保存独立预设，但会切换当前壁纸）。之后打开“播放器”，把这些预设都勾选并调整顺序，再启用“启动 Codex 时自动轮换”，以后每次重新启动 Codex 就会按列表依次切换，播完从头循环。同一张图只调缩放、位置或左右反转仍是更新同一个预设。

**场景里的早/中/晚怎么选？**
在“Codex 换壁纸”里选中场景，画面下方的“场景选项”会列出该项目提供的下拉属性（读取自 `project.json` 的 combo 选项），其中就包括作者提供的早/中/晚、天气等。选择后点“实时运行”（运行中也可直接切换），等画面更新后暂停并“截取当前画面”；每个选项组合都可以各截一张，成为独立预设并带选项标签。依赖 SceneScript 的选项先勾选实时控制栏里的“运行 SceneScript”。如果某个场景只按电脑时钟自动变化、项目没有提供下拉选项，选择界面不会自动生成时段；这种情况请等场景运行到相应时段或使用预览图。

**场景里的音乐播放器、音频条、唱片/专辑框还留着，怎么去掉？**
场景实时运行和截取时会自动隐藏：全部文字和日期/时钟文字；图层名包含 `player`/播放器/音乐、音量、进度、`visualizer`/频谱、`album`/`vinyl`/唱片/专辑、`Track_*_Button`、`clock`/日期/组件、`controller`/`button`/`panel` 等的画面层与分组；以及已知 Wallpaper Engine 播放器/音频条/唱片素材包（workshop 2499516781、2652493753、2978738836）生成的图层（包括边框、圆角框等）。实时控制栏的“隐藏播放器/UI组件”默认勾选；如果场景本身是音乐主题、你想保留这些组件，取消勾选后重新运行再截取。清理依据是图层名和已知素材包，使用自定义命名或封装在其它素材/脚本里的组件可能仍会留下。

**壁纸太大或位置不合适，想缩放或挪一挪？**
在“Codex 换壁纸”里选中项目，等视频帧、场景截取或预览图显示后，在“在 Codex 窗口中的缩放与位置”预览框里用“缩放”滑杆调整：**100% 会完整显示整张壁纸**，默认就是 100%；最低可缩到 10%，如果还想更小（给界面留出更多余量）可以继续往左拖。放大超过 100% 后，可拖动壁纸或用“水平位置/垂直位置”滑杆选择裁切，“填满窗口”会按当前 Codex 窗口比例铺满，“适应窗口”回到 100%；勾选“左右反转”可水平镜像，位置仍按屏幕视觉左右解释。点“应用为 Codex 壁纸”即可保存并立即生效。已经应用的壁纸也可以用命令行调整：`tune --zoom 60`（最小 10，最大 300）、`tune --pan-x 35 --pan-y 60`（`50` 表示居中，`0` 是左/上，`100` 是右/下）、`tune --flip-x` / `tune --flip-x false`。缩放、位置和左右反转都会随预设保存；位置按窗口尺寸百分比保存，调整 Codex 窗口大小后仍按同一锚点裁切。

**CORSAIR Collection / Corsair-O-Tron 等网页项目为什么会空白？**
这类自带网页壁纸依赖 iCUE 或 Wallpaper Engine 提供的浏览器 API，离开这些环境就可能报错或卡住。选择器会检测到脚本错误或截取超时并提示失败，此时请使用项目预览图，或换一个不依赖硬件驱动的网页壁纸。

**输入框里还有闪线？**
当前版本已关闭输入卡内所有循环 CSS 动画、Codex 的加载 shimmer 和键盘导航的环形高亮动画。如果 Codex 更新后再次出现，请提供截图/短视频，并检查 `src/css.mjs` 里的输入动画禁用规则。

**资料空间 / Dot 等页面还是黑底或白底？**
当前版本会把所有 Codex 应用窗口纳入注入，并在 `:root`、`html`、`body`、`#root`、应用 `Renderer-*` 根、`[data-theme]` 作用域和应用外壳各层全局覆盖 surface/background 变量；Dot 的消息页根容器 `messaging-root` / `thread-pane` 还被直接设为透明，所以不在 `data-app-shell-main-surface` 里的 Dot 聊天页也能透出壁纸。如果某些面板仍是不透明黑/白底，通常是 Codex 新版本换了变量/类名，或该内容位于独立的内嵌浏览器面板中；前者可按 `src/css.mjs` 的同类规则追加，后者不支持壁纸透出。

**端口被占用？**
`--port 9336` 换一个端口；桌面图标的启动参数由 `install` 生成，需要重新 `install --port 9336`。

**Codex 更新后没效果？**
先运行 `status` 看端口是否在监听；再 `apply` 看是否能找到主窗口；类名变化时按上文更新 `src/css.mjs`。

## 代码致敬 / Credits

本项目是在阅读和实际使用以下项目后，**独立重写**的极简实现；除 MIT 许可的 WebWallGL 被原样内嵌/引用外，没有复制它们的源码。思路、字段命名和 README 组织方式明显受益于它们：

- **[WebWallGL](https://github.com/oneincase/webwallgl)**（作者 [oneincase](https://github.com/oneincase)，MIT）
  - 浏览器中的 Wallpaper Engine 场景渲染器。项目在 `vendor/webwallgl/` 中原样内嵌了 `webwallgl.global.min.js` 和它的 MIT 许可证，只用于选择器的场景实时预览与截取。
  - 它让 lite 可以在不启动 Wallpaper Engine 的情况下选择场景状态，再把一帧图片写入 Codex；常驻代理和 Codex 本身不会加载这个渲染器。
- **[Codex Skin Studio](https://github.com/Howltan-Neo/Codex-Skin-Studio)**（作者 [Howltan-Neo](https://github.com/Howltan-Neo)，MIT）
  - 它证明了通过本机 CDP 给 Codex 注入界面样式、以及读取 Codex 原生 `appearance*ChromeTheme` 字段的可行性。
  - 它的 9 包源码部署、Store 版启动器、`%LOCALAPPDATA%` profile 处理，都是本项目“为什么还要启动参数”的参照。
  - 本项目把它的“视频/场景/管理器/库”大幅删减为“选择时临时取一张图 + 自动配色”，并重写了全部脚本。
- **[dsh-wallpaper-engine](https://github.com/elysia395/dsh-wallpaper-engine)**（作者 [elysia395](https://github.com/elysia395)，MIT）
  - 它把壁纸、暗化、玻璃和字体做成原生 DSH 插件，效果和可读性平衡得很好。
  - lite 采用它的玻璃配方思路：`blur(16px) saturate(1.8) brightness(1.04) contrast(1.01)`、可读性底色、轻微高光/细边，以及玻璃/遮罩/模糊/深浅的调参模型；这部分被应用到 Codex 的侧栏、输入卡和其他页面表面。
  - 选择器里的场景实时预览使用 WebWallGL 的 `createScene` / `httpSource` / 暂停与释放接口，并通过其运行时链接调用编辑器控件的单帧原生分辨率输出与文字图层可见性；DSH 插件的渲染适配代码是理解这些 API 的参考，但 lite 的加载页、文字层关闭和截取流程是为了本项目另写的，也不包含 DSH 的运行时集成代码。
- **[Codex Dynamic Skin](https://github.com/CCDawn/Codex-Dynamic-Skin)**（CCDawn）
  - Skin Studio 的共享渲染器来自这个项目；lite 通过 WebWallGL 获得选择阶段的场景预览，最终仍只保存静态图片。它是这条 Codex 皮肤工具链的上游基础。
- **21st.dev Base UI**
  - Skin Studio 的原生控件与组件组合参考；lite 没有管理器窗口，不直接使用，但在上游 README 致谢中出现。
- **OpenAI Codex** 桌面客户端及其公开的 `config.toml` / CDP 行为。
- 感谢所有愿意把自己折腾出来的皮肤工具开源的人。

本项目采用 [MIT License](LICENSE)；内嵌的 WebWallGL 同样采用 MIT License，许可证原文在 [vendor/webwallgl/LICENSE](vendor/webwallgl/LICENSE)。上述其他项目的许可证和版权归各自作者所有。

## 免责声明

本项目是非官方社区工具，不修改 Codex 安装包，也不代表 OpenAI 或 Wallpaper Engine 的立场。使用前请自行评估本机调试端口的安全边界；因使用本工具造成的任何数据损失、账号问题或兼容性问题，作者不承担责任。
