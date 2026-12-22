import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Writable, Readable } from 'node:stream';
import { once } from 'node:events';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-os-test-'));
process.env.DSH_KNOWLEDGE_DATA_DIR = dataDir;

const plugin = await import('../lib/index.js');
const readers = await import('../lib/readers.js');

const routes = new Map();
const aiRequests = [];
const llmQueue = [];
let model = { provider: 'fake', model: 'fake-model', reasoningEffort: 'medium' };
const ctx = {
  get(name) {
    if (name === 'agentDefaultModel') return { currentSelection: () => model };
    if (name === 'llm') return { stream: streamFake };
    return undefined;
  },
  webServer: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path); } },
  effect(fn) { const dispose = fn(); this.disposers.push(dispose); },
  disposers: [],
};
function streamFake(request) {
  aiRequests.push(request);
  return (async function* () {
    const output = llmQueue.shift();
    if (output === undefined) throw new Error('No queued fake LLM response for this request');
    for (let i = 0; i < output.length; i += 19) {
      await new Promise((resolve) => setImmediate(resolve));
      yield { type: 'text-delta', text: output.slice(i, i + 19) };
    }
    yield { type: 'usage', usage: { inputTokens: 10, outputTokens: 20 } };
    yield { type: 'finish', reason: { kind: 'stop' } };
  })();
}
ctx.llm = { stream: streamFake };
plugin.apply(ctx);
const API = '/api/knowledge-platform';

async function call(method, endpoint, body, extraHeaders = {}) {
  const url = new URL(endpoint, 'http://127.0.0.1:12345');
  const route = routes.get(url.pathname);
  assert.ok(route, `route missing: ${url.pathname}`);
  const payload = body === undefined ? [] : [Buffer.from(JSON.stringify(body))];
  const req = Readable.from(payload);
  req.method = method;
  req.url = url.pathname + url.search;
  req.headers = { host: '127.0.0.1:12345', ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...extraHeaders };
  const chunks = [];
  const res = new Writable({ write(chunk, _enc, cb) { chunks.push(Buffer.from(chunk)); cb(); } });
  res.statusCode = 200;
  res.headers = {};
  res.setHeader = (name, value) => { res.headers[String(name).toLowerCase()] = value; };
  res.writeHead = (status, headers = {}) => { res.statusCode = status; for (const [k, v] of Object.entries(headers)) res.headers[k.toLowerCase()] = v; return res; };
  res.getHeaders = () => res.headers;
  const finished = once(res, 'finish');
  await route.handler(req, res);
  await finished;
  const text = Buffer.concat(chunks).toString('utf8');
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* stream or file */ }
  return { status: res.statusCode, headers: res.headers, text, json };
}
async function ok(method, endpoint, body, headers) {
  const out = await call(method, endpoint, body, headers);
  assert.equal(out.status, 200, `${method} ${endpoint}: ${out.status} ${out.text.slice(0, 400)}`);
  return out.json;
}
function queueJSON(value) { llmQueue.push(typeof value === 'string' ? value : JSON.stringify(value)); }

const ctxState = { docId: null, doc2: null, noteId: null, taskId: null, doneTaskId: null, planId: null, cardId: null, quizId: null, quiz2Id: null, mistakeCardId: null };

test('health and empty snapshot', async () => {
  const health = await ok('GET', `${API}/health`);
  assert.deepEqual({ ok: health.ok, aiReady: health.aiReady, model: health.model }, { ok: true, aiReady: true, model: 'fake-model' });
  assert.equal(health.dataDir, dataDir);
  const snap = await ok('GET', `${API}/snapshot`);
  assert.deepEqual([snap.documents.length, snap.cards.length, snap.tasks.length, snap.quizzes.length], [0, 0, 0, 0]);
});

