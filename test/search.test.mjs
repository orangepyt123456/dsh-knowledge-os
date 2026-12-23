import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Writable, Readable } from 'node:stream';
import { once } from 'node:events';
import {
  SEARCH_LIMITS, SearchError, cleanSearchQuery, cleanSearchMode, canonicalUrl,
  sourceSite, sourceKind, mergeSearchResults, recentHistory, planQueries,
  trimPreviewBlocks, runDeepSearch, SearchCache, friendlySearchError,
} from '../lib/search.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-search-test-'));
const unitDir = path.join(root, 'unit');
const routeDataDir = path.join(root, 'routes');
fs.mkdirSync(unitDir, { recursive: true });
fs.mkdirSync(routeDataDir, { recursive: true });

test('search helpers: validation, canonical URLs, kinds, round-robin merging', () => {
  assert.equal(cleanSearchQuery('  AI 产品经理  '), 'AI 产品经理');
  assert.throws(() => cleanSearchQuery('  '), (error) => error instanceof SearchError && error.code === 'EMPTY_QUERY');
  assert.equal(cleanSearchMode(undefined), 'smart');
  assert.equal(cleanSearchMode('quick'), 'quick');
  assert.equal(cleanSearchMode('other'), 'smart');
  assert.equal(canonicalUrl('https://Example.com/a?utm_source=x&id=7&spm=abc#part'), 'https://example.com/a?id=7');
  assert.equal(canonicalUrl('javascript:alert(1)'), '');
  assert.equal(sourceSite('https://www.example.com/a'), 'example.com');
  assert.equal(sourceKind('https://www.youtube.com/watch?v=1'), 'video');
  assert.equal(sourceKind('https://arxiv.org/abs/1234.5678'), 'paper');
  assert.equal(sourceKind('https://github.com/org/repo'), 'code');
  assert.equal(sourceKind('https://raw.githubusercontent.com/org/repo/main/notes.md'), 'code');
  assert.equal(sourceKind('https://docs.example.com/guide'), 'docs');
  assert.equal(sourceKind('https://www.zhihu.com/question/1'), 'article');

  const merged = mergeSearchResults([
    { sources: [
      { url: 'https://a.test/1?utm_source=x', title: 'A1', snippet: 'one' },
      { url: 'https://a.test/2', title: 'A2', snippet: 'two' },
    ] },
    { sources: [
      { url: 'https://a.test/1', title: 'Duplicate', snippet: 'dup' },
      { url: 'https://b.test/1', title: 'B1', snippet: 'bee' },
      { url: 'https://b.test/2', title: 'B2', snippet: 'bee2' },
    ] },
  ], 3);
  assert.deepEqual(merged.map((item) => item.id), ['S1', 'S2', 'S3']);
  assert.deepEqual(merged.map((item) => item.url), ['https://a.test/1', 'https://a.test/2', 'https://b.test/1']);
  assert.equal(merged[0].title, 'A1');
  const cleanedTitles = mergeSearchResults([{ sources: [
    { url: 'https://raw.githubusercontent.com/org/repo/main/attention-notes.md', title: '---', snippet: 'notes' },
    { url: 'https://example.test/resources/visuals.yaml', title: 'resources:', snippet: 'resources' },
  ] }]);
  assert.deepEqual(cleanedTitles.map((item) => item.title), ['attention notes', 'visuals']);
});

test('search helpers: history is bounded and untrusted formatting stays data', () => {
  const history = recentHistory([
    { role: 'assistant', text: '第一轮回答', sources: [{ id: 'S1', title: 'A', url: 'https://a.test' }] },
    { role: 'user', text: '继续' },
    { role: 'tool', text: 'ignored' },
  ]);
  assert.match(history, /第一轮回答/);
  assert.match(history, /继续/);
  assert.doesNotMatch(history, /ignored/);
  const blocks = trimPreviewBlocks([{ type: 'p', text: 'a'.repeat(50) }, { type: 'p', text: 'b'.repeat(50) }, { type: 'p', text: 'c'.repeat(50) }], 110);
  assert.equal(blocks.length, 2);
  assert.equal(trimPreviewBlocks(null).length, 0);
});

