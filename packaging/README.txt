ORBIT CHECK  /  0.4.0
OpenCode + Ollama  /  EDIT-01

1   Open your workspace
    Windows   Extract ALL files. Double-click Start Orbit Check.cmd.
    macOS     Run ./orbit-check in the extracted folder in Terminal.
    Linux     Run ./orbit-check in the extracted folder in a terminal.
    Keep the terminal open. If no window opens, copy the local address
    into your browser. Quit with the power button in the sidebar.
    Use the native archive for your operating system and CPU.
    Only Node.js is bundled. No admin account or npm install is needed.

2   Try a real edit
    Explore all 14 reports without installing anything else.
    For live tests, run Ollama locally, use an installed model and make
    a native OpenCode 2.x executable available on PATH. Restart the
    launcher if you installed OpenCode while the app was running.
    Choose Run check, refresh, select a model, then run 3 edits.
    Missing dependencies? Follow the links in Run check.
    https://ollama.com/download
    https://github.com/anomalyco/opencode/releases

3   Join the first retest
    Can you reproduce the Llama 3.1 8B result on your machine?
    https://ethannn0o0.github.io/orbit-check/?model=llama3.1%3A8b&lang=en#retest
    Share the digest, platform, versions and three edit codes if you
    wish. No automatic publication. GitHub issues and replies are public.
    https://github.com/ethannn0o0/orbit-check/discussions

CLI examples in the extracted folder
    Windows PowerShell   .\orbit-check.cmd list
    macOS and Linux      ./orbit-check list
    Replace list with run -m llama3.1:8b --repeat 3 --out first-run
    Choose a fresh output directory. Full guide in app/README.md.

Data and removal
    Only 127.0.0.1 is used for the local UI. History is kept separately
    in ~/.orbit-check/desktop.sqlite. Quit before moving the folder.
    To remove a portable build, remove only the extracted folder.
    If installed via install.sh, use sh install.sh --uninstall.
    No system services, drivers or model weights are installed.

简体中文
    Windows 请先解压全部文件，双击 Start Orbit Check.cmd。
    Mac 和 Linux 在解压目录执行 ./orbit-check。使用时请保留终端。
    无需单独安装 Node.js。可直接浏览 14 份报告。
    实测需本机运行 Ollama、安装本地模型及原生 OpenCode 2.x。
    点击「本机检测」核对环境，选择模型后执行三轮测试。
    数据默认保存在本机。参与社区复测前请核对要公开的内容。
    详情请看 app/README.zh-CN.md。

日本語
    ZIP はすべて展開し、Windows では Start Orbit Check.cmd を開きます。
    macOS と Linux では展開先で ./orbit-check を実行します。
    実測には Ollama、ローカルモデル、OpenCode 2.x が必要です。
    レポートの自動送信はありません。デスクトップ版は英語と中国語に対応します。
