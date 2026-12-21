# Community registry & Discourse · 社区数据库与论坛

[English](#english) · [中文](#中文) · [Test protocol](RESULTS.md)

## 中文

### 已上线的公共服务

[浏览兼容库](https://ethannn0o0.github.io/orbit-check-registry/) · [只读 JSON 接口](https://ethannn0o0.github.io/orbit-check-registry/v1/catalog.json) · [审核流程](https://github.com/ethannn0o0/orbit-check-registry#maintain-the-registry)

桌面版默认手动拉取公共报告。公网投递使用 GitHub 的公开议题和人工审核，登录 GitHub 后自行发布，投稿立即公开。只分享你本人运行、可按 MIT 许可公开的结果。用户单独打开外部链接时会访问相应网站。以 `--offline` 启动可关闭同步和报告网址导入。

### 在论坛里交换实测

1. 从兼容库选一份报告，点击「论坛讨论」。先搜索同模型的 EDIT-01 讨论。点击链接才会访问论坛，搜索词会包含模型名。
2. 已有主题可填编号或本站主题链接。相同任务、标签、模型摘要、量化、系统、架构及客户端版本的复测在本机共用关联。清空后保存可移除本机关联，恢复社区提供的编号。
3. 草稿内含逐轮结果、版本和记录编号。可选择附上 JSON 或单独导出附件。默认不附硬件。JSON 包含时间戳、系统、模型标签、摘要前缀、版本、阶段用时和工具调用次数。检查私有模型名后再分享。
4. 其他人可在「数据同步」粘贴含 JSON 的 Markdown 源文或导入 JSON 文件，预览后确认。按编号找到报告，选「复测」并核对本机实际安装的模型摘要。换硬件、系统或版本时尽量每次只改变一个条件。

默认在 [GitHub Discussions](https://github.com/ethannn0o0/orbit-check/discussions) 交流。已收录结果附有永久链接，可粘贴到桌面导入框。维护者可在数据仓库中关联已公开的讨论或 Discourse 主题。论坛不会收到后台请求。为自己的可写 Discourse 指定 `--forum https://forum.example.org` 后，可以打开[预填编辑器](https://meta.discourse.org/t/creating-a-link-to-start-a-new-topic-with-pre-filled-information/28074)。该操作把标题和正文放入 URL，网址可能留在浏览历史和服务日志中。嵌入 JSON 或已有主题时仅提供复制或回到已有主题。工具不保存论坛凭据，不自动发布。

### 可选的私有审核服务演练

在独立开发机的源码目录开两个终端。下列示例只使用回环地址。第一个终端运行审核服务。

```sh
node bin/registry.mjs serve --db registry.sqlite --port 9472
```

第二个终端运行图形界面。已有独立便携环境时，在命令末尾加 `--lab "../.orbit-lab"`。

```sh
node bin/desktop.mjs --open --lang zh --db sender.sqlite --registry http://127.0.0.1:9472
```

完成一次本机检测后，在「数据同步」选择这次结果，核对预览和目标地址，手动确认提交。另开终端查看待审数据，检查下面的审核要点。将 `RECORD_ID` 换成返回的完整编号。根据审核结果仅执行批准或拒绝中的一项。没有对应的真实主题时省略 `--topic 42`。

```sh
node bin/registry.mjs pending --db registry.sqlite
node bin/registry.mjs approve RECORD_ID --db registry.sqlite --topic 42
node bin/registry.mjs reject RECORD_ID --db registry.sqlite
```

用另一个空白库启动工作台，点「同步已审核数据」。审核前应为空，审核后应只有批准的结果。再次同步不会重复计数。测试结束从界面退出，在审核服务终端按 Ctrl+C。

```sh
node bin/desktop.mjs --open --lang zh --db reader.sqlite --empty --registry http://127.0.0.1:9472
```

### 审核与容量

- 基准实测、本机历史、个人导入和社区审核分别标注。审核只能确认结构、合理性与分享范围。评分由贡献者报告，记录编号用于内容去重，无法证明提交者身份、设备来源或结果真实性。不要把报告数量当成人数。
- 核对模型标签、量化、摘要、版本、工具声明、错误、计数、可复现性和可选硬件。拒绝含个人信息、疑似伪造、广告或缺少分享授权的数据。公开前为贡献者说明授权、数据保留与撤回渠道。
- 仅图形工作台产生的本机记录可从界面投稿。独立服务接受符合结构的外部投稿，默认待审，没有公网管理接口。服务端的拒绝记录保留在审核库内。已同步的记录是本机拷贝，后续同步不会自动撤回旧报告。
- 单次导入最多 500 条，界面文件上限 4 MB。同步逐页读取，每页最多 100 条，当前单源上限 10,000 条。相同报告即使隐藏硬件也只计一次。使用不同论坛或社区源时推荐分开指定 `--db`。
- 以下隔离建议适用于可选的自建 Node 服务。官方数据服务独立托管于 GitHub。若对外开放，请单独部署到独立环境，设置 TLS、请求限流、访问控制、日志脱敏、数据保留和恢复机制。不要将桌面工作台对外代理，不要把社区服务装在现有业务主机上。

## English

**Share a result.** Open a record, choose Discuss and search for an existing topic first. A search link includes the model tag. Link a topic number or a URL from the configured forum. Clear the field and save to remove the local override. Matching task, build, OS, architecture, quantization and client versions share a discussion. Copy the draft or attach an export. Embedded JSON can be pasted as Markdown source into Data exchange. Preview before importing. Search for the record ID, check the installed digest and retest.

**Privacy.** Standard drafts omit hardware. JSON includes UTC time, OS, architecture, versions, model tag, digest prefix, capabilities, stage timings, outcome codes and tool counts. Review private model names. Sharing hardware adds GPU, VRAM, RAM and the requested context. A report ID is a deduplication key. It does not prove authorship, independent devices or real execution. Keep private runtime folders and database files off the forum.

**Public registry.** The default desktop reads the [public API](https://ethannn0o0.github.io/orbit-check-registry/v1/catalog.json) only on request. Share your own result through an explicitly reviewed public GitHub issue. Your profile and issue are public immediately. [Moderation](https://github.com/ethannn0o0/orbit-check-registry#maintain-the-registry) precedes catalog inclusion. Paste permanent record URLs into Import to preview an exact measurement. Use `--offline` to disable sync and URL imports.

**Discourse.** The default forum is [GitHub Discussions](https://github.com/ethannn0o0/orbit-check/discussions). For your own writable instance use `--forum https://forum.example.org`. Opening a [prefilled Discourse composer](https://meta.discourse.org/t/creating-a-link-to-start-a-new-topic-with-pre-filled-information/28074) includes title and body in a URL that can appear in browser history or server logs. Review and publish manually. Embedded reports use copy only. The application stores no forum login and never publishes posts.

**Optional self-hosted registry rehearsal.** Run the commands above in separate terminals. Start the registry, run a check in the sender desktop, review and submit it, then inspect the pending queue. Replace `RECORD_ID` with the actual ID. Approve or reject once. Omit the optional topic unless it exists on your forum. Sync from the empty reader workspace. Keep separate databases for different communities.

| API | Contract |
| --- | --- |
| `POST /v1/submissions` | One JSON object containing report and optional device, up to 64 KiB. HTTP 202 acknowledges receipt. Duplicates do not replace existing entries. |
| `GET /v1/catalog?after=0` | Returns approved `orbit-check/1` records plus optional topic IDs. Pass the numeric next cursor until null. Up to 100 rows per page. Sync revisits earlier pages for late approvals. |
| Local CLI | Only the operator with local database access moderates. No HTTP approval endpoint. |

**Limits.** Import up to 500 reports per file (4 MB UI limit). Manual sync accepts up to 10,000 records. Local copies persist after sync. Rejected submissions remain in the queue database. Review consent, private fields, evidence and reproducibility before approving. The UI only offers submission of its own tests. The service accepts untrusted external submissions for review. These are self-reported measurements, never a count of people.

The table above describes the separate self-hosted service. The public registry uses versioned JSON pages and GitHub issue intake. Use a dedicated host with TLS, rate limits, access control, redacted logs, moderation, backups and retention and removal procedures before any public pilot. Keep the desktop loopback-only. Use a dedicated HTTPS origin for each public service. Plain HTTP is accepted only for 127.0.0.1.