test('query planning uses the active model, sanitizes output, and falls back to the original query', async () => {
  const requests = [];
  const ai = { json: async (request) => {
    requests.push(request);
    return { queries: [' RAG 入门 ', 'rag 入门', '', 'RAG 教程', 'RAG 论文', 'RAG 视频'], intent: '学习 RAG' };
  } };
  const planned = await planQueries(ai, { query: '我想学 RAG', mode: 'smart' });
  assert.deepEqual(planned.queries, ['RAG 入门', 'RAG 教程', 'RAG 论文']);
  assert.equal(planned.intent, '学习 RAG');
  assert.equal(requests[0].reasoningEffort, 'low');
  assert.equal(requests[0].maxTokens, 1100);
  const quick = await planQueries(ai, { query: 'RAG', mode: 'quick' });
  assert.deepEqual(quick.queries, ['RAG 入门']);
  const fallback = await planQueries({ json: async () => { throw new Error('temporary model error'); } }, { query: '保留原问题' });
  assert.deepEqual(fallback, { queries: ['保留原问题'], intent: '' });
  const controller = new AbortController(); controller.abort();
  await assert.rejects(planQueries(ai, { query: 'abort', signal: controller.signal }), (error) => error.status === 499);
});

test('friendly search errors hide provider internals but keep actionable text', () => {
  assert.match(friendlySearchError(new Error('WEB_PROVIDER_UNAVAILABLE')), /联网搜索服务/);
  assert.match(friendlySearchError(new Error('HTTP 429 rate limit')), /频繁|额度/);
  assert.equal(friendlySearchError(new SearchError('已停止本次搜索。', 499, 'ABORTED')), '已停止本次搜索。');
  assert.equal(friendlySearchError(new Error('x'.repeat(500))), '这次搜索没有完成，请稍后重试。');
});

test('SearchCache persists, refreshes LRU order, canonicalizes, and is bounded', () => {
  const file = path.join(unitDir, 'search-cache.json');
  const cache = new SearchCache(file, 2);
  cache.set({ url: 'https://a.test/1?utm_source=x', blocks: [], content: 'A' });
  cache.set({ url: 'https://b.test/2', blocks: [{ type: 'p', text: 'B' }], content: 'B' });
  assert.equal(cache.get('https://a.test/1#anchor').content, 'A');
  cache.set({ url: 'https://c.test/3', blocks: [], content: 'C' });
  assert.equal(cache.get('https://b.test/2'), null);
  const reloaded = new SearchCache(file, 2);
  assert.deepEqual(reloaded.entries.map((entry) => entry.content), ['C', 'A']);
  assert.equal(reloaded.get('bad'), null);
});

test('runDeepSearch plans, searches, reads useful pages, and streams a cited synthesis', async () => {
  const events = [];
  const webCalls = [];
  const llmCalls = [];
  const ai = {
    selection: () => ({ provider: 'fake-provider', model: 'fake-model' }),
    json: async () => ({ queries: ['AI 产品经理 入门', 'AI 产品经理 课程'], intent: '了解 AI 产品经理的核心能力和学习路径' }),
    streamRaw: async function* (request) {
      llmCalls.push(request);
      yield { type: 'text-delta', text: '先读入门指南 [S1]，' };
      yield { type: 'text-delta', text: '再看课程 [S2]。' };
    },
  };
  const web = { search: async (input) => {
    webCalls.push(input);
    if (input.query.includes('入门')) return { sources: [
      { url: 'https://a.test/guide?utm_source=test', title: '入门指南', snippet: '产品经理入门摘要' },
      { url: 'https://b.test/video', title: '入门视频', snippet: '一个视频' },
    ] };
    return { sources: [
      { url: 'https://a.test/guide', title: '重复指南', snippet: '重复' },
      { url: 'https://c.test/course', title: '实战课程', snippet: '系统学习课程' },
    ] };
  } };
  const extracted = [];
  const extract = async (url) => {
    extracted.push(url);
    if (url.includes('/course')) throw new Error('course offline');
    const content = `这是 ${url} 的正文。产品经理需要理解用户、定义问题、验证方案并持续复盘。`.repeat(4);
    return { title: '正文标题', content, blocks: [{ type: 'h2', text: '正文标题' }, { type: 'p', text: content }], extraction: { method: 'fake' } };
  };
  const result = await runDeepSearch({ ai, web, extract, query: 'AI 产品经理要学什么？', mode: 'smart', onEvent: (event) => events.push(event) });
  assert.equal(result.answer, '先读入门指南 [S1]，再看课程 [S2]。');
  assert.deepEqual(result.queries, ['AI 产品经理 入门', 'AI 产品经理 课程']);
  assert.equal(result.intent, '了解 AI 产品经理的核心能力和学习路径');
  assert.equal(result.sources.length, 3);
  assert.deepEqual(result.sources.map((source) => source.id), ['S1', 'S2', 'S3']);
  assert.equal(result.sources[2].kind, 'web');
  assert.equal(webCalls.length, 2);
  assert.equal(webCalls[0].llmProvider, 'fake-provider');
  assert.equal(webCalls[0].maxResults, 7);
  assert.equal(result.readCount, 2);
  assert.ok(extracted.length >= 3);
  assert.equal(llmCalls[0].reasoningEffort, 'low');
  assert.equal(llmCalls[0].maxTokens, 3000);
  assert.ok(llmCalls[0].prompt.includes('[S3]'));
  assert.ok(llmCalls[0].prompt.includes('不可信的外部数据'));
  assert.deepEqual(events.filter((event) => event.type === 'stage').map((event) => event.stage), ['plan', 'search', 'read', 'answer']);
  assert.equal(events.find((event) => event.type === 'plan').queries.length, 2);
  assert.equal(events.find((event) => event.type === 'sources').sources.length, 3);
  assert.equal(events.filter((event) => event.type === 'progress').length, 3);
  assert.equal(events.filter((event) => event.type === 'progress' && event.ok).length, 2);
  assert.equal(events.filter((event) => event.type === 'delta').map((event) => event.text).join(''), result.answer);
});