test('reader extractors: text, markdown, html, docx, pptx, xlsx, pdf', async () => {
  const text = await readers.extractFromFile(Buffer.from('# 深度学习\n\n神经网络通过反向传播更新参数。\n\nTransformer 使用注意力机制。'), 'notes.md', 'text/markdown');
  assert.equal(text.title, 'notes');
  assert.match(text.content, /反向传播/);
  assert.ok(text.blocks.length >= 2);
  const html = readers.extractReadableHtml('<html><head><title>机器学习入门</title></head><body><article><h1>机器学习入门</h1><p>' + '机器学习是人工智能的重要分支。'.repeat(10) + '</p></article></body></html>');
  assert.match(html.content, /人工智能的重要分支/);

  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  zip.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>这是一份用于测试的 Word 文档，内容关于梯度下降和反向传播算法。</w:t></w:r></w:p><w:p><w:r><w:t>第二段包含学习率与动量优化的说明。</w:t></w:r></w:p></w:body></w:document>');
  const docx = await readers.extractFromFile(await zip.generateAsync({ type: 'nodebuffer' }), '学习笔记.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  assert.match(docx.content, /梯度下降/); assert.match(docx.content, /学习率/);

  const pptx = new JSZip();
  pptx.file('ppt/slides/slide1.xml', '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>第一页：注意力机制</a:t></a:r></a:p><a:p><a:r><a:t>Query、Key、Value 的直观解释</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>');
  const pptxOut = await readers.extractFromFile(await pptx.generateAsync({ type: 'nodebuffer' }), '演示.pptx', '');
  assert.match(pptxOut.content, /注意力机制/); assert.match(pptxOut.content, /Query、Key、Value/);

  const XLSX = (await import('xlsx')).default ?? await import('xlsx');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['概念', '解释'], ['反向传播', '用链式法则计算梯度']]), '速查');
  const xlsx = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const xlsxOut = await readers.extractFromFile(xlsx, '公式.xlsx', '');
  assert.match(xlsxOut.content, /反向传播/); assert.match(xlsxOut.content, /工作表：速查/);

  const pdfPath = new URL('./fixtures/ai-notes.pdf', import.meta.url);
  const pdfOut = await readers.extractFromFile(fs.readFileSync(pdfPath), '人工智能导论.pdf', 'application/pdf');
  assert.match(pdfOut.content, /Artificial Intelligence/); assert.match(pdfOut.content, /backpropagation/);
});

