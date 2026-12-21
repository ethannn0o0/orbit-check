# Orbit Check

[Website](https://ethannn0o0.github.io/orbit-check/) · [Download v0.3.0](https://github.com/ethannn0o0/orbit-check/releases/latest) · [Public compatibility registry](https://ethannn0o0.github.io/orbit-check-registry/) · [Discussions](https://github.com/ethannn0o0/orbit-check/discussions)

[简体中文](README.zh-CN.md) · [Test protocol and pilot results](RESULTS.md) · [MIT](LICENSE)

Did the local coding agent actually edit the file? Test an installed Ollama model with OpenCode 2.x. A successful EDIT-01 requires completed read and edit events **and** an exact on-disk result. A new directory, profile and session are used for every attempt.

Orbit Check 0.3.0 includes a bilingual desktop workspace, a command line and an optional moderated registry. The application uses the [SQLite module bundled with Node.js](https://nodejs.org/api/sqlite.html) and has no runtime npm dependencies.

## Can you reproduce a result?

The [lab table](https://ethannn0o0.github.io/orbit-check/#results) has 14 builds and 42 EDIT-01 attempts on one Windows computer. The v0.3.0 download includes the first five builds. Use the desktop registry sync for later reports. We want independent retests with the same digest, especially on Linux and macOS.

- [Llama 3.1 8B](https://ethannn0o0.github.io/orbit-check/?model=llama3.1%3A8b&lang=en#retest) passed the native call. All three edits changed the file without the expected target line.
- [Mistral 7B](https://ethannn0o0.github.io/orbit-check/?model=mistral%3A7b&lang=en#retest) passed the native call and left every file unchanged.
- [Qwen3.5 9B](https://ethannn0o0.github.io/orbit-check/?model=qwen3.5%3A9b&lang=en#retest) passed all three edits. Can you repeat that with your setup?

[Retest guide and discussion format](CONTRIBUTING.md)

## Desktop workspace

Use a current stable Node.js release (22.14 or newer). Double-click `Start-Orbit-Check.cmd` on Windows or run `npm start` from the source directory. The application opens a loopback-only web UI. Browsing the bundled results works without Ollama, OpenCode or a forum account.

- Search by model, GPU, version, outcome, record ID or `#topic`. Select two or three rows to compare. Green marks a direct pass, amber a recovered edit, red an unsuccessful attempt. Expand a build to see outcomes by environment.
- Run one, three or five independent edits with locally installed models. Ranking uses same-tag and same-digest evidence plus a 75% weight-size heuristic for the first detected NVIDIA GPU. Memory requirements vary with context. History shows tests run by this workspace.
- Copy a discussion draft, optionally embed importable JSON, and link an existing Discourse topic. Data exchange previews compatible reports before importing. Review submissions to a configured registry explicitly. Hardware is omitted by default.
- Results live in `~/.orbit-check/desktop.sqlite`. Use `node bin/desktop.mjs --open --db my-tests.sqlite --empty --lang en` to skip seeding another database. Exit from the sidebar. The standard launcher stops after about three idle minutes without a connected page.

The five bundled builds and 15 file trials come from one Windows computer. The official registry is available on demand. The app does not automatically upload or synchronize results. Use `--offline` to disable network sync and permalink imports, or `--registry https://your-registry.example.org` to use your own service.

## Contribute your first run

1. Download the release ZIP and extract it. Run the desktop or CLI on your own development machine with an installed Ollama model and OpenCode 2.x. Keep failures and partial results.
2. Choose **Data exchange → Review submission**, or open [Contribute on the registry](https://ethannn0o0.github.io/orbit-check-registry/) with one exported JSON. Review tags, UTC time, versions, timings and optional hardware. If this is your own measurement and you agree to the MIT license, copy the submission.
3. Paste it into a GitHub issue in the [data repository](https://github.com/ethannn0o0/orbit-check-registry/issues). The issue and your GitHub identity are public immediately. Registry inclusion requires a separate review.
4. Share the permanent record link in [Discussions](https://github.com/ethannn0o0/orbit-check/discussions). Paste a record URL into Import to preview and retest another person's build. Link a discussion number back to matching reports. Discourse communities can use `--forum https://talk.example.org`.

[Inspect an example result](https://ethannn0o0.github.io/orbit-check-registry/r/ac3ad349f7cce796e3bc9eb5/). The native tool call passed but the file stayed unchanged in all three attempts. See [community service, moderation and forum integration](COMMUNITY.md).

## Quick start

Use Node.js 22.14 or later, a trusted local [Ollama](https://docs.ollama.com/) server and a native [OpenCode 2.x release](https://github.com/anomalyco/opencode/releases). Check `opencode --version` before running. The release has been exercised on Windows x64 with Node 26.13.1, Ollama 0.40.25 and OpenCode 2.6.6. Other systems and versions need validation. Version 1.x of OpenCode has different settings and is rejected.

From the extracted source directory, with Ollama already running, run

```sh
node bin/orbit-check.mjs list
node bin/orbit-check.mjs doctor --model qwen3.5:4b
node bin/orbit-check.mjs run --model qwen3.5:4b --repeat 3 --out first-run
```

If the model is missing, choose an installed tag from `list`. You can separately use `ollama pull qwen3.5:4b` to download the [test model](https://ollama.com/library/qwen3.5:4b) if you accept its terms and have capacity. The CLI never pulls weights. For a custom executable, add `--opencode "C:\tools\opencode.exe"`. A local Ollama instance on another port takes `--port 19287`. The client only targets 127.0.0.1. It ignores OLLAMA_HOST.

Open `first-run/index.html` in a browser. Inspect `report.json` for automation or `reply.md` for an editable support post. Pick a fresh output directory each time. The parent directory must already exist. Without `--out`, no report is written. Choose `--lang zh` for Chinese reports and `--json` for machine-readable stdout.

| Mode | Behavior |
| --- | --- |
| list | Show local tags, filtering common cloud aliases and remote metadata |
| doctor | Query version, tags and model metadata. Prepare a temporary OpenCode provider and check the model list. No generation |
| run | Add a native structured function call and real OpenCode edits. The native check runs once per batch. Each edit runs in a new profile |

`--repeat` takes 1–10 edits. `--timeout` takes 1–900 seconds per inference probe, default 180. Other setup calls have their own time limits. A timed out probe stops the batch. A text response to a native tool request is recorded as a failure, but the OpenCode path still runs. Overall success requires all stages and all requested edits to pass. Exit codes are 0 for success, 1 for diagnostic failures, 2 for invocation or internal errors and 130 for cancellation.

## What is actually being measured?

- Ollama supplies an explicit structured call via [its chat API](https://docs.ollama.com/capabilities/tool-calling). Only one call with the expected tool and argument counts. Nothing supplied by the model is executed by this check.
- OpenCode runs with [a private server](https://opencode.ai/docs/cli/), a dedicated [OpenAI-compatible provider](https://opencode.ai/docs/providers/) targeting the same local tag and a custom six-step agent. The lab used a 65,536-token server context. The client limit does not reconfigure your server. See [Ollama’s integration notes](https://docs.ollama.com/integrations/opencode).
- The only permitted tool resources are read and edit for `orbit.txt`. [OpenCode permissions](https://opencode.ai/docs/permissions/) deny the remaining actions. The CLI checks its configuration sources, validates the read/edit events and compares the local file. It does not load a user's existing projects, sessions or personal model configuration as test fixtures.
- The temporary provider is explicitly configured for the selected model. A listed entry confirms registration in that profile only. The run tests the isolated combination, without checking automatic model discovery or whether a personal OpenCode profile works.
- This is a short functional check. Success says nothing about large repositories, multi-turn stability, general programming quality or another quantization. Model behavior can vary from one run to the next.

## Scope and data

Use trusted installations and local models. A disposable profile and tool restrictions do not provide OS-level containment. Machine-wide policies, plugins, telemetry or networking behavior of external binaries are outside this program's control. An unexpected config source stops the edit. Run in an offline VM if you require system-level isolation. The external processes use CPU, RAM, GPU and disk. Running against an existing Ollama service can affect its model cache. Avoid shared production hosts.

The report contains the timestamp, OS family and architecture, program versions, model name, short model digest, quantization, declared capabilities, stage codes, tool counts and timings. It excludes raw stdout, prompts, file contents, paths, keys, machine names and personal project files. A custom tag can identify a private model. Review before sharing. No automatic report upload. Never publish a private profile or the portable runtime folder.

For a manual experiment without the CLI, open [Orbit-Check.html](Orbit-Check.html). It validates a file selected by the user. Its simulated examples are separate from CLI evidence.

## Windows portable option

The optional launcher uses a separately provisioned directory containing `runtime/ollama.exe` and its libraries, `oc/opencode.exe`, and populated Ollama `models/` storage. No external binaries or weights are bundled. Keep these files private. Use this layout for a dedicated local test service on an ephemeral loopback port.

```powershell
node bin/portable.mjs "D:\local-tools\orbit-lab" "qwen3.5:4b"
```

`Start-Orbit-Check.cmd` recognizes a trusted `.orbit-lab` next to the source folder and selects the private runtime when available. Otherwise it uses an existing local service. `Run-Orbit-CLI.cmd` uses the private runtime for a single real check, writes a new time-stamped directory in `reports/`, and stops the test server on normal exit. No administrator rights needed. The manual CLI remains available everywhere Node and the native clients work.

## Development

Run `node --test` for the offline test suite and `npm pack` to build a local archive. To contribute results, attach a reviewed report, the setting you changed and the outcome of the retest. Please specify the versions, OS, tag and quantization. Reports in any language are welcome. Never include credentials, logs, private paths or unrelated source code.
