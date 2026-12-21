# DiffBrew

**你的模型会调用工具，也能改对文件吗？** DiffBrew 用 OpenCode 和 Ollama 实测本地模型。每轮都新建一个临时目录，只允许改动三行文件中的一行，随后逐行核对实际结果。测试默认留在本机。

```diff
-status=pending
+status=ready
```

[English](README.md) · [在 SudoCafe 查看复测案例](https://sudocafe.com/t/topic/54) · [安装与启动](#安装与启动)

> DiffBrew 原名 Orbit Check。v0.4.0 下载包和命令仍使用旧名，历史报告可以继续导入。

[中文官网](https://ethannn0o0.github.io/orbit-check/?lang=zh) · [下载最新版](https://github.com/ethannn0o0/orbit-check/releases/latest) · [全球兼容库](https://ethannn0o0.github.io/orbit-check-registry/) · [讨论区](https://github.com/ethannn0o0/orbit-check/discussions)

[逐模型复测](https://ethannn0o0.github.io/orbit-check/?lang=zh#results)覆盖同一台 Windows 电脑的 14 个模型版本与 42 次文件编辑。v0.4.0 离线包内置全部 14 个版本，可在桌面端手动同步兼容库。欢迎用 Linux、macOS 或第二台 Windows 电脑[复测 Llama 3.1 8B](https://ethannn0o0.github.io/orbit-check/?model=llama3.1%3A8b&lang=zh#retest)，三次原始编辑均缺少目标行。

[首轮社区复测讨论](https://github.com/ethannn0o0/orbit-check/discussions/1) · [无需模型的 Mac 和 Linux 入门任务](https://github.com/ethannn0o0/orbit-check/issues/2)

同一台电脑用 [Windows 0.4.0 解压包](docs/retests/windows-0.4.0.json)又测了一组，原生调用通过，文件编辑三轮均为 F03。两组共六次编辑均缺少目标行。新一组单独保存，不计入原有 14 份数据。欢迎分享其他机器的结果。

[English](README.md) · [实测记录与测试协议](RESULTS.md) · [MIT 许可](LICENSE)

## 安装与启动

[官网下载中心](https://ethannn0o0.github.io/orbit-check/?lang=zh#download) · [v0.4.0 发行版与校验值](https://github.com/ethannn0o0/orbit-check/releases/tag/v0.4.0)

六个平台包内置 Node.js 24.24.0 和许可文件。浏览报告无需预装开发环境。请使用可信来源。项目未进行应用签名或 Apple 公证，请保留操作系统的安全保护。

- Windows x64 / ARM64 选择对应 ZIP，右键全部解压，双击 `Start Orbit Check.cmd`。使用时保留窗口。若浏览器未打开，复制控制台显示的本机地址。
- Mac 和 Linux 用户可在空目录下载并检查发行版的 `install.sh`，对照发布页核对 SHA-256。执行 `sh install.sh --start` 自动选择架构、校验安装包并在用户目录安装。Linux 需要 glibc。下次用 `"$HOME/.local/bin/orbit-check"` 启动，无需 sudo。卸载命令为 `sh install.sh --uninstall`，保留个人数据库。
- 也可在解压的 Mac 或 Linux 目录执行 `./orbit-check` 免安装运行。离线安装可用 `sh install.sh --archive 路径.tar.gz`。
- 打开「本机检测」会检查本机 Ollama、原生 OpenCode 2.x 和模型。实际运行需要这些依赖，不会自动拉取模型。请只运行可信程序。首次社区复测可选 Llama 3.1 8B，先确认本机摘要。
- 下方 CLI 命令中的 `node bin/orbit-check.mjs` 在 Windows 解压目录换成 `.\orbit-check.cmd`，在 Mac 和 Linux 解压目录换成 `./orbit-check`。

## 从源码打开图形工作台

需要 Node.js 22.14 或更新的稳定版本。Windows 双击 `Start-Orbit-Check.cmd`。其他平台可在源码目录执行 `npm start`。无需安装 npm 依赖。用左下角的电源按钮退出。关闭页面后启动器也会在空闲约三分钟时退出。仅监听本机回环端口。

1. **全球兼容库**内置 14 个模型在同一台开发机上的 42 轮实测。按模型、显卡、版本、错误码、记录编号或 `#主题编号` 搜索。勾选 2 至 3 份报告并排比较。绿色表示直接通过，黄色表示出错后恢复，红色表示未通过。详情按相同标签和摘要前缀汇总，支持分环境查看。
2. **本机检测**按已有编辑成绩和显存余量对本地模型排序。选择 1、3 或 5 轮。显存提示来自模型文件大小与首块可识别的 NVIDIA 显卡，上下文和其他资源还需要空间。检测历史只列出本工作台写入的实测。
3. **论坛联动**可搜索讨论、粘贴主题链接或编号、复制中英文草稿。默认连接 GitHub Discussions，也可用 `--forum https://talk.example.org` 指定自己的 Discourse。不代发。勾选附带 JSON 后，其他人可直接把整段 Markdown 粘贴到「数据同步」导入并复测。硬件字段默认不分享。
4. **数据同步**支持预览后导入旧版 `report.json` 和批量数据包，去重后保存在本机。点击「同步已审核数据」可主动拉取公共数据。初始 14 份报告均为单机实测。启动时加 `--offline` 可以关闭同步和链接导入。

## 贡献自己的真实结果

用图形工作台完成测试后，进入「数据同步」预览投稿。也可在[公共数据库](https://ethannn0o0.github.io/orbit-check-registry/)点击「贡献实测」，选择单份 JSON。先核对模型标签、版本、时间和可选硬件信息。确认是自己的结果并同意按 MIT 许可分享后，复制到 GitHub 议题，由本人确认提交。**议题和 GitHub 署名在提交时即公开。** 维护者审核后才收录进正式数据库。

可以在「导入」粘贴[示例报告地址](https://ethannn0o0.github.io/orbit-check-registry/r/ac3ad349f7cce796e3bc9eb5/)，预览后导入并复测。草稿附上已收录报告的永久链接。论坛话题发布后，粘贴讨论地址即可关联相同测试环境。

数据库默认在 `%USERPROFILE%\.orbit-check\desktop.sqlite`。使用 `node bin/desktop.mjs --open --lang zh --db my-tests.sqlite --empty` 可打开单独的空白库。`--empty` 仅跳过内置数据导入，已有数据会保留。参见 [社区数据库和论坛联动](COMMUNITY.md)。

## Windows 便携版

如果源码目录旁有可信的 `.orbit-lab`，图形启动器会在列出模型和实际检测时临时启动独立的 Ollama。结束后关闭该服务。没有该目录时会连接自己安装的本机 Ollama。保留的 `Run-Orbit-CLI.cmd` 使用便携环境单独测试一次 Qwen3.5 4B。

使用便携命令行后，在 `reports` 里打开时间最新的目录。用浏览器打开 `index.html` 看结果，`report.json` 可供程序读取，`reply.md` 是按当前语言生成的回帖草稿。不会自动发帖。运行时、模型和个人配置均不在源码包内。

更换便携版模型时，在源码目录执行以下命令。

```powershell
node bin/portable.mjs "..\.orbit-lab" "qwen2.5-coder:1.5b"
```

便携运行目录需有 `runtime/ollama.exe` 及官方配套库、`oc/opencode.exe` 和已有模型的 `models/`。请勿分享该目录，其中包含运行时创建的本地身份文件。

## 使用自己安装的运行环境

需要 Node.js 22.14 以上、已运行的本机 [Ollama](https://docs.ollama.com/windows) 与原生 [OpenCode 2.x](https://github.com/anomalyco/opencode/releases)。当前实测环境为 Windows x64、Node 26.13.1、Ollama 0.40.25、OpenCode 2.6.6。未验证其他系统。请先用 `opencode --version` 核对版本，1.x 的配置和权限格式不同。

在解压后的源码目录里直接运行，无需安装 npm 依赖。

```powershell
node bin/orbit-check.mjs list --lang zh
node bin/orbit-check.mjs doctor -m qwen3.5:4b --lang zh
node bin/orbit-check.mjs run -m qwen3.5:4b --repeat 3 --lang zh --out first-run
```

- `list` 列出本地模型。用实际标签替换示例。工具不自动下载模型。
- `doctor` 只查模型元数据和临时 OpenCode 列表，不请求生成。列表来自专用配置，不能据此判断你平时用的客户端配置是否正常。
- `run` 先做一次 Ollama 原生工具调用，再按次数执行真正的 OpenCode 文件编辑。两条调用路径不同，结果分开给出。
- `--opencode "D:\tools\opencode.exe"` 指定已信任的原生程序。`--port 19287` 切换本机端口，默认 11434。不读取 OLLAMA_HOST，不支持远程地址。
- `--repeat` 允许 1 至 10 次。`--timeout` 设置单次推理超时，默认 180 秒，最高 900 秒。超时会提前停止。
- `--json` 在终端输出 JSON。`--out` 写入全新目录，父目录需存在，已有结果不会被覆盖。未指定时只输出到终端。
- 退出码 0 表示全部通过，1 表示至少一个环节失败，2 表示参数或程序错误，130 表示收到终止请求。

## 怎样读结果

| 代码 | 含义与下一步 |
| --- | --- |
| PASS | 对应环节通过。文件实测通过时，磁盘内容和成功工具事件均已核对 |
| RECOVERED | 工具出现过报错，最后改对。保留这份结果，换全新会话再测 |
| OLL_IO / MISSING | 检查本地服务、端口与模型名 |
| OC_VERSION / OC_CONFIG / OC_LIST | 检查原生客户端版本、系统托管策略以及独立配置能否生效 |
| NO_TOOLS / TOOL_TEXT / TOOL_ARGS | 模型没有声明工具支持、未返回结构化调用，或函数与参数不符 |
| F01 / F02 / F03 | 文件未变、发生额外改动，或目标值不符 |
| OC_EVENTS | 缺少成功读取或编辑的证据，不能仅凭文件内容判定通过 |

原生请求与文件编辑使用同一本地模型。每次编辑启动新的 OpenCode 独立会话，仅允许对练习文件读取与编辑。调用不使用个人代码仓库。客户端将上下文上限设为 65,536，便携启动器也为自有服务指定相同值。标准 CLI 不改变外部 Ollama 的运行参数。

临时配置与工具权限无法替代操作系统级隔离。只使用可信依赖和模型，在独立开发机上测试。由管理员部署的全局策略和外部程序自身的联网行为不在本工具控制范围。测试会使用硬件资源，并可能影响已有推理服务的模型缓存。不要在承载业务的主机上试跑。

报告不保存原始模型输出、日志、机器名、凭据、个人路径或项目内容。报告会列出模型标签、摘要前缀、量化、系统平台、时间戳和版本。分享前请检查自定义模型名。另附的 [浏览器手动版](Orbit-Check.html) 可不安装依赖就尝试文件校验，模拟结果不会生成 CLI 实测记录。