test('import text/file/url, metadata update, search snapshot, export, delete', async () => {
  const textImport = await call('POST', `${API}/import`, { kind: 'text', title: '深度学习速记', text: '# 反向传播\n\n神经网络通过反向传播计算梯度。\n\n- 学习率决定步长\n- 动量可以加速收敛' });
  assert.equal(textImport.status, 201, textImport.text);
  const doc = textImport.json.doc;
  ctxState.docId = doc.id;
  assert.equal(doc.title, '深度学习速记'); assert.ok(doc.tags.includes('人工智能')); assert.ok(doc.charCount > 20); assert.equal(doc.content, undefined);
  const opened = await ok('GET', `${API}/doc?id=${encodeURIComponent(doc.id)}`);
  assert.match(opened.doc.content, /反向传播/); assert.ok(Array.isArray(opened.notes));

  const fileBytes = Buffer.from('# 线性代数笔记\n\n矩阵乘法与特征值分解是机器学习的基础。\n\n行列式描述线性变换的缩放因子。', 'utf8');
  const fileImport = await call('POST', `${API}/import`, { kind: 'file', name: '线性代数.md', mime: 'text/markdown', dataBase64: fileBytes.toString('base64') });
  assert.equal(fileImport.status, 201, fileImport.text);
  ctxState.doc2 = fileImport.json.doc;
  const rawFile = await call('GET', `${API}/file?id=${encodeURIComponent(ctxState.doc2.id)}`);
  assert.equal(rawFile.status, 200); assert.equal(rawFile.text, fileBytes.toString('utf8'));
  assert.match(rawFile.headers['content-disposition'], /inline/);
  assert.match(rawFile.headers['content-type'], /^text\/plain/);
  assert.equal(rawFile.headers['x-content-type-options'], 'nosniff');

  // Uploaded active content must be a download, never an executable document
  // on the DSH origin, even if its client-supplied MIME claims to be HTML.
  const htmlBytes = Buffer.from('<!doctype html><html><body><article><h1>不可执行的上传文件</h1><p>' + '安全测试文本。'.repeat(40) + '</p></article><script>alert(1)</script></body></html>', 'utf8');
  const htmlImport = await call('POST', `${API}/import`, { kind: 'file', name: 'untrusted.html', mime: 'text/html', dataBase64: htmlBytes.toString('base64') });
  assert.equal(htmlImport.status, 201, htmlImport.text);
  const unsafeFile = await call('GET', `${API}/file?id=${encodeURIComponent(htmlImport.json.doc.id)}`);
  assert.equal(unsafeFile.status, 200);
  assert.equal(unsafeFile.headers['content-type'], 'application/octet-stream');
  assert.match(unsafeFile.headers['content-disposition'], /^attachment;/);
  assert.equal(unsafeFile.headers['x-content-type-options'], 'nosniff');
  await ok('POST', `${API}/doc/delete`, { id: htmlImport.json.doc.id });

  const pdfBytes = fs.readFileSync(new URL('./fixtures/ai-notes.pdf', import.meta.url));
  const pdfImport = await call('POST', `${API}/import`, { kind: 'file', name: '人工智能导论.pdf', mime: 'application/pdf', dataBase64: pdfBytes.toString('base64') });
  assert.equal(pdfImport.status, 201, pdfImport.text);
  const pdfOpened = await ok('GET', `${API}/doc?id=${encodeURIComponent(pdfImport.json.doc.id)}`);
  assert.match(pdfOpened.doc.content, /backpropagation/); assert.ok(pdfImport.json.doc.blockCount >= 1);
  await ok('POST', `${API}/doc/delete`, { id: pdfImport.json.doc.id });

  const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end('<html><head><title>本地文章：操作系统笔记</title></head><body><article><h1>操作系统笔记</h1><p>' + '进程是操作系统资源分配的基本单位，线程是调度的基本单位。'.repeat(8) + '</p></article></body></html>'); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  try {
    const port = server.address().port;
    const urlImport = await call('POST', `${API}/import`, { kind: 'url', url: `http://127.0.0.1:${port}/article` });
    assert.equal(urlImport.status, 201, urlImport.text);
    assert.match(urlImport.json.doc.title, /操作系统笔记/); assert.match(urlImport.json.doc.summary || '', /^$/);
    const full = await ok('GET', `${API}/doc?id=${encodeURIComponent(urlImport.json.doc.id)}`);
    assert.match(full.doc.content, /进程是操作系统资源分配的基本单位/);
    await ok('POST', `${API}/doc/delete`, { id: urlImport.json.doc.id });
  } finally { server.close(); }

  const updated = await ok('POST', `${API}/doc`, { id: doc.id, title: '深度学习速记（修订）', tags: '人工智能, 深度学习, 反向传播', summary: '一份用于复习梯度下降的速记。' });
  assert.equal(updated.doc.title, '深度学习速记（修订）'); assert.equal(updated.doc.tags.length, 3);
  const snapshot = await ok('GET', `${API}/snapshot`);
  assert.equal(snapshot.documents.length, 2); assert.equal(snapshot.documents[0].content, undefined);
  assert.equal(snapshot.settings.lastDocId, ctxState.doc2.id);

  const backup = await call('GET', `${API}/export/backup`);
  assert.equal(backup.status, 200); const parsed = JSON.parse(backup.text); assert.equal(parsed.documents.length, 2);
  const md = await call('GET', `${API}/doc/export?id=${encodeURIComponent(doc.id)}`);
  assert.equal(md.status, 200); assert.match(md.text, /深度学习速记（修订）/);
  assert.match(md.headers['content-disposition'], /attachment/);
});

