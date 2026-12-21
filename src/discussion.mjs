// Shared by the draft builder and the local UI. Never infer a failure cause.
export function question(report, lang = 'en') {
  const t = (zh, en) => (lang === 'zh' ? zh : en);
  const native = report.stages.find((s) => s.id === 'native').code;
  const edits = report.stages.filter((s) => s.id === 'edit');
  const passed = edits.filter((s) => s.ok).length;
  if (edits.length < report.requestedRuns || edits.some((s) => s.code === 'TIMEOUT'))
    return t('复测时也会在同一个步骤中止吗？', 'Does your run stop at the same step?');
  if (passed > 0 && passed < edits.length)
    return t(
      '同一版本重复测试，文件编辑的成功次数稳定吗？',
      'How often do edits succeed across fresh sessions on this build?',
    );
  if (native === 'NO_TOOLS')
    return t('其他量化版本是否声明工具支持？', 'Do other quantizations advertise tool support?');
  if (native === 'TOOL_TEXT')
    return t(
      '换用其他模板后，模型会返回结构化工具调用吗？',
      'Do you get a structured call with a different template?',
    );
  if (native === 'TOOL_ARGS')
    return t(
      '你能复现原生工具名称或参数不匹配吗？',
      'Can you reproduce the tool name or argument mismatch?',
    );
  if (edits.every((s) => s.code === 'F01'))
    return t(
      '原生调用通过，为什么 OpenCode 没有改动文件？',
      'Native tools passed. Why did OpenCode leave the file unchanged?',
    );
  if (edits.some((s) => !s.ok))
    return t(
      '更换 OpenCode 版本后，编辑还会失败吗？',
      'Does the edit fail with another OpenCode version?',
    );
  if (edits.some((s) => s.code === 'RECOVERED'))
    return t(
      '在其他系统上，工具也会先报错再恢复吗？',
      'Does the tool also recover from an error on other systems?',
    );
  return t(
    '相同模型在其他系统上也能完成文件编辑吗？',
    'Can this build complete the same edit on another OS?',
  );
}
