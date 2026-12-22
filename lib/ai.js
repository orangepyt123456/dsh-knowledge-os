/** Thin adapter over DSH's own LLM service. No separate key, endpoint or SDK. */
export class AiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'AiError';
    this.status = status;
  }
}

export function friendlyAiError(error) {
  const message = String(error?.message || error || '未知错误');
  if (/abort|cancel/i.test(message)) return '已取消本次 AI 请求。';
  if (/auth|credential|401|403|login|登录|账号|unauthor/i.test(message)) return 'DSH 当前模型账号不可用，请先确认 DSH 的模型对话正常。';
  if (/rate|limit|429|quota|余额|frequency/i.test(message)) return '模型请求过于频繁或额度不足，请稍后再试。';
  if (/timeout|timed out|超时/i.test(message)) return 'AI 响应超时，请重试。';
  return message.length > 180 ? `${message.slice(0, 179)}…` : message;
}

export function createAI(ctx) {
  function selection() {
    const selector = ctx.get?.('agentDefaultModel');
    const chosen = selector?.currentSelection?.();
    if (!chosen || !chosen.provider || !chosen.model) {
      throw new AiError('DSH 尚未选择默认模型，请先在 DSH 里完成模型设置。', 503);
    }
    return chosen;
  }

  function assertReady() {
    if (!ctx.get?.('llm')) throw new AiError('DSH 的模型服务尚未就绪，请稍后重试。', 503);
  }

  async function *streamRaw(options) {
    assertReady();
    const chosen = selection();
    const content = [{ type: 'text', text: options.prompt }];
    if (Array.isArray(options.images) && options.images.length) {
      const attachments = ctx.get?.('attachments');
      if (!attachments?.saveImage) throw new AiError('DSH 的图片服务尚未就绪，无法让模型识别图片，请更新 DSH 后重试。', 503);
      try {
        const info = await ctx.llm.resolveModelInfo(chosen.provider, chosen.model);
        if (!info?.inputModalities?.includes('image')) throw new AiError(`当前模型「${chosen.model}」不支持识图。请在 DSH 中切换到支持图片输入的多模态模型，再重新 AI 整理。`, 415);
      } catch (error) {
        if (error instanceof AiError) throw error;
        // Older DSH versions may not expose resolveModelInfo; let the model
        // request itself return the authoritative capability error.
      }
      for (const image of options.images) {
        let saved;
        try {
          saved = await attachments.saveImage({
            data: image.data instanceof Uint8Array ? image.data : new Uint8Array(image.data),
            mediaType: image.mediaType,
            ...(image.name ? { name: image.name } : {}),
          });
        } catch (error) {
          throw new AiError(friendlyAiError(error?.message || '图片无法交给 DSH 模型，可能是尺寸或格式不受支持。'));
        }
        content.push({ type: 'image', attachment: saved });
      }
    }
    const request = {
      provider: chosen.provider,
      model: chosen.model,
      ...((options.reasoningEffort ?? chosen.reasoningEffort) ? { reasoningEffort: options.reasoningEffort ?? chosen.reasoningEffort } : {}),
      system: options.system,
      messages: [{ role: 'user', content }],
      maxTokens: options.maxTokens || 1600,
      temperature: options.temperature ?? 0.3,
      ...(options.signal ? { signal: options.signal } : {}),
    };
    let iterator;
    try {
      iterator = ctx.llm.stream(request)[Symbol.asyncIterator]();
    } catch (error) {
      throw new AiError(friendlyAiError(error));
    }
    while (true) {
      let next;
      try { next = await iterator.next(); } catch (error) { throw new AiError(friendlyAiError(error)); }
      if (next.done) break;
      const chunk = next.value;
      if (chunk?.type === 'finish') {
        if (chunk.reason?.kind === 'error') throw new AiError(friendlyAiError(chunk.reason.failure?.message || '模型返回错误'));
        if (chunk.reason?.kind === 'aborted') throw new AiError('已取消本次 AI 请求。', 499);
      }
      yield chunk;
    }
  }

  async function call(options) {
    let text = '';
    let usage = null;
    let finishReason = null;
    for await (const chunk of streamRaw(options)) {
      if (chunk.type === 'text-delta') text += chunk.text || '';
      else if (chunk.type === 'usage') usage = chunk.usage;
      else if (chunk.type === 'finish') finishReason = chunk.reason?.kind || null;
    }
    if (!text.trim()) {
      const error = new AiError(finishReason === 'length' ? '模型在输出最终答案前用完了 token 预算，请提高上限或降低推理强度后重试。' : '模型没有返回文字内容，请重试。');
      error.code = 'EMPTY_RESPONSE';
      throw error;
    }
    return { text: text.trim(), usage };
  }

  async function json(options, { retry = true } = {}) {
    let result;
    try {
      result = await call(options);
    } catch (error) {
      if (!retry || error?.code !== 'EMPTY_RESPONSE') throw error;
      // With a reasoning model, a long structured task can occasionally use
      // the whole first budget before emitting any visible text. Retry once
      // with additional room and an explicit answer-first nudge.
      result = await call({
        ...options,
        system: `${options.system}\n先完成必要思考，然后必须直接输出完整最终答案；不要只输出思考过程。`,
        maxTokens: Math.max(4800, (options.maxTokens || 1600) + 2000),
      });
    }
    try { return { ...parseJson(result.text), usage: result.usage }; }
    catch (firstError) {
      if (!retry) throw new AiError('AI 返回的内容不是有效 JSON，请重试。');
      const repair = await call({
        system: options.system,
        prompt: `${options.prompt}\n\n你上一次的输出不是合法 JSON（${firstError.message}）。请只输出一个严格合法的 JSON 对象，不要代码块、不要解释。`,
        maxTokens: options.maxTokens || 1600,
        temperature: 0.1,
        signal: options.signal,
      });
      try { return { ...parseJson(repair.text), usage: repair.usage }; }
      catch { throw new AiError('AI 返回的内容格式不正确，请重试。'); }
    }
  }

  return { selection, call, json, streamRaw };
}

export function parseJson(text) {
  let s = String(text || '').trim();
  if (!s) throw new Error('empty');
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(s); } catch { /* try extracting the outer value */ }
  const starts = [s.indexOf('{'), s.indexOf('[')].filter((n) => n >= 0).sort((a, b) => a - b);
  if (!starts.length) throw new Error('no JSON');
  const start = starts[0];
  const open = s[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0, inString = false, escaped = false, end = -1;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) throw new Error('unbalanced JSON');
  let candidate = s.slice(start, end + 1);
  candidate = candidate.replace(/,\s*([}\]])/g, '$1');
  try { return JSON.parse(candidate); } catch (e) { throw new Error('invalid JSON'); }
}