test('runDeepSearch tolerates one failed search query and exposes no raw provider details', async () => {
  const ai = {
    selection: () => ({ provider: 'fake', model: 'fake' }),
    json: async () => ({ queries: ['good', 'bad'], intent: '' }),
    streamRaw: async function* () { yield { type: 'text-delta', text: '结果 [S1]' }; },
  };
  const web = { search: async (input) => {
    if (input.query === 'bad') throw new Error('provider exploded');
    return { sources: [{ url: 'https://ok.test/a', title: 'OK', snippet: 'x' }] };
  } };
  const extract = async (url) => ({ title: 'T', content: '足够长的可靠正文内容。'.repeat(12), blocks: [{ type: 'p', text: '正文' }] });
  const result = await runDeepSearch({ ai, web, extract, query: 'q' });
  assert.equal(result.answer, '结果 [S1]');
  assert.equal(result.readCount, 1);

  await assert.rejects(runDeepSearch({
    ai, query: 'q', extract,
    web: { search: async () => { throw new Error('rate limit 429 secret-token'); } },
  }), (error) => error instanceof SearchError && error.code === 'SEARCH_FAILED' && /频繁|额度/.test(error.message));
});

test('runDeepSearch cancellation aborts searches and returns the stable 499 error', async () => {
  let aborted = false;
  const controller = new AbortController();
  const ai = {
    selection: () => ({ provider: 'fake', model: 'fake' }),
    json: async () => ({ queries: ['slow query'], intent: '' }),
    streamRaw: async function* () { yield { type: 'text-delta', text: 'never' }; },
  };
  const web = { search: (_input, signal) => new Promise((_resolve, reject) => {
    signal?.addEventListener('abort', () => { aborted = true; reject(Object.assign(new Error('aborted'), { name: 'AbortError' })); }, { once: true });
  }) };
  await assert.rejects(runDeepSearch({
    ai, web, extract: async () => ({ content: '' }), query: 'slow', signal: controller.signal,
    onEvent: (event) => { if (event.type === 'stage' && event.stage === 'search') setTimeout(() => controller.abort(), 0); },
  }), (error) => error instanceof SearchError && error.status === 499 && error.code === 'ABORTED');
  assert.equal(aborted, true);
});

let server;
let origin;
const routes = new Map();
const webCalls = [];
const streamRequests = [];
let slowStarted;
const slowStartedPromise = new Promise((resolve) => { slowStarted = resolve; });

function fakeStream(request) {
  streamRequests.push(request);
  return (async function* () {
    if (String(request.system || '').includes('检索规划器')) {
      const isSlow = JSON.stringify(request.messages).includes('慢搜索');
      const quick = JSON.stringify(request.messages).includes('快速（只写 1 条）');
      const payload = isSlow ? { queries: ['慢搜索 资料'], intent: '取消测试' }
        : { queries: quick ? ['快速目标'] : ['主题 入门', '主题 课程'], intent: '系统学习主题' };
      yield { type: 'text-delta', text: JSON.stringify(payload) };
    } else {
      yield { type: 'text-delta', text: '先看入门指南 [S1]，再选择实战课程 [S2]。' };
    }
    yield { type: 'finish', reason: { kind: 'stop' } };
  })();
}

