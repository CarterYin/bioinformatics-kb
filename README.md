# 生物信息学知识库

在新设备上，**下载并双击 `index.html` 就能开始搜索**。页面约 3.5 MB，包含 202 条课程知识点、305 道考题、原版题库视图和 4 个计算工具。离线阅读无需安装 Python、Node.js 或登录账号。

| 想做什么 | 需要的文件 | 操作 |
| --- | --- | --- |
| 只查知识点和试题 | `index.html` | 下载文件后用浏览器打开 |
| 同时看课件原页 | `index.html` 和同级 `pages/` | 下载完整仓库并解压，再双击页面 |
| 在本机用 GPT 综合检索 | `index.html`、`serve.py`、Python 3.9+ 和已登录的兼容 Codex | 运行下方启动命令，使用自动打开的页面 |
| 修改数据或界面后重新构建 | `build.py`、`src/`、`data/` 和 Python 3.9+ | 在仓库根目录运行 `python3 build.py` |

单文件包含题干、关键词、采分点、参考答案、补充答法和题目自带的两张配图。额外的 `pages/` 存放 669 张课程预览，约 96 MB。缺少这些图片时仍可按课件名和页码核对出处。

## 第一次使用

在桌面浏览器中试搜“测序”，结果会随输入更新。点击知识点或考题可查看原文、相关条目和出处。用左栏筛选题型、来源和章节，点 **Aa** 可以设置字号和优先看采分点。收藏及阅读设置保存在当前浏览器中，设备、打开方式或端口变化时不会自动同步。

- **macOS** 可双击 `start.command`，或进入仓库运行 `python3 serve.py`。
- **Windows** 可双击 `start.cmd`，或运行 `py -3 serve.py`。
- **Linux** 可运行 `python3 serve.py`。

启动器只监听这台设备的 `127.0.0.1`。若浏览器未自动打开，复制终端打印的完整网址。每次重启都会生成新网址。按 Ctrl+C 停止服务。可以用 `--no-open` 关闭自动打开，或用 `--port 0` 自动选空闲端口。

### 综合检索与隐私

从文件直接打开时只有本地检索。运行启动器后，综合检索还需要本机可用的 Codex CLI、已登录的 ChatGPT 账号和网络。macOS 会优先寻找 ChatGPT 应用内的客户端，其他平台会在系统 PATH 中查找。也可在启动前将 `CODEX_BIN` 设置为可信可执行文件的绝对路径。Windows 需要 `codex.exe`。客户端需支持启动器使用的参数，版本不兼容时仍可双击页面离线查阅。

1. 点击搜索按钮旁的下箭头，选择 **综合检索**。例如输入“N50 和 L50 怎么计算”，回车后可点回答中的编号核对原文。
2. 默认自动模式下，浏览题库或试题时回车只查本地，其他时候回车进行综合检索。自动模式下也可用 ⌘ + 回车或 Ctrl + 回车主动综合检索。**Shift + 回车始终只查本地**。
3. 输入时只在本机匹配。综合检索会使用当前设备的 Codex 额度，发送查询、最多 3 条课程知识点和 2 道相关试题的文字节选，包括题干、采分点、答案和提示。不会附上图片、原始文件或完整资料库。

本仓库含课程材料和考试资料，建议使用**私有仓库**，按资料授权范围共享。`index.html` 已经内嵌完整题库，单独分享这个页面也会分享题库。请勿将本机登录状态、密钥或个人设置加入仓库。

## 让另一台设备快速拿到资料

只查资料时直接下载根目录的 `index.html` 即可。需要所有课件预览时可以下载仓库 ZIP 并解压，也可以用下面的命令克隆。将示例中的 `OWNER` 换成实际仓库所有者。私有仓库需要在目标设备上使用有权限的 GitHub 账号。

```sh
git clone --depth 1 https://github.com/OWNER/bioinformatics-kb.git
cd bioinformatics-kb
```

