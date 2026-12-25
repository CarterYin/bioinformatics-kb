# 生物信息学知识库

两个版本共用 **202 条课程知识点、305 道考题和 669 张课件预览**。首次使用建议下载主版本 ZIP，解压即可查阅，无需构建。

| 版本 | 完整包 · 约 86 MB | 离线单页 · 约 3.3 MB |
| --- | --- | --- |
| [主版本 v1.0.0](https://github.com/CarterYin/bioinformatics-kb/releases/tag/main-v1.0.0) | [**下载主版本 ZIP**](https://github.com/CarterYin/bioinformatics-kb/releases/download/main-v1.0.0/bioinformatics-kb-main-v1.0.0.zip) | [下载主版本 HTML](https://github.com/CarterYin/bioinformatics-kb/releases/download/main-v1.0.0/bioinformatics-kb-main-v1.0.0.html) |
| [个人版 v1.0.0](https://github.com/CarterYin/bioinformatics-kb/releases/tag/personal-v1.0.0) | [**下载个人版 ZIP**](https://github.com/CarterYin/bioinformatics-kb/releases/download/personal-v1.0.0/bioinformatics-kb-personal-v1.0.0.zip) | [下载个人版 HTML](https://github.com/CarterYin/bioinformatics-kb/releases/download/personal-v1.0.0/bioinformatics-kb-personal-v1.0.0.html) |

**ZIP** 包含课件预览和本机启动器。**HTML** 下载后用浏览器打开，可搜索知识点和考题、使用计算工具。单页保留课件名称和页码，查看课件原图或使用联网问答需要完整包。

> **使用声明**　仅在考试规则允许时查阅离线资料。两版的联网问答均使用 Codex，仅供复习，考试期间请勿使用。

[在线查看知识点汇总](知识点汇总.md) · [所有发布记录](https://github.com/CarterYin/bioinformatics-kb/releases)

## 解压后打开哪个文件

| 版本 | 离线查阅 | 联网复习 |
| --- | --- | --- |
| 主版本 | 双击 `index.html` | macOS 双击 `start.command`，Windows 双击 `start.cmd`。可在搜索框下方选择模型，点击「问 Codex」提问。 |
| 个人版 | 双击 `知识库.html` | macOS 双击 `启动知识库.command`。点击「深度检索」右侧的箭头选择模型，选择后列表自动收起。 |

两版均可在解压目录中运行 `python3 serve.py --quick`（Windows 可用 `py -3 serve.py --quick`）。启动器需要 Python 3.9 或更新版本。只有检测到已登录的兼容 Codex 客户端，页面才会显示提问入口。输入文字和普通回车始终只查本机。

在 macOS 上使用主版本时，可双击 `install-mac.command` 创建桌面快捷方式。若下载的脚本没有执行权限，可在解压目录运行 `/bin/sh install-mac.command`。移动文件夹后，请先移走旧快捷方式，再重新运行安装脚本。

下图和后续操作说明以主版本为例。[查看个人版操作说明](https://github.com/CarterYin/bioinformatics-kb/releases/tag/personal-v1.0.0)

![输入 N50 后，左侧按资料和题型筛选，中间显示知识点与试题，右侧展示计算图和相关考题](docs/search.png)

## 从一道题开始

1. **检索**　输入「测序」或 `GWAS`，列表会随输入更新。可直接粘贴题干，也可以用空格组合关键词，例如 `N50 L50`。
2. **筛选**　点击结果上方的「知识点」或「考题」缩小范围。题库可按来源、题型和章节组合筛选，包含往年真题、老师划重点、历年题库整理和衍生题。
3. **阅读**　在知识点下方打开相关考题，查看采分点、参考答案、补充答法和考场提示。点 **Aa** 调整字号、开启深色模式或优先看采分点。点书签收藏当前条目。
4. **计算**　打开右上角「计算工具」，选择 N50 / L50、混淆矩阵、等位基因频率或 RNA 自由能。可以修改示例并复制计算步骤。
5. **核对**　点击「课件出处」打开预览，左右方向键切换引用页，点图片放大。左下角「打开原版题库」可查看原始排版。

收藏和阅读设置保存在当前浏览器。换设备、浏览器或打开地址后，这些设置不会通过 GitHub 自动同步。

## 在搜索框里使用 Codex

复习时，在当前设备上用 ChatGPT 账号登录兼容的 Codex，再打开知识库。已经打开页面时，登录后点「重新检测」即可，无需重启。检测只检查本机客户端和登录状态，不会发送问题或消耗提问额度。实际提问需要联网和可用的账号额度。

| 操作 | 结果 |
| --- | --- |
| 输入关键词、按回车或点「搜索」 | 始终只查本地资料，即使已连接 Codex 也一样。 |
| 点「问 Codex」或按 `⌘ + Enter`（Windows / Linux 用 `Ctrl + Enter`） | 同时检索课程知识点和考场资料，在当前页面显示回答。点击引用编号可以核对原文。 |
| 阅读条目时点「让 Codex 讲解」 | 自动填入当前知识点标题或考题题干并提问。 |

**示例**　输入「N50 和 L50 怎么计算」。按回车查看匹配的知识点和考题。点「问 Codex」可结合知识点和试题中的算例讲解。

### 从列表选择模型

1. 点击搜索框下方的 **模型** 按钮，打开当前设备上的模型列表。
2. 点击想用的模型。按钮会显示你的选择，此时不会发送问题。
3. 输入问题，点 **问 Codex** 或按 `⌘ + Enter`（Windows / Linux 用 `Ctrl + Enter`）发送。点击条目中的 **让 Codex 讲解** 也会使用这个模型。

列表来自本机客户端缓存的可见模型。登录或更换账号后可点「刷新列表」。指定的模型不可用时，页面会提示重新选择，不会擅自换模型。切换后再次提问即可对比回答。不同模型的结果分开缓存，选择保存在当前浏览器和本机地址下。

默认选项为 **自动选择**，也可以随时切回。只有在这个选项下，知识库才会按以下规则匹配模型。

| 问题示例 | 自动选择方式 |
| --- | --- |
| 「什么是测序」「解释 GWAS」 | 优先使用适合快速回答的模型 |
| 「N50 和 L50 怎么计算」「比较两种组装方法」或较长的题干 | 优先使用适合推理和分析的模型 |

选择过程在本地完成，不会单独发送问题让模型分类。多个模型符合时优先采用客户端排名靠前的模型。没有可用列表时沿用客户端默认模型。如果客户端明确拒绝使用选中的模型，知识库会用默认模型重试一次。登录失效、额度不足或网络超时不会触发换模型重试。

**发送范围**　仅在主动提问时，将问题、最多 3 条知识点和 2 道考题的相关文字节选交给本机 Codex。节选可能包含题干、采分点、答案和提示。程序不会自动附上整库、课件文件或图片。回答可能有误，请按编号核对原文。

### 常见问题

- **看不到「问 Codex」**　确认通过启动器打开、网络可用并已用 ChatGPT 账号登录 Codex。只有本机客户端确认登录后才会显示提问按钮，每次发起新请求前都会再次验证。直接双击 HTML 时只查本地。
- **找不到客户端**　macOS 会优先查找 ChatGPT 应用内置的 Codex，也会查找系统 PATH。可在启动前将环境变量 `CODEX_BIN` 设为可信可执行文件的绝对路径。Windows 需要 `codex.exe`。每台设备单独登录，仓库不包含账号凭据。
- **如何关闭**　重复打开会复用同一知识库的本机服务。所有页面关闭或转到后台后，本机服务连续 30 分钟无访问会自动退出。点页面上的「关闭服务」可立即停止，其他标签页也会断开。要恢复连接，重新打开桌面入口即可。
- **浏览器没有自动打开**　在知识库目录运行 `python3 serve.py`（Windows 用 `py -3 serve.py`），复制终端显示的完整地址到浏览器。服务只监听 `127.0.0.1`，请勿分享这个地址。手动启动的服务用 `Ctrl + C` 关闭。
- **课件图片无法打开**　确认已完整解压，并保留同级的 `pages/` 文件夹。

## 用 Git 获取和更新主版本

**完整克隆**适合需要查看课件预览或修改源码的用户。

```sh
git clone --depth 1 https://github.com/CarterYin/bioinformatics-kb.git
cd bioinformatics-kb
```

**精简克隆**先取根目录的页面和启动器，适合希望节省下载量的用户。

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/CarterYin/bioinformatics-kb.git
cd bioinformatics-kb
```

| 后续操作 | 命令 |
| --- | --- |
| 补齐课件预览 | `git sparse-checkout add pages` |
| 补齐源码、数据和测试 | `git sparse-checkout add src data tests` |
| 恢复完整检出 | `git sparse-checkout disable` |
| 更新到最新版本 | `git pull --ff-only` |

更新后刷新页面。若启动器有变动，请关闭服务并重新打开知识库。通过网页下载的用户可重新下载并解压。

## 源码与构建

| 路径 | 用途 |
| --- | --- |
| `index.html`、`知识点汇总.md` | 可直接使用的构建产物 |
| `data/knowledge.json` | 课程条目、主题、课件目录、页码和关联 ID |
| `data/生物信息学考场资料.html` | 保留原始字节的题库文件 |
| `src/` | 页面模板、样式、搜索、计算器和关联逻辑 |
| `pages/` | 按文档编号和页码命名的课件预览 |
| `build.py`、`serve.py` | 离线构建脚本和可选的本机服务 |
| `tests/` | 数据、服务接口和搜索回归测试 |

从完整仓库或已补齐源码的精简仓库运行下列命令。构建仅使用 Python 标准库，可以断网完成。Windows 可将 `python3` 换为 `py -3`。

```sh
python3 build.py
python3 build.py --check
python3 -I -B -m unittest discover -s tests
```

如已下载 `pages/`，可用 `python3 build.py --check --full` 检查课件预览是否齐全。安装 Node.js 18+ 后还可运行 `node tests/search.cjs` 验证检索，无需安装 npm 包。测试不会调用 GPT。

### 更新内容

- 编辑 `data/knowledge.json` 时，保持每条知识点的 `key` 唯一且稳定。`related` 和首页优先顺序 `featured` 使用这些标识。每个 `refs` 区间包含文档编号、起始页和结束页。例如 `[6, 107, 108]` 对应 `pages/6-107.jpg` 和 `pages/6-108.jpg`。
- 构建从已整理的知识点和题库生成页面。新增 PPT 或 PDF 时，需先整理条目并准备对应的预览图。
- 更新题库时请使用可信、格式兼容的 HTML，保留 `window.EXAM_BANK_DATA`、题目 ID 和统计信息。构建时只解析 JSON，打开原版视图时会运行原页面脚本。
- 修改数据或 `src/` 后重新运行构建，并将生成的 `index.html` 和 `知识点汇总.md` 与源文件一起提交。
