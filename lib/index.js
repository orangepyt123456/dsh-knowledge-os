import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { JsonStore, dataDir, id, isoNow, clip, pushActivity, PLUGIN_ROOT } from './store.js';
import { extractFromUrl, extractFromFile, blocksFromText, contentFromBlocks, guessTags, estimateReadMinutes, MAX_IMPORT_BYTES } from './readers.js';
import { createAI, AiError, friendlyAiError } from './ai.js';
import { materializeImages } from './media.js';
import { normalizeBlocksMath, KATEX_DIST } from './math.js';
import { deepParseDocument, DEEP_VERSION } from './deep.js';
import { SearchCache, SearchError, cleanSearchQuery, cleanSearchMode, canonicalUrl, sourceKind, sourceSite, trimPreviewBlocks, friendlySearchError, runDeepSearch } from './search.js';
import { fsrs, Rating, createEmptyCard } from 'ts-fsrs';

export const name = 'knowledge-os';
export const inject = ['webServer', 'llm', 'agentDefaultModel'];

const API = '/api/knowledge-platform';
const VERSION = '0.3.0';
const MAX_BODY = Math.ceil(MAX_IMPORT_BYTES * 1.4) + 1024 * 1024;
const scheduler = fsrs({});
const RATINGS = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy };
// Only explicitly safe, passive formats may render inline. Uploaded HTML/SVG
// or a client-supplied MIME type must never be able to execute script on the
// DSH origin when the learner opens the original file.
const SAFE_INLINE_TYPES = new Map([
  ['.pdf', 'application/pdf'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.md', 'text/plain; charset=utf-8'],
  ['.markdown', 'text/plain; charset=utf-8'],
  ['.csv', 'text/plain; charset=utf-8'],
  ['.json', 'text/plain; charset=utf-8'],
]);

class HttpError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function json(res, status, value) {
  const body = JSON.stringify(value);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(body);
}

function trusted(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

async function readJson(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY) {
      const error = new HttpError('内容超过 45 MB 上限。', 413);
      error.tooLarge = true;
      throw error;
    }
    chunks.push(chunk);
  }
  if (!total) return {};
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('not object');
    return value;
  } catch { throw new HttpError('请求内容不是有效的 JSON。', 400); }
}

function readOnlyMethod(req, res, method) {
  if (req.method !== method) { json(res, 405, { error: `仅支持 ${method}` }); return false; }
  if (!trusted(req)) { json(res, 403, { error: '请求来源不被允许。' }); return false; }
  return true;
}

function stamp() { return new Date().toISOString(); }
function cleanStr(value, max = 1000) { return typeof value === 'string' ? value.trim().slice(0, max) : ''; }
function isDate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
function isTime(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }
function addDays(dateStr, count) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + count));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