若只要根目录的页面和启动器，可在支持部分克隆的 Git 环境中选择精简克隆，先跳过大部分图片和源码。

```sh
git clone --depth 1 --filter=blob:none --sparse https://github.com/OWNER/bioinformatics-kb.git
cd bioinformatics-kb
```

| 后续需要 | 在精简克隆中运行 |
| --- | --- |
| 补齐课件预览 | `git sparse-checkout add pages` |
| 补齐源码、数据和测试 | `git sparse-checkout add src data tests` |
| 恢复全部文件 | `git sparse-checkout disable` |
| 更新到仓库最新版本 | `git pull --ff-only`，随后刷新页面。若启动器本身有更新，请重启服务 |

## 仓库结构

```text
bioinformatics-kb/
├── index.html                    已构建的离线入口
├── 知识点汇总.md                  按主题阅读，页码链接到 pages/
├── start.command / start.cmd     macOS 和 Windows 启动入口
├── serve.py                      可选的本机综合检索服务
├── build.py                      构建与一致性检查
├── data/
│   ├── knowledge.json            知识点、课件目录、页码和关联 ID
│   └── 生物信息学考场资料.html      原始题库，保留原文件字节
├── src/                          页面模板、搜索、阅读、计算工具和关联逻辑
├── pages/                        可选的课件图片，按文档编号和页码命名
└── tests/                        读者数据、服务接口和搜索回归测试
```

## 修改与重建

构建使用 Python 3.9+ 标准库，可断网进行。它从已经整理的知识点和原题库生成页面与 Markdown 汇总。课件预览是已准备好的输入。添加新课件时需先整理条目并提供相应截图，构建命令不会自动从原始 PPT 或 PDF 提取新资料。

- 修改知识点请编辑 `data/knowledge.json`。每条 `key` 保持唯一且稳定，`related` 和首页优先顺序 `featured` 使用这些 key。每个 `refs` 是文档编号、起始页和结束页的数组，页码从 1 起且包含两端。例如 `[6, 107, 108]` 对应 `pages/6-107.jpg` 和 `pages/6-108.jpg`。
- 更新考题请使用同格式的可信原始 HTML，保留 `window.EXAM_BANK_DATA`、题目 ID 和统计信息。构建时仅解析 JSON，打开原版视图时会执行原页面自己的脚本。
- 修改样式或搜索请编辑 `src/`。根目录的 `index.html` 和 `知识点汇总.md` 是生成文件。更新后连同源码一起提交，其他设备就能直接使用。
- 下列命令在仓库根目录执行。Windows 可把 `python3` 换成 `py -3`。

```sh
python3 build.py
python3 build.py --check
python3 build.py --check --full
python3 -I -B -m unittest discover -s tests
node tests/search.cjs
```

`--check` 只比较生成结果。加 `--full` 会检查引用页是否齐全、是否有多余图片及 JPEG 文件首尾。最后一条扩展测试需要 Node.js 18+，无需安装 npm 包。其余步骤不用 Node.js。测试不提交 GPT 请求。

## 首次推送

若本地已有 Git 提交且还没有远程仓库，可在确认账号和共享范围后，从仓库根目录选择一种方式。先用 `git status` 和 `git remote -v` 核对位置。若已有远程地址，直接使用对应的远程配置。

以下命令使用已登录的 GitHub CLI 创建私有仓库并推送当前分支。

```sh
gh repo create bioinformatics-kb --private --source=. --remote=origin --push
```

若已有空的私有仓库，请在下面的命令中填写实际地址。

```sh
git remote add origin https://github.com/OWNER/bioinformatics-kb.git
git push -u origin main
```

如果拿到的是 ZIP，解压后没有 Git 历史。仅在需要从 ZIP 创建一个全新仓库时，先运行 `git init -b main`，核对目录后运行 `git add .` 和 `git commit -m "导入生物信息学知识库"`。