test('notes CRUD and validation', async () => {
  const made = await ok('POST', `${API}/note`, { docId: ctxState.docId, quote: '学习率决定步长', text: '学习率太大可能震荡，太小收敛慢。', origin: 'user' });
  ctxState.noteId = made.note.id;
  const bad = await call('POST', `${API}/note`, { docId: ctxState.docId, text: '   ' });
  assert.equal(bad.status, 400); assert.match(bad.json.error, /不能为空/);
  const missing = await call('POST', `${API}/note`, { docId: 'nope', text: 'hello' });
  assert.equal(missing.status, 404);
  const edited = await ok('POST', `${API}/note`, { id: ctxState.noteId, text: '学习率过大导致震荡，过小导致收敛慢；可用学习率预热。' });
  assert.equal(edited.note.id, ctxState.noteId);
  let doc = await ok('GET', `${API}/doc?id=${encodeURIComponent(ctxState.docId)}`);
  assert.equal(doc.notes.length, 1); assert.match(doc.notes[0].text, /预热/);
  await ok('POST', `${API}/note/delete`, { id: ctxState.noteId });
  doc = await ok('GET', `${API}/doc?id=${encodeURIComponent(ctxState.docId)}`);
  assert.equal(doc.notes.length, 0);
});

test('AI enrich: auto title/tags/concepts, graceful state and locking', async () => {
  const fresh = await call('POST', `${API}/import`, { kind: 'text', title: '深度学习速记', text: '神经网络通过反向传播计算梯度。学习率决定每次参数更新的步长，动量可以平滑震荡并加速收敛。Adam 结合了一阶和二阶动量。' });
  assert.equal(fresh.status, 201, fresh.text);
  const enrichId = fresh.json.doc.id;
  queueJSON('```json\n' + JSON.stringify({ title: '反向传播与梯度下降', summary: '这份速记解释了神经网络的反向传播与学习率、动量的作用。', tags: ['人工智能', '深度学习', '优化算法'], concepts: ['反向传播', '学习率', '动量'] }) + '\n```');
  const res = await call('POST', `${API}/ai/enrich`, { id: enrichId });
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.doc.aiStatus, 'done'); assert.equal(res.json.doc.title, '反向传播与梯度下降'); assert.deepEqual(res.json.doc.tags, ['人工智能', '深度学习', '优化算法']); assert.deepEqual(res.json.doc.concepts, ['反向传播', '学习率', '动量']);
  const req = aiRequests.at(-1);
  assert.equal(req.provider, 'fake'); assert.equal(req.model, 'fake-model'); assert.equal(req.reasoningEffort, 'medium');
  assert.equal(req.messages[0].content[0].type, 'text'); assert.match(req.messages[0].content[0].text, /反向传播/);

  // Lock the title/tags by manual edits, then enrich again: AI must not overwrite them.
  await ok('POST', `${API}/doc`, { id: enrichId, title: '我的反向传播笔记', tags: ['我的手写标签'] });
  queueJSON({ title: '另一个 AI 标题', summary: '第二次摘要。', tags: ['AI标签'], concepts: ['梯度'] });
  const res2 = await ok('POST', `${API}/ai/enrich`, { id: enrichId });
  assert.equal(res2.doc.title, '我的反向传播笔记'); assert.deepEqual(res2.doc.tags, ['我的手写标签']); assert.equal(res2.doc.summary, '第二次摘要。');

  // A reasoning model may spend the first budget without emitting visible text.
  // The structured AI helper retries once with more room instead of failing the user request.
  queueJSON('');
  queueJSON({ title: '重试标题', summary: '增加预算后成功返回的摘要。', tags: ['重试'], concepts: ['推理'] });
  const retried = await ok('POST', `${API}/ai/enrich`, { id: enrichId });
  assert.equal(retried.doc.summary, '增加预算后成功返回的摘要。');
  assert.ok(aiRequests.at(-1).maxTokens > aiRequests.at(-2).maxTokens);
  assert.match(aiRequests.at(-1).messages[0].content[0].text, /反向传播/);

  llmQueue.push('not valid json at all', 'still not valid json');
  const fail = await call('POST', `${API}/ai/enrich`, { id: enrichId });
  assert.equal(fail.status, 502); assert.match(fail.json.error, /格式不正确/);
  const snap = await ok('GET', `${API}/snapshot`);
  const current = snap.documents.find((d) => d.id === enrichId);
  assert.equal(current.aiStatus, 'error'); assert.ok(current.aiError);
  assert.equal(current.summary, '增加预算后成功返回的摘要。'); // a failed AI refresh does not discard the last good summary
  assert.equal(current.content, undefined); // reader-only full text stays lazy-loaded
  await ok('POST', `${API}/doc/delete`, { id: enrichId });
});