let fakeWeb;
function buildContext() {
  fakeWeb = {
    search: async (input, signal) => {
      webCalls.push(input);
      if (input.query.includes('慢搜索')) {
        slowStarted();
        return new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })), { once: true });
        });
      }
      if (input.query === '快速目标') return { sources: [{ url: origin + '/quick', title: '快速页面', snippet: '快速摘要' }] };
      if (input.query.includes('入门')) return { sources: [{ url: origin + '/guide', title: '入门指南', snippet: '入门摘要' }, { url: origin + '/video', title: '视频', snippet: '视频摘要' }] };
      return { sources: [{ url: origin + '/guide', title: '重复', snippet: '重复' }, { url: origin + '/course', title: '实战课程', snippet: '课程摘要' }] };
    },
  };
  const context = {
    get(name) {
      if (name === 'agentDefaultModel') return { currentSelection: () => ({ provider: 'fake-provider', model: 'fake-model', reasoningEffort: 'medium' }) };
      if (name === 'llm') return { stream: fakeStream };
      if (name === 'web') return fakeWeb;
      return undefined;
    },
    webServer: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path); } },
    effect(fn) { const dispose = fn(); this.disposers.push(dispose); },
    disposers: [],
  };
  context.llm = { stream: fakeStream };
  return context;
}

process.env.DSH_KNOWLEDGE_DATA_DIR = routeDataDir;
const plugin = await import('../lib/index.js');
plugin.apply(buildContext());
const API = '/api/knowledge-platform';

async function call(method, endpoint, body) {
  const url = new URL(endpoint, 'http://127.0.0.1:12345');
  const route = routes.get(url.pathname);
  assert.ok(route, `route missing: ${url.pathname}`);
  const req = Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]);
  req.method = method; req.url = url.pathname + url.search;
  req.headers = { host: '127.0.0.1:12345', ...(body === undefined ? {} : { 'content-type': 'application/json' }) };
  const chunks = [];
  const res = new Writable({ write(chunk, _enc, callback) { chunks.push(Buffer.from(chunk)); callback(); } });
  res.statusCode = 200; res.headers = {};
  res.setHeader = (name, value) => { res.headers[String(name).toLowerCase()] = value; };
  res.writeHead = (status, headers = {}) => { res.statusCode = status; for (const [k, v] of Object.entries(headers)) res.headers[k.toLowerCase()] = v; return res; };
  res.getHeaders = () => res.headers;
  const finished = once(res, 'finish');
  await route.handler(req, res);
  await finished;
  const text = Buffer.concat(chunks).toString('utf8');
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* NDJSON */ }
  return { status: res.statusCode, text, json };
}
function ndjson(text) { return text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)); }

