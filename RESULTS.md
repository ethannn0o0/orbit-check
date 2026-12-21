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

## Nine additional builds · Orbit Check 0.3.0

2026-12-21 UTC. Same Windows 11 x64 PC, RTX 5080, OpenCode 2.6.6, Ollama 0.40.25. The private Ollama service requested a 65,536-token context. Effective allocations were not recorded per model. One native probe and three independent EDIT-01 trials per build. Select a tag to inspect the underlying measurement.

| Tag | Quantization | Digest | Native call | Attempts in order | Edits |
| --- | --- | --- | --- | --- | ---: |
| [qwen3.5:9b](https://ethannn0o0.github.io/orbit-check-registry/r/a6a43c0c3085075b3814995a/) | Q4_K_M | 56671c2ab938 | PASS | PASS / PASS / PASS | 3/3 |
| [llama3.1:8b](https://ethannn0o0.github.io/orbit-check-registry/r/808099d719ff8bfb2362da2e/) | Q4_K_M | 46e0c10c039e | PASS | F03 / F03 / F03 | 0/3 |
| [gemma4:e2b](https://ethannn0o0.github.io/orbit-check-registry/r/92ee604f1cf9c7346ca63595/) | Q4_K_M | b37049369adf | PASS | PASS / PASS / PASS | 3/3 |
| [gpt-oss:20b](https://ethannn0o0.github.io/orbit-check-registry/r/171efb99e61521f3ff3d4f35/) | MXFP4 | f38aa0c53da5 | PASS | PASS / PASS / PASS | 3/3 |
| [deepseek-r1:7b](https://ethannn0o0.github.io/orbit-check-registry/r/3feaacba61d688a4f457e6cd/) | Q4_K_M | 755ced02ce7b | TOOL_TEXT | F01 / F01 / F01 | 0/3 |
| [qwen3:8b](https://ethannn0o0.github.io/orbit-check-registry/r/3c465f19deebbd360162b585/) | Q4_K_M | 500a1f067a9f | PASS | PASS / PASS / PASS | 3/3 |
| [mistral:7b](https://ethannn0o0.github.io/orbit-check-registry/r/f86e0f971e029cca4546c640/) | Q4_K_M | 6577803aa9a0 | PASS | F01 / F01 / F01 | 0/3 |
| [qwen2.5-coder:7b](https://ethannn0o0.github.io/orbit-check-registry/r/6f1068fbcbd27eaba10d340d/) | Q4_K_M | dae161e27b0e | TOOL_TEXT | F01 / F01 / F01 | 0/3 |
| [phi4-mini:3.8b](https://ethannn0o0.github.io/orbit-check-registry/r/bd41931d1371335da81bc30f/) | Q4_K_M | 78fad5d182a7 | TOOL_TEXT | F01 / F01 / F01 | 0/3 |

F01 means the file stayed unchanged. F03 means the contents changed but the expected status=ready line was missing. TOOL_TEXT indicates that the native probe did not produce the required structured call. Failure in one probe does not identify which component caused it.

Across the two series, 17 of 42 edit attempts passed, including one recovered edit in the pilot. All measurements came from one machine and one synthetic file task. The registry records independent community contributions separately. [Choose a retest and copy the CLI command](https://ethannn0o0.github.io/orbit-check/#results).

这一轮新增 9 个模型版本，27 次编辑通过 12 次。Llama 3.1 8B 文件有变化但缺少目标行，Mistral 7B 则保持原样。两者都通过了原生工具调用。两批共 14 个版本、42 次编辑，其中 17 次通过，包含 1 次出错后恢复。所有记录都来自同一台电脑。
