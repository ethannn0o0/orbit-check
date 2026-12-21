# EDIT-01 · Pilot results / 首轮实测

2026-12-21 UTC · Orbit Check 0.1.0 + 0.2.0 · Windows 11 x64 · RTX 5080 16 GB · Node 26.13.1 · OpenCode 2.6.6 · Ollama 0.40.25

| Local model | Quantization | Digest prefix | Native probe | OpenCode file check | Tool errors before a pass |
| --- | --- | --- | --- | ---: | ---: |
| qwen3.5:4b | Q4_K_M | d8b0f5e9760c | PASS | 3 / 3 | 1 |
| qwen2.5-coder:1.5b | Q4_K_M | d7372fd82851 | TOOL_TEXT | 0 / 3 | 0 |
| llama3.2:3b | Q4_K_M | a80c4f17acd5 | PASS | 2 / 3 | 0 |
| gemma3:1b | Q4_K_M | 97558784bdc9 | NO_TOOLS | 0 / 3 | 0 |
| granite3.3:2b | Q4_K_M | 07bd1f170855 | PASS | 0 / 3 | 0 |

The two Qwen batches were recorded with 0.1.0, the other three with 0.2.0. The EDIT-01 task stayed the same. Inspect the [machine-readable evidence](data/reference.json). There are five builds on one machine. There were three independent OpenCode attempts per model and one native tool probe per model. Pilot results exclude development smoke tests and later launcher or packaged-build checks. The server was configured for local use, one parallel request, one loaded model and a 65,536-token context. Loading and cache state affect timings. Do not compare cold-start and warm-start latency from this pilot.

1. Select an installed Ollama tag. Ask the native chat API for exactly one structured call to a fixed synthetic function. Verify the name and argument. This stage does not execute the returned function or test a multi-turn result.
2. Configure a private OpenCode session with an OpenAI-compatible local provider. The custom agent has six steps and may only read or edit `orbit.txt`. It has a fixed English task regardless of interface language.
3. Start each trial with three lines containing a random task ID, `status=pending` and `keep=blue`. Only the middle line may change to `status=ready`. Normalize CRLF to LF, check the directory contains only that file, and require completed tool events. Tool errors followed by verified success are reported separately.
4. Keep failure codes and attempt counts. The smaller build produced no valid structured call for this prompt. All three OpenCode runs left the file unchanged. No universal claim about these models or their failure modes follows from this sample.

五组实测使用同一台电脑与同一套任务，15 轮文件编辑中有 5 轮通过。Qwen3.5 4B 首轮出现一次工具错误后成功，后两轮直接通过。Qwen2.5-Coder 1.5B 的原生测试未得到预期的结构化调用，三次编辑均未改动练习文件。这里只能判断当前提示、模板与版本组合的表现。

Llama 3.2 3B 的第一轮文件未变，后两轮通过。Gemma 3 1B 未声明原生工具支持，三轮均为客户端退出。Granite 3.3 2B 的原生调用通过，OpenCode 三轮均未改变文件。两种测试需要分开看。

The Llama batch left the file unchanged once, then passed twice. Gemma advertised no tool support and the client exited in all three trials. Granite passed the native probe but left the file unchanged three times. These results cannot establish a global success rate, cross-platform compatibility or a hardware requirement.

## Reproduce

```sh
node bin/orbit-check.mjs run -m qwen3.5:4b --repeat 3 --out test-4b
node bin/orbit-check.mjs run -m qwen2.5-coder:1.5b --repeat 3 --out test-15b
node bin/orbit-check.mjs run -m llama3.2:3b --repeat 3 --out test-llama
node bin/orbit-check.mjs run -m gemma3:1b --repeat 3 --out test-gemma
node bin/orbit-check.mjs run -m granite3.3:2b --repeat 3 --out test-granite
```

Repeat using the same versions when possible. Then vary one item and attach a reviewed Markdown report. Differences are useful.