function cleanTags(value, fallback = []) {
  let list = value;
  if (typeof list === 'string') list = list.split(/[,，、;；\n]/);
  if (!Array.isArray(list)) return fallback;
  const out = [];
  for (const raw of list) {
    const tag = String(raw ?? '').replace(/^#+/, '').trim().slice(0, 24);
    if (tag && !out.some((t) => t.toLowerCase() === tag.toLowerCase())) out.push(tag);
    if (out.length >= 6) break;
  }
  return out.length ? out : fallback;
}

function cleanConcepts(value) {
  if (!Array.isArray(value)) return [];
  const out = [];
  for (const raw of value) {
    const text = typeof raw === 'string' ? raw : raw?.title || raw?.name || raw?.text || '';
    const item = String(text).trim().slice(0, 40);
    if (item && !out.some((t) => t.toLowerCase() === item.toLowerCase())) out.push(item);
    if (out.length >= 10) break;
  }
  return out;
}

function publicDoc(doc) {
  const { content, blocks, sourceBlocks, assetNotes, ...meta } = doc;
  return { ...meta, blockCount: Array.isArray(blocks) ? blocks.length : 0, charCount: typeof content === 'string' ? content.length : 0 };
}

function publicFsrs(card) {
  return card?.fsrs ? { ...card.fsrs } : null;
}

function newFsrs(initialDue = new Date()) {
  const card = createEmptyCard(new Date());
  card.due = initialDue;
  return serializeCardDates(card);
}

function serializeCardDates(card) {
  const out = { ...card };
  for (const key of ['due', 'last_review']) {
    if (out[key] instanceof Date) out[key] = out[key].toISOString();
    else if (out[key] === undefined) delete out[key];
  }
  return out;
}

function reviveFsrs(raw) {
  const card = { ...(raw || newFsrs()) };
  for (const key of ['due', 'last_review']) {
    if (card[key] && typeof card[key] === 'string') card[key] = new Date(card[key]);
  }
  return card;
}

function quizSummary(q) {
  return {
    id: q.id, title: q.title, scope: q.scope, mode: q.mode, docId: q.docId || null,
    total: q.questions.length, createdAt: q.createdAt, submittedAt: q.submittedAt || null,
    score: q.score ?? null, correctCount: q.correctCount ?? null,
  };
}

function publicQuiz(q, includeAnswerKey = false) {
  const base = { ...quizSummary(q) };
  base.questions = q.questions.map((question, index) => {
    const { answer, explanation, ...rest } = question;
    return includeAnswerKey ? { ...question, index } : { ...rest, index };
  });
  if (includeAnswerKey) base.answers = q.answers || {};
  return base;
}

function snapshotOf(state) {
  const cardCounts = new Map();
  for (const card of state.cards) cardCounts.set(card.docId, (cardCounts.get(card.docId) || 0) + 1);
  return {
    version: state.version,
    documents: state.documents.map((d) => ({ ...publicDoc(d), cardCount: cardCounts.get(d.id) || 0 })),
    notes: state.notes,
    cards: state.cards,
    tasks: state.tasks,
    quizzes: state.quizzes.map(quizSummary),
    activity: state.activity.slice(-300),
    searchThreads: state.searchThreads,
    settings: state.settings,
    serverTime: stamp(),
  };
}

function documentContext(doc, max = 9000) {
  const body = (doc.content || '').slice(0, max);
  return [
    `资料标题：${doc.title}`,
    doc.sourceUrl ? `来源链接：${doc.sourceUrl}` : '',
    doc.tags?.length ? `已有标签：${doc.tags.join('、')}` : '',
    doc.summary ? `已有摘要：${doc.summary}` : '',
    doc.concepts?.length ? `核心概念：${doc.concepts.join('、')}` : '',
    `原文${doc.content.length > max ? `（前 ${max} 字）` : ''}：\n${body}`,
  ].filter(Boolean).join('\n');
}

export function apply(ctx) {
  const dir = dataDir();
  fs.mkdirSync(dir, { recursive: true });
  const store = new JsonStore(dir);
  const ai = createAI(ctx);
  const inflightEnrich = new Set();
  const searchCache = new SearchCache(path.join(dir, 'search-cache.json'));
  let activeSearch = null;

  function needDoc(state, docId) {
    const doc = state.documents.find((d) => d.id === docId);
    if (!doc) throw new HttpError('资料不存在或已被删除。', 404);
    return doc;
  }

  function createMistakeCard(state, quiz, question, questionIndex, explanation) {
    const answerText = question.type === 'choice' ? question.options[question.answer] : question.answer;
    const card = {
      id: id(), docId: quiz.docId || null, kind: 'mistake',
      front: question.question,
      back: `正确答案：${answerText}\n\n解析：${explanation || question.explanation || '请对照原文复习该知识点。'}`,
      concept: question.concept || '', sourceQuote: `来自检测：${quiz.title}`,
      quizId: quiz.id, questionIndex,
      createdAt: stamp(), fsrs: newFsrs(new Date(Date.now() + 24 * 60 * 60 * 1000)),
    };
    state.cards.push(card);
    return card;
  }

  function finalizeQuizIfDone(state, quiz) {
    const total = quiz.questions.length;
    const answered = Object.keys(quiz.answers || {}).length;
    if (answered < total) return false;
    let scoreSum = 0, correctCount = 0;
    for (let i = 0; i < total; i++) {
      const r = quiz.answers[i];
      scoreSum += Number(r?.score) || 0;
      if (r?.correct) correctCount++;
    }
    quiz.submittedAt = stamp();
    quiz.score = Math.round((scoreSum / total) * 100);
    quiz.correctCount = correctCount;
    pushActivity(state, 'quiz_completed', { docId: quiz.docId || null, refId: quiz.id, score: quiz.score, total });
    return true;
  }

  function reportOf(quiz) {
    const results = quiz.questions.map((q, index) => {
      const ans = quiz.answers?.[index];
      const correctAnswerText = q.type === 'choice' ? q.options[q.answer] : q.answer;
      return {
        index, question: q.question, type: q.type, options: q.options || [], concept: q.concept || '', difficulty: q.difficulty || 'medium',
        userAnswer: ans?.answer ?? null, correct: !!ans?.correct, score: ans?.score ?? 0,
        correctAnswerText, explanation: q.explanation || '', feedback: ans?.feedback || '',
      };
    });
    return { ...publicQuiz(quiz, true), results };
  }

  async function gradeShort(question, reference, userAnswer) {
    const result = await ai.json({
      system: '你是严格但公正的学习助教，负责批改简答题。仅输出一个 JSON 对象，不要 Markdown 代码块或额外文字。',
      prompt: `请根据题目和参考答案，评价学生的作答。

题目：${question}
参考答案要点：${reference}
学生作答：${userAnswer}

评分标准：核心要点是否准确、完整；表述不同但含义正确应给分；有重大概念错误应扣分；不要因字数少而扣分。
只输出 JSON：{"score": 0 到 1 之间的小数, "feedback": "一两句中文反馈，指出答对与遗漏之处"}`,
      maxTokens: 500, temperature: 0.1,
    });
    const score = Number(result.score);
    const normalized = Number.isFinite(score) ? Math.max(0, Math.min(1, score)) : 0;
    return { score: normalized, correct: normalized >= 0.7, feedback: cleanStr(result.feedback, 500), reference };
  }

  async function answerOne(question, rawAnswer) {
    if (question.type === 'choice') {
      let given = rawAnswer;
      if (typeof given === 'string' && /^[A-Da-d]$/.test(given.trim())) given = given.trim().toUpperCase().charCodeAt(0) - 65;
      given = Number(given);
      if (!Number.isInteger(given) || given < 0 || given >= question.options.length) throw new HttpError('请选择一个有效选项。', 400);
      const correct = given === question.answer;
      return { answer: given, score: correct ? 1 : 0, correct, feedback: correct ? '回答正确。' : '这次没有选对，看看解析再记牢它。' };
    }
    const answer = cleanStr(String(rawAnswer ?? ''), 3000);
    if (answer.length < 1) throw new HttpError('请先写下你的答案。', 400);
    const graded = await gradeShort(question.question, question.answer, answer);
    return { answer, ...graded };
  }

  function searchExtractionOptions() {
    let deepFetch;
    try {
      const web = ctx.get('web');
      const fetchProviders = web?.listProviders?.().fetch || [];
      if (fetchProviders.some((p) => p.id === 'deepseek-fetch-api')) deepFetch = (url) => web.fetch({ url, provider: 'deepseek-fetch-api' });
    } catch { /* direct HTTP, Jina and the local browser remain available */ }
    return deepFetch ? { deepFetch } : {};
  }

  async function extractSearchSource(url) {
    return extractFromUrl(url, searchExtractionOptions());
  }

  function previewOfSource(extracted, requestedUrl, source = {}) {
    const url = canonicalUrl(requestedUrl);
    return {
      id: source.id || '',
      url, title: String(extracted.title || source.title || sourceSite(url) || '网页').slice(0, 240),
      site: source.site || sourceSite(url), kind: source.kind || sourceKind(url),
      content: String(extracted.content || '').slice(0, 64000),
      blocks: trimPreviewBlocks(extracted.blocks || []),
      excerpt: String(extracted.excerpt || '').slice(0, 600),
      extraction: extracted.extraction && typeof extracted.extraction === 'object' ? { ...extracted.extraction } : {},
      fetchedAt: stamp(),
    };
  }

  function registerRoute(route) {
    // The host route dispatcher is intentionally thin, so every plugin route
    // owns its error contract: the client always receives a JSON { error } body.
    return ctx.webServer.register({ ...route, handler: async (req, res) => {
      try { await route.handler(req, res); }
      catch (error) {
        if (res.headersSent || res.writableEnded) { try { res.end(); } catch { /* already closed */ } return; }
        const status = Number(error?.status) || (error?.tooLarge ? 413 : 500);
        let message = error instanceof HttpError || error?.name === 'AiError'
          ? (error.message || '请求失败，请重试。')
          : (error?.code === 'ENOENT' ? '文件不存在或已被移动。' : '操作失败，请稍后重试。');
        if (status >= 500 && !(error?.name === 'AiError')) console.warn('[knowledge-os] route error:', route.path, error?.stack || error);
        json(res, status, { error: message });
      }
    } });
  }

  const disposers = [
    registerRoute({ kind: 'exact', path: `${API}/health`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      let ready = true, model = null;
      try { const sel = ai.selection(); model = sel.model; } catch { ready = false; }
      json(res, 200, { ok: true, name, version: VERSION, aiReady: ready, model, dataDir: dir });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/snapshot`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      json(res, 200, store.read(snapshotOf));
    } }),

    registerRoute({ kind: 'exact', path: `${API}/engine`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const out = { version: VERSION, vision: false, model: null, webSearch: false, attachments: !!ctx.get('attachments'), providers: null, ai: true, error: null };
      try {
        const sel = ai.selection(); out.model = sel.model;
        const info = await ctx.llm.resolveModelInfo(sel.provider, sel.model);
        out.vision = !!info?.inputModalities?.includes('image');
        out.context = info?.context?.contextWindow || null;
      } catch (error) { out.error = friendlyAiError(error); }
      try {
        const web = ctx.get('web');
        if (web) {
          out.providers = web.listProviders();
          out.webSearch = !!(out.providers?.search?.length || out.providers?.fetch?.length);
        }
      } catch (error) { out.webError = String(error?.message || error); }
      json(res, 200, out);
    } }),

    registerRoute({ kind: 'exact', path: `${API}/import`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const kind = body.kind;
      let extracted, sourceUrl = null, fileName = null, mime = '', size = 0, fileStored = null, buffer = null, title = '未命名资料', rawText = '';
      const extractOrExplain = async (work) => {
        try { return await work(); }
        catch (error) { throw new HttpError(error?.message || '没有读取到可用内容，请检查文件或链接。', 422); }
      };
      if (kind === 'url') {
        let deepFetch, webSearch;
        try {
          const web = ctx.get('web');
          const fetchProviders = web?.listProviders?.().fetch || [];
          if (fetchProviders.some((p) => p.id === 'deepseek-fetch-api')) deepFetch = (url) => web.fetch({ url, provider: 'deepseek-fetch-api' });
          if (typeof web?.search === 'function') webSearch = (query) => web.search({ query, maxResults: 6 });
        } catch { /* optional web fallbacks */ }
        extracted = await extractOrExplain(() => extractFromUrl(body.url, { ...(deepFetch ? { deepFetch } : {}), ...(webSearch ? { webSearch } : {}) }));
        sourceUrl = extracted.sourceUrl || body.url;
        title = extracted.title || new URL(sourceUrl).hostname;
        mime = extracted.mime || 'text/html'; size = extracted.size || 0;
      } else if (kind === 'file') {
        if (typeof body.dataBase64 !== 'string' || !body.dataBase64) throw new HttpError('没有收到文件内容。', 400);
        const encodedLength = body.dataBase64.length;
        if (encodedLength > MAX_BODY) throw new HttpError('文件超过 45 MB 上限。', 413);
        buffer = Buffer.from(body.dataBase64, 'base64');
        fileName = cleanStr(body.name, 240) || '未命名资料';
        mime = cleanStr(body.mime, 120);
        extracted = await extractOrExplain(() => extractFromFile(buffer, fileName, mime));
        title = extracted.title || fileName; size = buffer.length;
      } else if (kind === 'text') {
        title = cleanStr(body.title, 200) || '未命名笔记';
        rawText = typeof body.text === 'string' ? body.text.trim() : '';
        if (rawText.length < 1) throw new HttpError('请粘贴需要整理的文本。', 400);
        if (rawText.length > 1500000) throw new HttpError('文本过长，请分成多份导入。', 413);
        // Pasted text may be a single paragraph or a full Markdown document; parse
        // it in-process (no temporary file round trip) so even short notes import.
        const textBlocks = blocksFromText(rawText);
        extracted = { title, blocks: textBlocks, content: contentFromBlocks(textBlocks) };
        size = Buffer.byteLength(rawText, 'utf8'); mime = 'text/markdown';
      } else throw new HttpError('未知的导入类型。', 400);

      const pendingCount = Array.isArray(extracted.pendingImages) ? extracted.pendingImages.length : 0;
      const materialized = pendingCount
        ? await materializeImages(extracted.blocks || [], extracted.pendingImages, { referer: extracted.sourceUrl || undefined })
        : { blocks: extracted.blocks || [], assets: [], imagesSkipped: 0 };
      const mathNormalized = normalizeBlocksMath(materialized.blocks);
      const blocks = mathNormalized.blocks;
      const content = contentFromBlocks(blocks);
      if (!content.trim() && !blocks.some((b) => b.type === 'image')) {
        throw new HttpError(pendingCount ? '资料里的图片未能下载或格式不受支持，也没有可读文字。请换用原始 PDF / 图片文件上传。' : '没有读取到可以保存的内容，请检查链接或文件后重试。', 422);
      }
      const assetsToStore = materialized.assets.map(({ data, ...meta }) => meta);
      for (const asset of materialized.assets) fs.writeFileSync(path.join(store.assetsDir, path.basename(asset.file)), asset.data);
      const originalExtraction = extracted.extraction && typeof extracted.extraction === 'object' ? extracted.extraction : {};
      const extraction = {
        ...originalExtraction,
        method: originalExtraction.method || (kind === 'text' ? 'text' : kind === 'file' ? 'file' : 'direct'),
        label: originalExtraction.label || (kind === 'text' ? '粘贴文本' : ''),
        fallback: !!originalExtraction.fallback,
        imagesFound: pendingCount, imagesStored: assetsToStore.length,
        imagesSkipped: Math.max(0, pendingCount - assetsToStore.length),
        needsVision: !!(pendingCount || originalExtraction.needsVision),
      };
      const now = stamp();
      const docId = id();
      if (buffer) {
        const ext = (path.extname(String(fileName || '')).replace(/[^a-zA-Z0-9.]/g, '') || '.bin').slice(0, 10);
        fileStored = `${docId}${ext}`;
        fs.writeFileSync(path.join(store.filesDir, fileStored), buffer);
      }
      const doc = {
        id: docId, title: cleanStr(title, 200) || '未命名资料', sourceType: kind, sourceUrl, fileName, mime,
        size: buffer ? buffer.length : size || (kind === 'text' ? Buffer.byteLength(rawText || extracted.content || '', 'utf8') : size),
        fileStored, content, blocks, assets: assetsToStore, mathCount: mathNormalized.mathCount || 0, extraction,
        summary: '', tags: guessTags(title, content, sourceUrl || ''), concepts: [],
        readingMinutes: estimateReadMinutes(content), aiStatus: 'idle', aiError: null,
        titleLocked: false, tagsLocked: false, createdAt: now, updatedAt: now, lastOpenedAt: null,
      };
      store.mutate((state) => { state.documents.unshift(doc); pushActivity(state, 'import', { docId, title: doc.title, sourceType: kind }); });
      json(res, 201, { doc: publicDoc(doc) });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/doc`, handler: async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost');
      if (req.method === 'GET') {
        if (!trusted(req)) { json(res, 403, { error: '请求来源不被允许。' }); return; }
        const doc = store.mutate((state) => {
          const found = needDoc(state, url.searchParams.get('id'));
          found.lastOpenedAt = stamp(); state.settings.lastDocId = found.id;
          state.activity.push({ id: id(), type: 'opened', at: found.lastOpenedAt, docId: found.id });
          if (state.activity.length > 500) state.activity.splice(0, state.activity.length - 500);
          return structuredClone(found);
        });
        json(res, 200, { doc, notes: store.read((s) => s.notes.filter((n) => n.docId === doc.id)), cards: store.read((s) => s.cards.filter((c) => c.docId === doc.id)) });
        return;
      }
      if (req.method !== 'POST') { json(res, 405, { error: 'Method not allowed' }); return; }
      if (!trusted(req)) { json(res, 403, { error: '请求来源不被允许。' }); return; }
      const body = await readJson(req);
      const updated = store.mutate((state) => {
        const doc = needDoc(state, body.id);
        if (typeof body.title === 'string' && body.title.trim()) { doc.title = cleanStr(body.title, 200); doc.titleLocked = true; }
        if (body.tags !== undefined) { doc.tags = cleanTags(body.tags, doc.tags); doc.tagsLocked = true; }
        if (body.unlockTags === true) doc.tagsLocked = false;
        if (typeof body.summary === 'string') doc.summary = cleanStr(body.summary, 3000);
        if (body.concepts !== undefined) doc.concepts = cleanConcepts(body.concepts);
        if (body.opened === true) { doc.lastOpenedAt = stamp(); state.settings.lastDocId = doc.id; }
        doc.updatedAt = stamp();
        return publicDoc(doc);
      });
      json(res, 200, { doc: updated });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/doc/delete`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const removed = store.mutate((state) => {
        const index = state.documents.findIndex((d) => d.id === body.id);
        if (index < 0) throw new HttpError('资料不存在或已被删除。', 404);
        const [doc] = state.documents.splice(index, 1);
        state.notes = state.notes.filter((n) => n.docId !== body.id);
        state.cards = state.cards.filter((c) => c.docId !== body.id);
        for (const task of state.tasks) if (task.docId === body.id) task.docId = null;
        if (state.settings.lastDocId === body.id) {
          const recent = [...state.documents].sort((a, b) => String(b.lastOpenedAt || b.createdAt).localeCompare(String(a.lastOpenedAt || a.createdAt)))[0];
          state.settings.lastDocId = recent?.id || null;
        }
        if (doc.fileStored) { try { fs.unlinkSync(store.filePath(doc.fileStored)); } catch { /* no file */ } }
        for (const asset of doc.assets || []) { try { fs.unlinkSync(store.assetPath(asset)); } catch { /* already gone */ } }
        pushActivity(state, 'doc_deleted', { title: doc.title });
        return true;
      });
      json(res, 200, { ok: removed });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/file`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const url = new URL(req.url || '/', 'http://localhost');
      let doc;
      try { doc = store.read((state) => structuredClone(needDoc(state, url.searchParams.get('id')))); }
      catch (error) { json(res, error.status || 404, { error: error.message }); return; }
      if (!doc.fileStored) { json(res, 404, { error: '该资料没有原始文件。' }); return; }
      const file = path.join(store.filesDir, doc.fileStored);
      if (!fs.existsSync(file)) { json(res, 404, { error: '原始文件已不在本地。' }); return; }
      const stat = fs.statSync(file);
      const ext = path.extname(String(doc.fileStored || '')).toLowerCase();
      const inlineType = SAFE_INLINE_TYPES.get(ext);
      res.statusCode = 200;
      res.setHeader('Content-Type', inlineType || 'application/octet-stream');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `${inlineType ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.fileName || doc.fileStored)}`);
      res.setHeader('Cache-Control', 'private, max-age=300');
      fs.createReadStream(file).pipe(res);
    } }),

    registerRoute({ kind: 'exact', path: `${API}/asset`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const url = new URL(req.url || '/', 'http://localhost');
      const docId = url.searchParams.get('doc') || '';
      const assetId = url.searchParams.get('id') || '';
      const asset = store.read((state) => {
        const doc = state.documents.find((d) => d.id === docId);
        const found = doc?.assets?.find((a) => a.id === assetId);
        return found ? { ...found } : null;
      });
      if (!asset) { json(res, 404, { error: '图片不存在或已随资料删除。' }); return; }
      if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(asset.mime)) { json(res, 404, { error: '图片格式不受支持。' }); return; }
      const file = store.assetPath(asset);
      if (!fs.existsSync(file)) { json(res, 404, { error: '图片文件已不在本地。' }); return; }
      const stat = fs.statSync(file);
      res.statusCode = 200;
      res.setHeader('Content-Type', asset.mime);
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Cache-Control', 'private, max-age=86400, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(asset.file)}`);
      fs.createReadStream(file).pipe(res);
    } }),

    registerRoute({ kind: 'exact', path: `${API}/assets/katex/katex.min.css`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const file = path.join(KATEX_DIST, 'katex.min.css');
      const stat = fs.statSync(file);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      fs.createReadStream(file).pipe(res);
    } }),

    registerRoute({ kind: 'exact', path: `${API}/doc/export`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const url = new URL(req.url || '/', 'http://localhost');
      const docId = url.searchParams.get('id');
      const data = store.read((state) => {
        const doc = needDoc(state, docId);
        const notes = state.notes.filter((n) => n.docId === doc.id);
        const lines = [`# ${doc.title}`, ''];
        if (doc.sourceUrl) lines.push(`> 来源：${doc.sourceUrl}`, '');
        if (doc.tags?.length) lines.push(`**标签：** ${doc.tags.map((t) => `#${t}`).join(' ')}`, '');
        if (doc.summary) lines.push('## AI 摘要', '', doc.summary, '');
        if (doc.concepts?.length) lines.push(`**核心概念：** ${doc.concepts.join('、')}`, '');
        lines.push('## 我的笔记', '');
        if (notes.length) for (const n of notes) { if (n.quote) lines.push(`> ${String(n.quote).replace(/\n/g, '\n> ')}`, ''); lines.push(n.text || '', '', `_记录于 ${n.createdAt}_`, ''); }
        else lines.push('_还没有笔记。_', '');
        lines.push('---', '', '## 原文', '', doc.content || '', '');
        return { title: doc.title, markdown: lines.join('\n') };
      });
      const safe = data.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) || 'knowledge-note';
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(`${safe}.md`)}`);
      res.end(data.markdown);
    } }),

    registerRoute({ kind: 'exact', path: `${API}/export/backup`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const body = store.read((state) => JSON.stringify(state, null, 2));
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(`knowledge-os-backup-${new Date().toISOString().slice(0, 10)}.json`)}`);
      res.end(body);
    } }),

    registerRoute({ kind: 'exact', path: `${API}/note`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const note = store.mutate((state) => {
        const text = cleanStr(body.text, 30000);
        if (!text) throw new HttpError('笔记内容不能为空。', 400);
        const docId = body.docId || null;
        if (docId) needDoc(state, docId);
        let target = body.id ? state.notes.find((n) => n.id === body.id) : null;
        const now = stamp();
        if (target) {
          target.text = text;
          if (body.quote !== undefined) target.quote = cleanStr(body.quote, 5000);
          target.updatedAt = now;
        } else {
          target = { id: id(), docId, quote: cleanStr(body.quote, 5000), text, origin: body.origin === 'ai' ? 'ai' : 'user', createdAt: now, updatedAt: now };
          state.notes.push(target);
        }
        return { ...target };
      });
      json(res, 200, { note });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/note/delete`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      store.mutate((state) => { state.notes = state.notes.filter((n) => n.id !== body.id); });
      json(res, 200, { ok: true });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/task`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const task = store.mutate((state) => {
        let target = body.id ? state.tasks.find((t) => t.id === body.id) : null;
        if (!target) {
          if (!body.title || !cleanStr(body.title, 140)) throw new HttpError('请填写任务名称。', 400);
          if (!isDate(body.date)) throw new HttpError('请选择有效的日期。', 400);
          target = { id: id(), title: cleanStr(body.title, 140), date: body.date, time: '', minutes: 30, kind: 'read', docId: null, reason: '', status: 'todo', source: 'manual', createdAt: stamp() };
          state.tasks.push(target);
        }
        if (body.title !== undefined) { if (!cleanStr(body.title, 140)) throw new HttpError('任务名称不能为空。', 400); target.title = cleanStr(body.title, 140); }
        if (body.date !== undefined) { if (!isDate(body.date)) throw new HttpError('日期格式不正确。', 400); target.date = body.date; }
        if (body.time !== undefined) target.time = isTime(body.time) ? body.time : '';
        if (body.minutes !== undefined) target.minutes = Math.max(5, Math.min(480, Number(body.minutes) || 30));
        if (body.kind !== undefined && ['read', 'review', 'practice', 'other'].includes(body.kind)) target.kind = body.kind;
        if (body.docId !== undefined) target.docId = body.docId && state.documents.some((d) => d.id === body.docId) ? body.docId : null;
        if (body.reason !== undefined) target.reason = cleanStr(body.reason, 300);
        target.updatedAt = stamp();
        return { ...target };
      });
      json(res, 200, { task });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/task/toggle`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const task = store.mutate((state) => {
        const target = state.tasks.find((t) => t.id === body.id);
        if (!target) throw new HttpError('任务不存在。', 404);
        target.status = body.status === 'todo' || body.status === 'done' ? body.status : (target.status === 'done' ? 'todo' : 'done');
        target.completedAt = target.status === 'done' ? stamp() : null;
        target.updatedAt = stamp();
        pushActivity(state, target.status === 'done' ? 'task_done' : 'task_reopened', { docId: target.docId || null, refId: target.id });
        return { ...target };
      });
      json(res, 200, { task });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/task/delete`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      store.mutate((state) => { state.tasks = state.tasks.filter((t) => t.id !== body.id); });
      json(res, 200, { ok: true });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/task/postpone`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      if (!isDate(body.toDate)) throw new HttpError('请选择目标日期。', 400);
      const moved = store.mutate((state) => {
        const ids = [];
        for (const t of state.tasks) if (t.status === 'todo' && t.date < body.toDate) { t.date = body.toDate; t.updatedAt = stamp(); ids.push(t.id); }
        if (ids.length) pushActivity(state, 'tasks_postponed', { count: ids.length });
        return ids;
      });
      json(res, 200, { moved: moved.length, ids: moved });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/card`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const card = store.mutate((state) => {
        const front = cleanStr(body.front, 3000), back = cleanStr(body.back, 6000);
        if (!front || !back) throw new HttpError('闪卡的正面和背面都不能为空。', 400);
        const docId = body.docId && state.documents.some((d) => d.id === body.docId) ? body.docId : null;
        const target = { id: id(), docId, kind: 'flashcard', front, back, concept: cleanStr(body.concept, 80), sourceQuote: cleanStr(body.sourceQuote, 5000), createdAt: stamp(), fsrs: newFsrs() };
        state.cards.push(target);
        pushActivity(state, 'card_created', { docId, refId: target.id });
        return { ...target };
      });
      json(res, 200, { card });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/card/review`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const ratingValue = RATINGS[body.rating];
      if (!ratingValue) throw new HttpError('不支持的复习评分。', 400);
      const card = store.mutate((state) => {
        const target = state.cards.find((c) => c.id === body.id);
        if (!target) throw new HttpError('闪卡不存在或已被删除。', 404);
        const revived = reviveFsrs(target.fsrs);
        let result;
        try { result = scheduler.repeat(revived, new Date(), ratingValue); }
        catch (error) { throw new HttpError(`排程更新失败：${error.message}`, 500); }
        const next = result[ratingValue].card;
        target.fsrs = serializeCardDates(next);
        target.lastReviewedAt = stamp();
        pushActivity(state, 'card_reviewed', { docId: target.docId || null, refId: target.id, rating: body.rating });
        return { ...target };
      });
      json(res, 200, { card });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/card/delete`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      store.mutate((state) => { state.cards = state.cards.filter((c) => c.id !== body.id); });
      json(res, 200, { ok: true });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/ai/enrich`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const docId = body.id;
      const snapshot = store.read((state) => structuredClone(needDoc(state, docId)));
      if (inflightEnrich.has(docId) || snapshot.aiStatus === 'pending') throw new AiError('AI 正在整理这份资料，请稍候。', 409);
      inflightEnrich.add(docId);
      store.mutate((state) => { const d = needDoc(state, docId); d.aiStatus = 'pending'; d.aiError = null; });
      try {
        let working = snapshot;
        if (working.aiDeepVersion !== DEEP_VERSION || working.deepNeedsRetry) {
          working = await deepParseDocument({ ai, doc: working, store, stamp, cleanStr });
          working = store.mutate((state) => {
            const d = needDoc(state, docId);
            for (const key of ['blocks', 'content', 'sourceBlocks', 'assetNotes', 'mathCount', 'readingMinutes', 'aiDeepVersion', 'deepParsedAt', 'deepStats', 'deepWarnings', 'deepNeedsRetry']) d[key] = working[key];
            d.updatedAt = stamp();
            return structuredClone(d);
          });
        }
        const result = await ai.json({
          system: '你是严谨、简洁的学习资料整理助手。你只输出一个合法 JSON 对象，不输出 Markdown 代码块或任何额外文字。不要编造原文没有的信息。',
          prompt: `请整理下面这份学习资料，帮助学习者快速抓重点并建立知识结构。

资料标题：${working.title}
${working.sourceUrl ? `来源：${working.sourceUrl}` : ''}
原文（可能被截断）：
${working.content.slice(0, 14000)}

请只输出：
{"title":"准确、简洁的中文标题（若原标题已是好标题可保留，最多 40 字）","summary":"2-4 句中文摘要：这份资料讲什么、核心结论/方法是什么、适合谁读","tags":["3 到 5 个简短主题标签，不带 #"],"concepts":["4 到 8 个核心概念或术语，每个尽量 2-10 个字"]}`,
          maxTokens: 1500, temperature: 0.2,
        });
        const summary = cleanStr(result.summary, 1800);
        if (!summary) throw new AiError('AI 没有返回有效的摘要，请重试。');
        const tags = cleanTags(result.tags, []);
        const concepts = cleanConcepts(result.concepts);
        const title = cleanStr(result.title, 100);
        const updated = store.mutate((state) => {
          const doc = state.documents.find((d) => d.id === docId);
          if (!doc) return null;
          doc.summary = summary;
          if (!doc.titleLocked && title) doc.title = title;
          if (!doc.tagsLocked && tags.length) doc.tags = tags;
          doc.concepts = concepts;
          doc.aiStatus = 'done'; doc.aiError = null; doc.aiEnrichedAt = stamp(); doc.updatedAt = stamp();
          pushActivity(state, 'ai_enriched', { docId, title: doc.title });
          return publicDoc(doc);
        });
        if (!updated) throw new HttpError('资料在整理期间被删除了。', 404);
        json(res, 200, { doc: updated });
      } catch (error) {
        const message = friendlyAiError(error);
        try { store.mutate((state) => { const d = state.documents.find((x) => x.id === docId); if (d) { d.aiStatus = 'error'; d.aiError = message; } }); } catch { /* ignore */ }
        throw error;
      } finally { inflightEnrich.delete(docId); }
    } }),

    registerRoute({ kind: 'exact', path: `${API}/ai/cards`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const docId = body.docId || null;
      const quote = cleanStr(body.quote, 5000);
      if (!quote) throw new HttpError('请先选中要生成闪卡的文字。', 400);
      const doc = docId ? store.read((s) => structuredClone(needDoc(s, docId))) : null;
      const result = await ai.json({
        system: '你是学习闪卡设计专家。只输出一个合法 JSON 对象，不输出代码块或解释。闪卡应满足最小信息原则，正面问题明确，背面准确简洁。',
        prompt: `根据以下选中内容，生成 1 到 2 张高质量学习闪卡。每张只考一个概念或一个推理步骤，优先考查理解而不是逐字背诵。不能编造原文没有的信息。

${doc ? `资料：《${doc.title}》\n` : ''}选中内容：
${quote}
${body.context ? `\n上下文：\n${cleanStr(body.context, 2500)}` : ''}

只输出 JSON：{"cards":[{"front":"闪卡正面：一个明确的问题","back":"闪卡背面：准确、完整的答案/解释","concept":"所属概念（简短）"}]}`,
        maxTokens: 1200, temperature: 0.25,
      });
      const rawCards = Array.isArray(result.cards) ? result.cards : [];
      const cards = [];
      for (const raw of rawCards.slice(0, 3)) {
        const front = cleanStr(raw?.front, 1200), back = cleanStr(raw?.back, 2500);
        if (!front || !back) continue;
        cards.push({ front, back, concept: cleanStr(raw?.concept, 60) || doc?.tags?.[0] || '' });
      }
      if (!cards.length) throw new AiError('AI 没有生成有效闪卡，请重试。');
      const created = store.mutate((state) => {
        const now = stamp();
        const made = cards.map((c) => ({ id: id(), docId: doc ? doc.id : null, kind: 'flashcard', front: c.front, back: c.back, concept: c.concept, sourceQuote: quote, createdAt: now, fsrs: newFsrs() }));
        state.cards.push(...made);
        pushActivity(state, 'cards_created', { docId: doc?.id || null, count: made.length });
        return made;
      });
      json(res, 200, { cards: created });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/ai/plan`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      if (!isDate(body.startDate)) throw new HttpError('缺少有效的开始日期。', 400);
      const days = Math.max(3, Math.min(14, Number(body.days) || 7));
      const goal = cleanStr(body.goal, 1000) || '每天最多 60 分钟，先复习到期与薄弱内容，再推进新资料，任务量适中。';
      const startDate = body.startDate;
      const allowedDates = Array.from({ length: days }, (_, i) => addDays(startDate, i));
      const context = store.read((state) => {
        const docs = state.documents.slice(0, 10).map((d) => ({ id: d.id, title: d.title, summary: d.summary || '（未整理）', tags: d.tags, minutes: d.readingMinutes }));
        const overdue = state.tasks.filter((t) => t.status === 'todo' && t.date < startDate).map((t) => ({ title: t.title, date: t.date, minutes: t.minutes }));
        const dueCards = state.cards.filter((c) => new Date(c.fsrs?.due || 0).getTime() <= Date.now()).length;
        const mistakes = state.cards.filter((c) => c.kind === 'mistake').length;
        const recent = state.quizzes.filter((q) => q.submittedAt).slice(-5).map((q) => ({ title: q.title, score: q.score }));
        return { docs, overdue, dueCards, mistakes, recent };
      });
      const result = await ai.json({
        system: '你是一位懂得认知科学的学习规划教练。你只输出一个合法 JSON 对象，不要 Markdown 代码块或额外文字。计划必须现实、具体、可执行，优先帮助学生形成“复习到期→巩固薄弱→学习新内容→检测”的闭环。',
        prompt: `请根据学生当前的学习状态与目标，制定未来 ${days} 天的学习计划。

今天是 ${startDate}。可安排的日期只能是：${allowedDates.join('、')}。
学生的排程要求/目标：${goal}

当前资料：
${JSON.stringify(context.docs)}

待处理的逾期任务：${JSON.stringify(context.overdue)}
当前到期闪卡约 ${context.dueCards} 张；错题约 ${context.mistakes} 道；最近检测：${JSON.stringify(context.recent)}

约束：
- 每项任务 15–90 分钟；每天总时长尊重学生的要求；不要把一天排满，留出休息和缓冲。
- 日期必须在上面的可安排日期中；没有安排任务的日期可以省略。
- kind 只能是 read（学习/阅读资料）、review（复习闪卡/错题）、practice（检测/练习）、other。
- 如果安排资料相关任务，docId 必须使用当前资料里真实存在的 id，或为 null。
- 标题具体可执行（例如“读《xxx》第 1 节并记 3 条笔记”，不要只写“学习”）；reason 用一句学生能懂的话说明为什么这样安排。
- 优先处理逾期任务和到期复习，再安排新内容；在学新内容后适合安排一次小检测。
- time 用 24 小时制 HH:mm，可合理默认在晚间或上午，但不要与学生明确要求冲突；如果无偏好可分散安排。

只输出：
{"coach":"一句具体、温和、不鸡血的策略建议，最多 60 字","tasks":[{"date":"YYYY-MM-DD","time":"HH:mm","minutes":30,"kind":"read","title":"...","reason":"...","docId":"真实 id 或 null"}]}`,
        maxTokens: 3600, temperature: 0.35,
      });
      const rawTasks = Array.isArray(result.tasks) ? result.tasks : [];
      const tasks = [];
      for (const raw of rawTasks.slice(0, days * 5)) {
        if (!allowedDates.includes(raw?.date)) continue;
        const title = cleanStr(raw.title, 100);
        if (!title) continue;
        const minutes = Math.max(10, Math.min(120, Math.round(Number(raw.minutes) || 30)));
        const kind = ['read', 'review', 'practice', 'other'].includes(raw.kind) ? raw.kind : 'other';
        const docId = raw.docId && context.docs.some((d) => d.id === raw.docId) ? raw.docId : null;
        tasks.push({ date: raw.date, time: isTime(raw.time) ? raw.time : '', minutes, kind, title, reason: cleanStr(raw.reason, 180), docId });
      }
      if (!tasks.length) throw new AiError('AI 没有返回可用的学习安排，请调整目标后重试。');
      json(res, 200, { plan: { coach: cleanStr(result.coach, 180), tasks, startDate, days } });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/plan/apply`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const input = Array.isArray(body.tasks) ? body.tasks.slice(0, 80) : [];
      if (!input.length) throw new HttpError('计划中没有可应用的任务。', 400);
      const planId = id();
      const created = store.mutate((state) => {
        const now = stamp();
        const made = [];
        for (const raw of input) {
          if (!isDate(raw.date) || !cleanStr(raw.title, 120)) continue;
          const task = { id: id(), title: cleanStr(raw.title, 120), date: raw.date, time: isTime(raw.time) ? raw.time : '', minutes: Math.max(5, Math.min(180, Number(raw.minutes) || 30)), kind: ['read', 'review', 'practice', 'other'].includes(raw.kind) ? raw.kind : 'other', docId: raw.docId && state.documents.some((d) => d.id === raw.docId) ? raw.docId : null, reason: cleanStr(raw.reason, 240), status: 'todo', source: 'ai', planId, createdAt: now };
          state.tasks.push(task); made.push({ ...task });
        }
        if (made.length) pushActivity(state, 'plan_applied', { count: made.length });
        return made;
      });
      if (!created.length) throw new HttpError('计划中的任务格式无效。', 400);
      json(res, 200, { planId, tasks: created });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/plan/undo`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const removed = store.mutate((state) => {
        const before = state.tasks.length;
        state.tasks = state.tasks.filter((t) => !(t.source === 'ai' && t.planId === body.planId && t.status !== 'done'));
        return before - state.tasks.length;
      });
      json(res, 200, { removed });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/ai/quiz`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const scope = ['doc', 'all', 'mistakes'].includes(body.scope) ? body.scope : 'doc';
      const count = Math.max(1, Math.min(10, Number(body.count) || 5));
      const mode = body.mode === 'exam' ? 'exam' : 'practice';
      const difficulty = ['easy', 'medium', 'hard'].includes(body.difficulty) ? body.difficulty : 'auto';
      const context = store.read((state) => {
        let material = '', basis = '', docId = null, label = '';
        if (scope === 'doc') {
          const doc = needDoc(state, body.docId);
          docId = doc.id; label = doc.title;
          material = documentContext(doc, 11000);
          basis = '刚学过的资料（优先考查这份资料）';
        } else if (scope === 'all') {
          const docs = state.documents.slice(0, 8);
          if (!docs.length) throw new HttpError('知识库还是空的，先导入一份资料吧。', 400);
          material = docs.map((d, i) => `【资料 ${i + 1}】\n${documentContext(d, 2500)}`).join('\n\n');
          basis = '综合检测：覆盖多份资料'; label = '综合检测';
        } else {
          const mistakes = state.cards.filter((c) => c.kind === 'mistake').slice(-30);
          if (!mistakes.length) throw new HttpError('还没有错题。先做一次检测，错题会自动进入这里。', 400);
          const docs = state.documents.filter((d) => mistakes.some((c) => c.docId === d.id));
          material = `错题记录（正面是曾做错的题，背面含正确答案与解析）：\n${mistakes.map((c, i) => `${i + 1}. ${c.front}\n答案/解析：${c.back}`).join('\n\n')}\n\n${docs.slice(0, 5).map((d) => `参考：${documentContext(d, 1200)}`).join('\n\n')}`;
          basis = '错题重练：围绕学生曾做错的知识点出同类新题，不要照抄原题，要换角度检查是否真正掌握'; label = '错题重练';
        }
        return { material, basis, docId, label };
      });
      const shortRule = count >= 3 ? '至少包含 1 道 short（简答题），但不能全是简答题；建议只有 1 道 short，其余为 choice。' : '可以全部出 choice。';
      const result = await ai.json({
        system: '你是一位严谨、专业的命题老师，擅长形成性评价。你只输出一个合法 JSON 对象，不输出 Markdown 代码块或任何额外文字。所有题目必须能从材料得到依据，不出文字游戏和偏题。',
        prompt: `请基于下面的学习材料出一套中文检测题。${context.basis}。

${context.material}

要求：
- 共 ${count} 道题。题型只能是 "choice"（单项选择）或 "short"（简答）。${shortRule}
- choice 题必须有 4 个互不相同的选项、且恰好 1 个正确；"answer" 必须是正确选项的整数下标（0、1、2 或 3），不要返回字母。错误选项要有迷惑性但确实错误。
- short 题考查解释、比较或应用；"answer" 用中文写出参考答案的关键要点；"explanation" 写出得分点。
- 题目难度分布：${difficulty === 'auto' ? '根据材料难度合理分布（约 40% 基础记忆/理解、40% 应用分析、20% 较难综合）' : difficulty}。避免同一知识点重复考，避免只能靠猜测的题。
- difficulty 只能是 easy / medium / hard。每题给出一个简短 concept（知识点）。
- 题目和解析使用简体中文（专有名词可保留英文）。不要泄露答案到题干中。

只输出下面结构的 JSON：
{"title":"这套检测的简短标题","questions":[{"type":"choice","question":"...","options":["A...","B...","C...","D..."],"answer":0,"explanation":"为什么正确及为什么其他选项不正确","concept":"...","difficulty":"medium"},{"type":"short","question":"...","options":[],"answer":"参考答案要点","explanation":"得分点","concept":"...","difficulty":"hard"}]}`,
        maxTokens: 4200, temperature: 0.35,
      });
      const questions = [];
      for (const raw of Array.isArray(result.questions) ? result.questions : []) {
        if (questions.length >= count) break;
        const type = raw?.type === 'short' ? 'short' : raw?.type === 'choice' ? 'choice' : null;
        if (!type) continue;
        const question = cleanStr(raw.question, 2000);
        if (!question) continue;
        const concept = cleanStr(raw.concept, 60); const difficultyTag = ['easy', 'medium', 'hard'].includes(raw.difficulty) ? raw.difficulty : 'medium';
        const explanation = cleanStr(raw.explanation, 3000);
        if (type === 'choice') {
          const options = Array.isArray(raw.options) ? raw.options.map((o) => cleanStr(String(o ?? ''), 500)).filter(Boolean) : [];
          if (options.length < 2 || options.length > 6) continue;
          let ans = raw.answer;
          if (typeof ans === 'string') { const t = ans.trim(); if (/^[A-Fa-f]$/.test(t)) ans = t.toUpperCase().charCodeAt(0) - 65; else ans = Number(t); }
          if (!Number.isInteger(ans) || ans < 0 || ans >= options.length) continue;
          if (new Set(options).size < options.length) continue;
          questions.push({ id: id(), type, question, options, answer: ans, explanation, concept, difficulty: difficultyTag });
        } else {
          const reference = cleanStr(String(raw.answer ?? ''), 2500);
          if (!reference) continue;
          questions.push({ id: id(), type, question, options: [], answer: reference, explanation, concept, difficulty: difficultyTag });
        }
      }
      if (!questions.length) throw new AiError('AI 没有生成有效题目，请重试。');
      questions.forEach((q, i) => { q.id = `q${i + 1}`; });
      const quiz = { id: id(), title: cleanStr(result.title, 100) || context.label, scope, mode, docId: context.docId, createdAt: stamp(), questions, answers: {}, submittedAt: null, score: null, correctCount: null };
      store.mutate((state) => {
        state.quizzes.push(quiz);
        if (state.quizzes.length > 30) state.quizzes.splice(0, state.quizzes.length - 30);
        pushActivity(state, 'quiz_created', { docId: context.docId, refId: quiz.id, total: questions.length });
      });
      json(res, 200, { quiz: publicQuiz(quiz, false) });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/quiz/answer`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const index = Number(body.index);
      const snapshot = store.read((state) => {
        const quiz = state.quizzes.find((q) => q.id === body.quizId);
        if (!quiz) throw new HttpError('检测不存在或已过期，请重新生成。', 404);
        if (quiz.mode !== 'practice') throw new HttpError('这套题是考试模式，请交卷后统一批改。', 400);
        if (!Number.isInteger(index) || index < 0 || index >= quiz.questions.length) throw new HttpError('题目序号无效。', 400);
        return { question: structuredClone(quiz.questions[index]), existing: quiz.answers?.[index] ? structuredClone(quiz.answers[index]) : null };
      });
      if (snapshot.existing) {
        const existing = snapshot.existing;
        const done = store.read((s) => { const q = s.quizzes.find((x) => x.id === body.quizId); return !!(q && q.submittedAt); });
        const report = done ? store.read((s) => reportOf(s.quizzes.find((x) => x.id === body.quizId))) : undefined;
        json(res, 200, { index, result: { index, correct: existing.correct, score: existing.score, feedback: existing.feedback, correctAnswerText: snapshot.question.type === 'choice' ? snapshot.question.options[snapshot.question.answer] : snapshot.question.answer, explanation: snapshot.question.explanation, concept: snapshot.question.concept }, completed: done, report });
        return;
      }
      const graded = await answerOne(snapshot.question, body.answer);
      const output = store.mutate((state) => {
        const quiz = state.quizzes.find((q) => q.id === body.quizId);
        if (!quiz) throw new HttpError('检测在批改期间被删除。', 404);
        if (quiz.answers?.[index]) return { existing: quiz.answers[index], done: !!quiz.submittedAt };
        quiz.answers = quiz.answers || {};
        quiz.answers[index] = { ...graded, answeredAt: stamp() };
        if (!graded.correct && !state.cards.some((c) => c.quizId === quiz.id && c.questionIndex === index)) createMistakeCard(state, quiz, snapshot.question, index, snapshot.question.explanation);
        finalizeQuizIfDone(state, quiz);
        return { existing: null, done: !!quiz.submittedAt };
      });
      const stored = output.existing || graded;
      const report = output.done ? store.read((s) => reportOf(s.quizzes.find((x) => x.id === body.quizId))) : undefined;
      json(res, 200, { index, result: { index, correct: stored.correct, score: stored.score, feedback: stored.feedback, correctAnswerText: snapshot.question.type === 'choice' ? snapshot.question.options[snapshot.question.answer] : snapshot.question.answer, explanation: snapshot.question.explanation, concept: snapshot.question.concept }, completed: output.done, report });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/quiz/submit`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const quiz = store.read((state) => {
        const found = state.quizzes.find((q) => q.id === body.quizId);
        if (!found) throw new HttpError('检测不存在或已过期，请重新生成。', 404);
        return structuredClone(found);
      });
      if (quiz.submittedAt) { json(res, 200, { report: store.read((s) => reportOf(s.quizzes.find((q) => q.id === quiz.id))) }); return; }
      const answersIn = body.answers && typeof body.answers === 'object' ? body.answers : {};
      const prepared = [];
      for (let i = 0; i < quiz.questions.length; i++) {
        let raw = Array.isArray(answersIn) ? answersIn[i] : answersIn[i];
        if (quiz.questions[i].type === 'short' && !cleanStr(String(raw ?? ''), 3000)) throw new HttpError(`第 ${i + 1} 题还没有作答。`, 400);
        if (quiz.questions[i].type === 'choice' && (raw === null || raw === undefined || raw === '')) throw new HttpError(`第 ${i + 1} 题还没有作答。`, 400);
        prepared.push({ raw });
      }
      const graded = [];
      for (let i = 0; i < prepared.length; i++) graded.push(await answerOne(quiz.questions[i], prepared[i].raw));
      const report = store.mutate((state) => {
        const target = state.quizzes.find((q) => q.id === body.quizId);
        if (!target) throw new HttpError('检测在批改期间被删除。', 404);
        if (target.submittedAt) return reportOf(target);
        target.answers = target.answers || {};
        for (let i = 0; i < target.questions.length; i++) {
          if (!target.answers[i]) {
            target.answers[i] = { ...graded[i], answeredAt: stamp() };
            if (!graded[i].correct && !state.cards.some((c) => c.quizId === target.id && c.questionIndex === i)) createMistakeCard(state, target, target.questions[i], i, target.questions[i].explanation);
          }
        }
        finalizeQuizIfDone(state, target);
        return reportOf(target);
      });
      json(res, 200, { report });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/quiz/report`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const url = new URL(req.url || '/', 'http://localhost');
      const report = store.read((state) => { const q = state.quizzes.find((x) => x.id === url.searchParams.get('id')); if (!q) throw new HttpError('检测记录不存在。', 404); if (!q.submittedAt) throw new HttpError('这套检测还没有交卷。', 400); return reportOf(q); });
      json(res, 200, { report });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/search/stream`, handler: async (req, res) => {
      if (req.method !== 'POST' || !trusted(req)) { json(res, 403, { error: '请求来源不被允许。' }); return; }
      const body = await readJson(req);
      let query, mode;
      try { query = cleanSearchQuery(body.query); mode = cleanSearchMode(body.mode); }
      catch (error) { json(res, error.status || 400, { error: friendlySearchError(error) }); return; }
      if (activeSearch) { json(res, 409, { error: '上一条搜索还在进行中，请先等它完成或点击停止，再开始新的搜索。' }); return; }

      const requestedThreadId = typeof body.threadId === 'string' ? body.threadId.slice(0, 80) : '';
      const threadId = id(), userMessageId = id(), assistantMessageId = id(), startedAt = stamp();
      let initialThread;
      try {
        initialThread = store.mutate((state) => {
          let thread = requestedThreadId ? state.searchThreads.find((item) => item.id === requestedThreadId) : null;
          if (requestedThreadId && !thread) throw new HttpError('这条搜索记录不存在或已被删除。', 404);
          if (!thread) {
            thread = { id: threadId, title: query.replace(/\s+/g, ' ').slice(0, 60), createdAt: startedAt, updatedAt: startedAt, messages: [] };
            state.searchThreads.unshift(thread);
          } else {
            thread.updatedAt = startedAt;
            state.searchThreads = [thread, ...state.searchThreads.filter((item) => item !== thread)];
          }
          thread.messages.push({ id: userMessageId, role: 'user', text: query, createdAt: startedAt });
          thread.messages.push({
            id: assistantMessageId, role: 'assistant', text: '', createdAt: startedAt, updatedAt: startedAt,
            status: 'working', mode, sources: [], queries: [], intent: '', readCount: 0, error: null,
          });
          if (thread.messages.length > 24) thread.messages = thread.messages.slice(-24);
          state.searchThreads = state.searchThreads.slice(0, 24);
          state.settings.lastSearchThreadId = thread.id;
          return structuredClone(thread);
        });
      } catch (error) {
        json(res, error.status || 500, { error: error.message || '搜索记录保存失败，请重试。' });
        return;
      }

      const controller = new AbortController();
      const active = { threadId: initialThread.id, messageId: assistantMessageId, controller };
      activeSearch = active;
      let responseFinished = false, partial = '';
      let seenSources = [], seenQueries = [], seenIntent = '', seenRead = 0;
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff', Connection: 'keep-alive',
      });
      res.flushHeaders?.();
      const send = (event) => {
        if (responseFinished || res.writableEnded || res.destroyed) return;
        try { res.write(`${JSON.stringify(event)}\n`); } catch { controller.abort(); }
      };
      res.on('close', () => { if (!responseFinished) controller.abort(); });
      send({ type: 'start', thread: initialThread, messageId: assistantMessageId });

      const persistAssistant = (patch, status) => store.mutate((state) => {
        const thread = state.searchThreads.find((item) => item.id === initialThread.id);
        const message = thread?.messages.find((item) => item.id === assistantMessageId);
        if (!thread || !message) return null;
        Object.assign(message, patch, { status, error: patch.error ?? message.error ?? null, updatedAt: stamp() });
        thread.updatedAt = message.updatedAt;
        state.searchThreads = [thread, ...state.searchThreads.filter((item) => item !== thread)];
        return structuredClone(thread);
      });

      try {
        const result = await runDeepSearch({
          ai, web: ctx.get('web'), extract: extractSearchSource, query, mode, signal: controller.signal,
          history: initialThread.messages.slice(0, -2).map((message) => ({ ...message, sources: message.sources || [] })),
          onEvent: (event) => {
            if (controller.signal.aborted) return;
            if (event.type === 'delta') partial += event.text || '';
            else if (event.type === 'plan') { seenQueries = event.queries || []; seenIntent = event.intent || ''; }
            else if (event.type === 'sources') seenSources = event.sources || [];
            else if (event.type === 'progress' && event.ok) seenRead = Math.max(seenRead, event.done || 0);
            send(event);
          },
        });
        for (const page of result.pages) searchCache.set(page);
        const finalThread = persistAssistant({
          text: result.answer, sources: result.sources, queries: result.queries, intent: result.intent,
          readCount: result.readCount, error: null,
        }, 'done');
        send({ type: 'done', thread: finalThread });
      } catch (error) {
        if (controller.signal.aborted || error?.status === 499 || error?.name === 'AbortError') {
          const stoppedThread = persistAssistant({ text: partial.trim(), sources: seenSources, queries: seenQueries, intent: seenIntent, readCount: seenRead, error: '已停止本次搜索。' }, 'stopped');
          send({ type: 'error', error: '已停止本次搜索。', stopped: true, thread: stoppedThread });
        } else {
          const message = friendlySearchError(error);
          const failedThread = persistAssistant({ text: partial.trim(), sources: seenSources, queries: seenQueries, intent: seenIntent, readCount: seenRead, error: message }, 'error');
          send({ type: 'error', error: message, thread: failedThread });
        }
      } finally {
        responseFinished = true;
        if (activeSearch === active) activeSearch = null;
        try { res.end(); } catch { /* client already left */ }
      }
    } }),

    registerRoute({ kind: 'exact', path: `${API}/search/cancel`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      const cancelled = !!activeSearch && (!body.threadId || body.threadId === activeSearch.threadId);
      if (cancelled) activeSearch.controller.abort();
      json(res, 200, { ok: cancelled });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/search/thread/delete`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'POST')) return;
      const body = await readJson(req);
      if (activeSearch?.threadId === body.id) { json(res, 409, { error: '这条搜索还在进行中，请先停止再删除。' }); return; }
      const removed = store.mutate((state) => {
        const before = state.searchThreads.length;
        state.searchThreads = state.searchThreads.filter((thread) => thread.id !== body.id);
        if (state.settings.lastSearchThreadId === body.id) state.settings.lastSearchThreadId = state.searchThreads[0]?.id || null;
        return state.searchThreads.length < before;
      });
      json(res, 200, { ok: removed });
    } }),

    registerRoute({ kind: 'exact', path: `${API}/search/source`, handler: async (req, res) => {
      if (!readOnlyMethod(req, res, 'GET')) return;
      const requestUrl = new URL(req.url || '/', 'http://localhost');
      const url = canonicalUrl(requestUrl.searchParams.get('url') || '');
      if (!url) { json(res, 400, { error: '这个来源链接格式不正确。' }); return; }
      const cached = searchCache.get(url);
      if (cached) { json(res, 200, { source: cached, cached: true }); return; }
      try {
        const extracted = await extractSearchSource(url);
        if (!String(extracted.content || '').trim() && !(extracted.blocks || []).length) throw new Error('没有提取到正文');
        const source = previewOfSource(extracted, url);
        searchCache.set(source);
        json(res, 200, { source, cached: false });
      } catch (error) {
        json(res, 422, { error: `这个网页暂时没能提取正文：${friendlySearchError(error)} 你仍可点“打开原网页”查看。` });
      }
    } }),

    registerRoute({ kind: 'exact', path: `${API}/ai/ask`, handler: async (req, res) => {
      if (req.method !== 'POST' || !trusted(req)) { json(res, 403, { error: '请求来源不被允许。' }); return; }
      const body = await readJson(req);
      const quote = cleanStr(body.quote, 5000);
      const context = cleanStr(body.context, 5000);
      const question = cleanStr(body.question, 1600);
      const action = body.action || 'ask';
      const doc = body.docId ? store.read((state) => state.documents.find((d) => d.id === body.docId) || null) : null;
      let instruction = `用户的问题：${question}`;
      if (action === 'explain') instruction = '请解释这段选中内容。先用一句通俗的话说明它是什么，再分点拆解关键含义，最后给一个贴切的例子（例子若为自拟请标为〔通识补充〕）。';
      else if (action === 'translate') instruction = question || '请把选中内容翻译成简体中文；若原文已经是中文则翻译成自然、准确的英文。保留关键术语并附原文术语。';
      else if (action === 'summarize') instruction = '请用 3 到 5 个要点总结这段选中内容，保留重要限定条件；最后用一句话概括。';
      else if (!question) instruction = '请用通俗、清晰的中文解释这段内容，帮助我真正理解它。';
      const system = '你是嵌在 DeepSeek Harness「知识平台 OS」里的学习助教，在学生在阅读资料时原地答疑。要求：\n1. 默认使用简体中文（除非用户要求其他语言）。表达清晰、直接、有耐心，不要空泛寒暄。\n2. 优先依据给定的选中文本和【上下文】。上下文可能是整篇短文，也可能是包含选中处的前后文窗口；引用原文前先通读全部上下文，不要仅因相邻段落没写就说原文没有。严格区分来源：凡来自上下文的内容，用【原文】标注；凡属你的背景知识、例子或推论，明确用【通识补充】或【推论】标注，绝不把通识伪装成原文。\n3. 只有上下文确实没有相关信息时，才先直说“原文没有直接说明”，再给必要的通识补充。\n4. 可使用简洁 Markdown（短段落、列表、加粗）。数学公式只用纯文本或 Unicode 符号（例如 θ ← θ − η∇L、∂L/∂w），不要输出 $...$、\\frac、\\nabla 等 LaTeX 源码。不要编造页码、引文或参考文献。\n5. 回答控制在学生能读完的长度；优先给最核心的答案，避免为一段短文本写成长篇讲义。';
      const prompt = `${doc ? `资料：《${doc.title}》\n` : ''}【选中文本】\n${quote}\n\n${context ? `【上下文】\n${context}\n\n` : ''}${instruction}`;
      res.writeHead(200, {
        'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff', Connection: 'keep-alive',
      });
      let model = '';
      try { model = ai.selection().model; } catch { /* reported below */ }
      res.write(`${JSON.stringify({ type: 'meta', model })}\n`);
      const controller = new AbortController();
      let finished = false;
      res.on('close', () => { if (!finished) controller.abort(); });
      try {
        for await (const chunk of ai.streamRaw({ system, prompt, maxTokens: 1800, temperature: action === 'translate' ? 0.15 : 0.45, signal: controller.signal })) {
          if (chunk.type === 'text-delta' && chunk.text) res.write(`${JSON.stringify({ type: 'delta', text: chunk.text })}\n`);
        }
        finished = true;
        res.write(`${JSON.stringify({ type: 'done', at: stamp() })}\n`);
        res.end();
      } catch (error) {
        finished = true;
        try { res.write(`${JSON.stringify({ type: 'error', error: friendlyAiError(error) })}\n`); } catch { /* client disconnected */ }
        try { res.end(); } catch { /* ignore */ }
      }
    } }),
  ];

  try {
    const fontsDir = path.join(KATEX_DIST, 'fonts');
    for (const name of fs.readdirSync(fontsDir).filter((n) => n.endsWith('.woff2'))) {
      const file = path.join(fontsDir, name);
      disposers.push(registerRoute({ kind: 'exact', path: `${API}/assets/katex/fonts/${name}`, handler: async (req, res) => {
        if (!readOnlyMethod(req, res, 'GET')) return;
        const stat = fs.statSync(file);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'font/woff2');
        res.setHeader('Content-Length', stat.size);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        fs.createReadStream(file).pipe(res);
      } }));
    }
  } catch (error) { console.warn('[knowledge-os] could not expose KaTeX assets:', error?.message || error); }
  ctx.effect(() => () => { for (const dispose of disposers.splice(0)) { try { dispose(); } catch { /* ignore */ } } }, 'knowledge-os: api routes');
}

export default { name, inject, apply };