test('tasks, calendar postpone and persistence', async () => {
  const made = await ok('POST', `${API}/task`, { title: '复习反向传播', date: '2026-12-20', time: '20:30', minutes: 45, kind: 'review', docId: ctxState.docId, reason: '巩固薄弱点' });
  ctxState.taskId = made.task.id; assert.equal(made.task.status, 'todo');
  const done = await ok('POST', `${API}/task`, { title: '已完成的历史任务', date: '2026-12-19', kind: 'read' });
  ctxState.doneTaskId = done.task.id;
  await ok('POST', `${API}/task/toggle`, { id: ctxState.doneTaskId });
  const moved = await ok('POST', `${API}/task/postpone`, { toDate: '2026-12-22' });
  assert.equal(moved.moved, 1); assert.deepEqual(moved.ids, [ctxState.taskId]);
  const patched = await ok('POST', `${API}/task`, { id: ctxState.taskId, time: '21:00', minutes: 60, kind: 'read', title: '阅读并整理反向传播' });
  assert.equal(patched.task.time, '21:00'); assert.equal(patched.task.date, '2026-12-22'); assert.equal(patched.task.title, '阅读并整理反向传播');
  const bad = await call('POST', `${API}/task`, { title: '缺日期' }); assert.equal(bad.status, 400);
  const snap = await ok('GET', `${API}/snapshot`);
  const doneTask = snap.tasks.find((t) => t.id === ctxState.doneTaskId);
  assert.equal(doneTask.status, 'done'); assert.equal(doneTask.date, '2026-12-19');
  const del = await ok('POST', `${API}/task`, { title: '待删除', date: '2026-12-23' });
  await ok('POST', `${API}/task/delete`, { id: del.task.id });
  assert.equal((await ok('GET', `${API}/snapshot`)).tasks.length, 2);
});

test('AI flashcards and FSRS review', async () => {
  queueJSON({ cards: [{ front: '为什么需要动量？', back: '动量通过累积历史梯度平滑震荡、加速相关方向收敛。', concept: '动量' }, { front: '学习率过大会怎样？', back: '可能导致损失震荡甚至发散。', concept: '学习率' }] });
  const res = await call('POST', `${API}/ai/cards`, { docId: ctxState.docId, quote: '动量可以加速收敛，学习率决定步长。', context: '神经网络通过反向传播计算梯度。' });
  assert.equal(res.status, 200, res.text); assert.equal(res.json.cards.length, 2);
  ctxState.cardId = res.json.cards[0].id;
  assert.equal(res.json.cards[0].kind, 'flashcard'); assert.ok(res.json.cards[0].fsrs.due);
  const before = new Date(res.json.cards[0].fsrs.due).getTime();
  const reviewed = await ok('POST', `${API}/card/review`, { id: ctxState.cardId, rating: 'good' });
  assert.ok(reviewed.card.lastReviewedAt); assert.ok(new Date(reviewed.card.fsrs.due).getTime() > before);
  const bad = await call('POST', `${API}/card/review`, { id: ctxState.cardId, rating: 'invalid' }); assert.equal(bad.status, 400);
  const custom = await ok('POST', `${API}/card`, { front: '自测题', back: '自测答案', concept: '自测', docId: ctxState.docId });
  assert.equal(custom.card.fsrs.state, 0); await ok('POST', `${API}/card/delete`, { id: custom.card.id });
  assert.equal((await ok('GET', `${API}/snapshot`)).cards.length, 2);
});