test.before(async () => {
  server = http.createServer((req, res) => {
    if (req.url === '/notes.md') {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('# Attention notes\n\nAttention lets a model weigh different parts of its context. Query and key scores are normalized before mixing the values. This raw Markdown file should be readable directly without HTML extraction.\n');
      return;
    }
    if (['/guide', '/course', '/quick', '/video'].includes(req.url)) {
      const title = req.url === '/guide' ? '入门指南' : req.url === '/course' ? '实战课程' : req.url === '/video' ? '视频文字稿' : '快速页面';
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><head><title>${title}</title></head><body><article><h1>${title}</h1><p>学习主题需要先理解核心概念，再通过实际项目验证。这里提供系统而清晰的学习路径，适合初学者循序渐进地掌握关键方法。</p><p>第二部分介绍常见误区、练习方式与继续深入阅读的建议。</p></article></body></html>`);
    } else { res.writeHead(404); res.end('missing'); }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});

test('search route streams real research events, saves history, serves cached previews, and deletes', async () => {
  const response = await call('POST', `${API}/search/stream`, { query: '系统学习主题', mode: 'smart' });
  assert.equal(response.status, 200);
  const events = ndjson(response.text);
  assert.equal(events[0].type, 'start');
  assert.ok(events.some((event) => event.type === 'sources' && event.sources.length === 3));
  assert.ok(events.some((event) => event.type === 'delta' && event.text.includes('[S1]')));
  const done = events.at(-1);
  assert.equal(done.type, 'done');
  const thread = done.thread;
  assert.equal(thread.messages.length, 2);
  const assistant = thread.messages[1];
  assert.equal(assistant.status, 'done');
  assert.equal(assistant.text, '先看入门指南 [S1]，再选择实战课程 [S2]。');
  assert.equal(assistant.sources.length, 3);
  assert.equal(assistant.readCount, 3);
  assert.deepEqual(assistant.queries, ['主题 入门', '主题 课程']);
  assert.equal(assistant.intent, '系统学习主题');
  assert.equal(webCalls.length, 2);
  assert.equal(webCalls[0].llmProvider, 'fake-provider');
  assert.ok(streamRequests.length >= 2);
  assert.equal(streamRequests[0].reasoningEffort, 'low');
  assert.equal(streamRequests.at(-1).maxTokens, 3000);
  const snapshot = await call('GET', `${API}/snapshot`);
  assert.equal(snapshot.json.searchThreads.length, 1);
  assert.equal(snapshot.json.searchThreads[0].id, thread.id);
  const cached = await call('GET', `${API}/search/source?url=${encodeURIComponent(origin + '/guide')}`);
  assert.equal(cached.status, 200);
  assert.equal(cached.json.cached, true);
  assert.equal(cached.json.source.site, '127.0.0.1');
  assert.ok(cached.json.source.blocks.length > 0);
  assert.ok(cached.json.source.content.includes('学习主题需要先理解核心概念'));
  const fresh = await call('GET', `${API}/search/source?url=${encodeURIComponent(origin + '/quick')}`);
  assert.equal(fresh.status, 200);
  assert.equal(fresh.json.cached, false);
  const raw = await call('GET', `${API}/search/source?url=${encodeURIComponent(origin + '/notes.md')}`);
  assert.equal(raw.status, 200);
  assert.equal(raw.json.source.extraction.method, 'direct-text');
  assert.match(raw.json.source.content, /Query and key scores/);
  const badPreview = await call('GET', `${API}/search/source?url=javascript:alert(1)`);
  assert.equal(badPreview.status, 400);
  const quickResponse = await call('POST', `${API}/search/stream`, { query: '快速目标', mode: 'quick' });
  const quickEvents = ndjson(quickResponse.text);
  const quickThread = quickEvents.at(-1).thread;
  assert.equal(quickThread.messages[1].mode, 'quick');
  assert.deepEqual(quickThread.messages[1].queries, ['快速目标']);
  assert.equal(quickThread.messages[1].sources.length, 1);
  const deleted = await call('POST', `${API}/search/thread/delete`, { id: thread.id });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.json.ok, true);
  assert.ok(!(await call('GET', `${API}/snapshot`)).json.searchThreads.some((item) => item.id === thread.id));
  await call('POST', `${API}/search/thread/delete`, { id: quickThread.id });
});

test('search route rejects empty queries and concurrent requests, and cancel persists a stopped partial', async () => {
  const empty = await call('POST', `${API}/search/stream`, { query: ' ' });
  assert.equal(empty.status, 400);
  assert.match(empty.json.error, /先输入/);
  const running = call('POST', `${API}/search/stream`, { query: '慢搜索', mode: 'smart' });
  await slowStartedPromise;
  const concurrent = await call('POST', `${API}/search/stream`, { query: '另一个问题' });
  assert.equal(concurrent.status, 409);
  assert.match(concurrent.json.error, /还在进行中/);
  const cancel = await call('POST', `${API}/search/cancel`, {});
  assert.equal(cancel.status, 200);
  assert.equal(cancel.json.ok, true);
  const finished = await running;
  assert.equal(finished.status, 200);
  const events = ndjson(finished.text);
  const last = events.at(-1);
  assert.equal(last.type, 'error');
  assert.equal(last.stopped, true);
  assert.equal(last.thread.messages[1].status, 'stopped');
  assert.equal(last.thread.messages[1].queries[0], '慢搜索 资料');
  const snapshot = await call('GET', `${API}/snapshot`);
  assert.equal(snapshot.json.searchThreads.length, 1);
  assert.equal(snapshot.json.searchThreads[0].messages[1].status, 'stopped');
  await call('POST', `${API}/search/thread/delete`, { id: last.thread.id });
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  fs.rmSync(root, { recursive: true, force: true });
});
