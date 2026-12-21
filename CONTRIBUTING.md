# Retest one model

You can help with a single run on your own machine. Any language is welcome. A different result helps as much as a match.

[English](https://ethannn0o0.github.io/orbit-check/?lang=en#results) · [中文复测指南](https://ethannn0o0.github.io/orbit-check/?lang=zh#results) · [日本語で再テスト](https://ethannn0o0.github.io/orbit-check/?lang=ja#results)

[Reply to the Llama retest thread](https://github.com/ethannn0o0/orbit-check/discussions/1) or [try the install guide without running any model](https://github.com/ethannn0o0/orbit-check/issues/2).

## Pick a question

| Your setup | What to try |
| --- | --- |
| Linux or Apple Silicon with Llama 3.1 8B | [Do you also get F03 three times?](https://ethannn0o0.github.io/orbit-check/?model=llama3.1%3A8b&lang=en#retest) |
| Mistral 7B on another computer | [Does the file stay unchanged after a valid native call?](https://ethannn0o0.github.io/orbit-check/?model=mistral%3A7b&lang=en#retest) |
| Already running Qwen3.5 9B | [Do three new sessions still pass?](https://ethannn0o0.github.io/orbit-check/?model=qwen3.5%3A9b&lang=en#retest) |
| Lower memory or an existing small model | [Does Llama 3.2 3B pass consistently?](https://ethannn0o0.github.io/orbit-check/?model=llama3.2%3A3b&lang=en#retest) |

## Run locally

1. [Get the package for your platform](https://ethannn0o0.github.io/orbit-check/#download). Node.js is included. Use your own development computer with native OpenCode 2.x and Ollama. Check [scope and data](README.md#scope-and-data). The lab ran Windows x64. Other configurations may fail at setup.
2. Use `ollama list` to find an installed tag and its ID. A build with the same name can change. Match the digest, quantization and client versions if possible. If anything differs, name the difference when sharing.
3. Use **Try 3 edits** in the desktop app or the CLI command on the retest page. Use a fresh output directory. Check the running context with `ollama ps` while the model is loaded if available. The Windows server requested 65,536 tokens.
4. Read the resulting HTML and check the native call separately from the edit codes. Keep every attempt. A setup failure is useful in a discussion even if you cannot produce a report.

On the retest page, **Compare my report.json** checks the local report against the lab digest, quantization and ordered result codes. The file stays in the tab. Review the comparison before you copy a draft. A matching result does not imply that the environments are identical.

## Share only what you choose

- To submit a measurement, [review one report.json](https://ethannn0o0.github.io/orbit-check-registry/#contribute). Inspect tags and optional hardware. If you agree to share under MIT, follow the instructions to copy it to a public issue. Do not attach logs, profiles, credentials, private tags or paths. A maintainer checks the record before inclusion. GitHub issues and identity are public upon submission.
- To compare, search [Discussions](https://github.com/ethannn0o0/orbit-check/discussions) for the tag first. Add a reply to an existing thread or start one with the format below. The report ID links the conversation to the registry. If running a Discourse instance, paste the report URL on its own line for the optional [record card](COMMUNITY.md).

```text
[EDIT-01] model tag · platform · edit score
Baseline report URL
My public report URL, if shared
Model digest and quantization
OS / OpenCode / Ollama / observed context
Native result and ordered edit codes
What changed, what I expected, and what happened
```

## Code contributions

Run `node --test` for the client and `node scripts/check-site.mjs` for the website. Include a small reproducible test for protocol changes. Keep private runtime files and model weights out of the repository.