test('AI plan preview, validation, apply and undo', async () => {
  queueJSON({ coach: '先巩固再拓展，每天留出缓冲。', tasks: [
    { date: '2026-12-22', time: '09:00', minutes: 30, kind: 'review', title: '复习到期闪卡', reason: '间隔重复更牢固', docId: null },
    { date: '2026-12-23', time: '20:00', minutes: 45, kind: 'read', title: '阅读反向传播笔记', reason: '推进新内容', docId: ctxState.docId },
    { date: '2027-01-30', time: '10:00', minutes: 30, kind: 'read', title: '日期不合法的任务', reason: '应被过滤', docId: null },
  ] });
  const res = await call('POST', `${API}/ai/plan`, { startDate: '2026-12-22', days: 5, goal: '每天一小时，晚上学习。' });
  assert.equal(res.status, 200, res.text); assert.equal(res.json.plan.tasks.length, 2); assert.equal(res.json.plan.coach, '先巩固再拓展，每天留出缓冲。');
  assert.match(aiRequests.at(-1).messages[0].content[0].text, /可安排的日期只能是：2026-12-22、2026-12-23、2026-12-24、2026-12-25、2026-12-26/);
  assert.equal((await ok('GET', `${API}/snapshot`)).tasks.length, 2); // preview does not write
  const applied = await ok('POST', `${API}/plan/apply`, { tasks: res.json.plan.tasks });
  ctxState.planId = applied.planId; assert.equal(applied.tasks.length, 2); assert.ok(applied.tasks.every((t) => t.source === 'ai'));
  await ok('POST', `${API}/task/toggle`, { id: applied.tasks[0].id });
  const undone = await ok('POST', `${API}/plan/undo`, { planId: ctxState.planId });
  assert.equal(undone.removed, 1); // completed task is preserved
  const snap = await ok('GET', `${API}/snapshot`);
  assert.equal(snap.tasks.filter((t) => t.planId === ctxState.planId).length, 1);
  for (const t of snap.tasks.filter((t) => t.planId === ctxState.planId)) await ok('POST', `${API}/task/delete`, { id: t.id });
});

test('practice quiz: generation without answer key, dedupe, grading, mistakes and report', async () => {
  const generated = [
    { type: 'choice', question: '反向传播主要用于计算什么？', options: ['梯度', '学习率', '批量大小', '词嵌入维度'], answer: 0, explanation: '反向传播用链式法则计算损失对参数的梯度。', concept: '反向传播', difficulty: 'easy' },
    { type: 'short', question: '为什么动量可以帮助优化？', options: [], answer: '累积历史梯度，平滑震荡并加速相关方向。', explanation: '要点：历史梯度、平滑、加速。', concept: '动量', difficulty: 'medium' },
    { type: 'choice', question: '非法重复选项题', options: ['A', 'A', 'B', 'C'], answer: 0, explanation: '应过滤', concept: 'x', difficulty: 'easy' },
  ];
  queueJSON({ title: '反向传播小测', questions: generated });
  const res = await call('POST', `${API}/ai/quiz`, { scope: 'doc', docId: ctxState.docId, count: 2, mode: 'practice', difficulty: 'auto' });
  assert.equal(res.status, 200, res.text);
  const quiz = res.json.quiz; ctxState.quizId = quiz.id;
  assert.equal(quiz.questions.length, 2); assert.equal(quiz.questions[0].answer, undefined); assert.equal(quiz.questions[0].explanation, undefined); assert.equal(quiz.mode, 'practice');
  const wrong = await ok('POST', `${API}/quiz/answer`, { quizId: quiz.id, index: 0, answer: 2 });
  assert.equal(wrong.result.correct, false); assert.equal(wrong.result.score, 0); assert.match(wrong.result.correctAnswerText, /梯度/); assert.match(wrong.result.explanation, /链式法则/);
  assert.equal(wrong.completed, false);
  const again = await ok('POST', `${API}/quiz/answer`, { quizId: quiz.id, index: 0, answer: 0 });
  assert.equal(again.result.correct, false); // idempotent: already answered, cannot flip
  queueJSON({ score: 0.85, feedback: '抓住了历史梯度和加速，表达清楚。' });
  const short = await ok('POST', `${API}/quiz/answer`, { quizId: quiz.id, index: 1, answer: '动量累积过去的梯度，减少震荡并加速收敛。' });
  assert.equal(short.result.correct, true); assert.equal(short.completed, true); assert.ok(short.report);
  assert.equal(short.report.total, 2); assert.equal(short.report.correctCount, 1); assert.equal(short.report.score, 43); // round((0+0.85)/2*100)
  assert.equal(short.report.results[0].correctAnswerText, '梯度');
  const report2 = await ok('GET', `${API}/quiz/report?id=${encodeURIComponent(quiz.id)}`);
  assert.equal(report2.report.results.length, 2);
  const snap = await ok('GET', `${API}/snapshot`);
  const mistakes = snap.cards.filter((c) => c.kind === 'mistake');
  assert.equal(mistakes.length, 1); ctxState.mistakeCardId = mistakes[0].id;
  assert.equal(mistakes[0].quizId, quiz.id); assert.equal(mistakes[0].questionIndex, 0); assert.match(mistakes[0].back, /正确答案：梯度/);
});

test('exam quiz: unified grading on submit, answer key withheld before submit', async () => {
  const examQs = [
    { type: 'choice', question: '导数在优化中代表什么？', options: ['梯度方向信息', '随机噪声', '存储地址', '字体大小'], answer: 0, explanation: '导数为优化提供方向信息。', concept: '导数', difficulty: 'easy' },
    { type: 'short', question: '解释学习率的作用。', options: [], answer: '控制每次参数更新的步长。', explanation: '步长过大震荡，过小收敛慢。', concept: '学习率', difficulty: 'medium' },
  ];
  queueJSON({ title: '期末考试', questions: examQs });
  const res = await call('POST', `${API}/ai/quiz`, { scope: 'all', count: 2, mode: 'exam', difficulty: 'medium' });
  assert.equal(res.status, 200, res.text); const quiz = res.json.quiz; ctxState.quiz2Id = quiz.id;
  assert.equal(quiz.mode, 'exam'); assert.equal(quiz.questions.length, 2); assert.equal(quiz.questions[1].answer, undefined);
  const blocked = await call('POST', `${API}/quiz/answer`, { quizId: quiz.id, index: 0, answer: 0 }); assert.equal(blocked.status, 400); assert.match(blocked.json.error, /考试模式/);
  queueJSON({ score: 0.9, feedback: '定义准确，可以再提一下学习率过大和过小的影响。' });
  const submitted = await call('POST', `${API}/quiz/submit`, { quizId: quiz.id, answers: { 0: 0, 1: '学习率决定每次参数更新的步子大小。' } });
  assert.equal(submitted.status, 200, submitted.text); const report = submitted.json.report;
  assert.equal(report.total, 2); assert.equal(report.correctCount, 2); assert.equal(report.score, 95); assert.equal(report.results[1].score, 0.9);
  const again = await ok('POST', `${API}/quiz/submit`, { quizId: quiz.id, answers: { 0: 1, 1: 'x' } }); assert.equal(again.report.score, 95);
  const view = await ok('GET', `${API}/quiz/report?id=${encodeURIComponent(quiz.id)}`); assert.equal(view.report.results[0].userAnswer, 0);
  // Submit requires all answers.
  queueJSON({ title: '空考试', questions: examQs.slice(0, 1) });
  const res2 = await call('POST', `${API}/ai/quiz`, { scope: 'all', count: 1, mode: 'exam', difficulty: 'auto' }); assert.equal(res2.status, 200, res2.text);
  const missing = await call('POST', `${API}/quiz/submit`, { quizId: res2.json.quiz.id, answers: {} }); assert.equal(missing.status, 400); assert.match(missing.json.error, /还没有作答/);
});

test('streaming ask (NDJSON), validation, import errors and HTTP methods', async () => {
  llmQueue.push('【原文】学习率决定步长。学习率过大会震荡。');
  const res = await call('POST', `${API}/ai/ask`, { docId: ctxState.docId, quote: '学习率决定步长', context: '反向传播', question: '为什么学习率太大会震荡？', action: 'ask' });
  assert.equal(res.status, 200); assert.match(res.headers['content-type'], /ndjson/); assert.match(res.headers['cache-control'], /no-cache/);
  const lines = res.text.trim().split('\n').map((s) => JSON.parse(s));
  assert.ok(lines.length >= 3); assert.ok(lines.some((l) => l.type === 'delta'));
  assert.equal(lines[0].type, 'meta'); assert.equal(lines[0].model, 'fake-model'); assert.equal(lines.at(-1).type, 'done');
  const answerText = lines.filter((l) => l.type === 'delta').map((l) => l.text).join(''); assert.match(answerText, /学习率决定步长/);
  assert.match(aiRequests.at(-1).messages[0].content[0].text, /【选中文本】/);
  const wrongMethod = await call('GET', `${API}/ai/ask`); assert.equal(wrongMethod.status, 403); // endpoint POST-only gate
  const cross = await call('POST', `${API}/note`, { docId: ctxState.docId, text: 'should-not-write' }, { 'sec-fetch-site': 'cross-site' }); assert.equal(cross.status, 403);
  const badJSON = await call('POST', `${API}/note`, undefined); assert.equal(badJSON.status, 400); // empty body -> missing text, still JSON
  const missingRoute = routes.get(`${API}/doc`);
  // Unknown doc path is a JSON 404 through the error wrapper.
  const miss = await call('GET', `${API}/doc?id=does-not-exist`); assert.equal(miss.status, 404); assert.match(miss.json.error, /不存在/);
  // Extraction failures are readable errors, not an opaque 500.
  const badFile = await call('POST', `${API}/import`, { kind: 'file', name: 'readme.zip', mime: 'application/zip', dataBase64: Buffer.from([0, 1, 2, 3, 4, 5, 6, 7]).toString('base64') });
  assert.equal(badFile.status, 422, `status ${badFile.status}: ${badFile.text}`);
  assert.ok(badFile.json && badFile.json.error, 'must return JSON error');
  assert.match(badFile.json.error, /文本|内容|格式|可读|识别/); // user-readable extraction message, not an opaque 500
});

test('delete document cascades notes/cards and keeps tasks valid', async () => {
  const del = await ok('POST', `${API}/doc/delete`, { id: ctxState.docId });
  assert.equal(del.ok, true);
  const snap = await ok('GET', `${API}/snapshot`);
  assert.equal(snap.documents.some((d) => d.id === ctxState.docId), false);
  assert.equal(snap.notes.some((n) => n.docId === ctxState.docId), false);
  assert.equal(snap.cards.some((c) => c.docId === ctxState.docId), false);
  assert.ok(snap.tasks.every((t) => t.docId !== ctxState.docId));
});

test('cleanup managed temp data', () => {
  fs.rmSync(dataDir, { recursive: true, force: true });
});
