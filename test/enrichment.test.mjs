import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { normalizeBlocksMath, renderRichText } from '../lib/math.js';
import { blocksFromMarkdown, extractReadableHtml, relevantSearchSources } from '../lib/readers.js';
import { deepParseDocument, DEEP_VERSION, rewriteWithImageTranscripts } from '../lib/deep.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const pdfFixture = path.join(here, 'fixtures', 'scan-attention.pdf');
const imageFixture = path.join(here, 'fixtures', 'attention-formulas.png');
const stamp = () => '2026-01-02T03:04:05.000Z';
const cleanStr = (value, max = 1000) => String(value ?? '').trim().slice(0, max);

test('rich text formats marked-up prose, typesets TeX, and escapes untrusted HTML', () => {
  const { blocks, mathCount } = normalizeBlocksMath([
    { type: 'p', text: '**重点**：学习率太大导致震荡，见 $\\eta$ 与 $x^2+y^2$。' },
    { type: 'p', text: '$$\\frac{a}{b}=\\sqrt{c}$$' },
    { type: 'p', text: '**仅加粗的段落**' },
  ]);
  assert.equal(mathCount, 3);
  assert.match(blocks[0].html, /<strong>重点<\/strong>/);
  assert.match(blocks[0].html, /class="katex"/);
  assert.doesNotMatch(blocks[0].html, /\*\*/);
  assert.equal(blocks[1].type, 'math');
  assert.equal(blocks[1].display, true);
  assert.match(blocks[2].html, /<strong>仅加粗的段落<\/strong>/);
  const unsafe = renderRichText('<img src=x onerror=alert(1)> **安全**');
  assert.equal(unsafe.html.includes('<img'), false);
  assert.match(unsafe.html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('HTML extraction keeps native KaTeX math and lazy-loaded article images', () => {
  const article = '<h1>注意力机制入门</h1>'
    + '<p>' + '学习 Transformer 需要理解注意力权重如何计算。'.repeat(6) + '</p>'
    + '<p>核心公式：<span class="katex-display"><span class="katex"><annotation encoding="application/x-tex">\\frac{QK^T}{\\sqrt{d_k}}</annotation></span></span></p>'
    + '<p><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" data-src="https://example.com/lazy-attention.png" alt="缩放点积注意力示意图"></p>'
    + '<p>' + '请结合图示复习查询、键和值的含义。'.repeat(5) + '</p>';
  const html = '<!doctype html><html><head><title>注意力笔记</title></head><body><article>' + article + '</article></body></html>';
  const parsed = extractReadableHtml(html, 'fallback', { baseUrl: 'https://example.com/notes' });
  assert.ok(parsed.blocks.some((b) => b.type === 'math' || (b.html || '').includes('katex')));
  assert.ok(parsed.blocks.some((b) => b.type === 'image' && /lazy-attention|缩放点积注意力示意图/.test(b.token + b.alt)));
  assert.ok(parsed.pendingImages.some((item) => item.url === 'https://example.com/lazy-attention.png'));
  assert.ok(parsed.mathCount >= 1);
  assert.ok(parsed.blocks.some((b) => b.type === 'math' || (b.html || '').includes('katex')));
});

test('search rescue only accepts the target URL/ID or a closely related title', () => {
  const target = 'https://example.org/articles/99112233';
  const sources = [
    { url: 'https://unrelated.example/noise', title: '完全无关的新闻', summary: '无关内容。'.repeat(80) },
    { url: 'https://mirror.example/articles/99112233?utm_source=feed#top', title: '梯度下降笔记', summary: '梯度下降与学习率。'.repeat(40) },
    { url: 'https://example.org/articles/99112233', title: '梯度下降笔记', summary: '原文索引快照内容。'.repeat(30) },
  ];
  const byId = relevantSearchSources(target, '', sources);
  assert.deepEqual(byId.map((s) => s.url), ['https://example.org/articles/99112233', 'https://mirror.example/articles/99112233?utm_source=feed']);
  const byTitle = relevantSearchSources('https://blocked.example/post/no-number', 'Transformer 缩放点积注意力详解', [
    { url: 'https://mirror.example/t/transformer', title: 'Transformer 缩放点积注意力详解', summary: '镜像正文。'.repeat(80) },
    { url: 'https://blocked.example/post/no-number', title: '安全验证 - 知乎', summary: '请完成人机验证。'.repeat(40) },
  ]);
  assert.deepEqual(byTitle.map((s) => s.url), ['https://mirror.example/t/transformer']);
  assert.deepEqual(relevantSearchSources(target, '', [{ url: 'https://unrelated.example/noise', title: '无关', summary: '无关内容。'.repeat(80) }]), []);
});

test('image transcript is overlaid on the original image and gets typeset math and bold text', () => {
  const blocks = rewriteWithImageTranscripts([{ type: 'image', assetId: 'asset-1', alt: '注意力图' }], {
    'asset-1': {
      kind: 'formula',
      description: '缩放点积注意力公式',
      transcript: '**1. 缩放点积注意力**\n\n$$\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$',
    },
  });
  assert.equal(blocks[0].type, 'image');
  assert.equal(blocks[0].caption, '缩放点积注意力公式');
  const heading = blocks.find((b) => b.aiFrom === 'image' && /缩放点积注意力/.test(b.text) && b.type !== 'math');
  assert.match(heading.html, /<strong>[^<]*缩放点积注意力<\/strong>/);
  assert.ok(!heading.html.includes('**'));
  assert.ok(blocks.some((b) => b.aiFrom === 'image' && b.type === 'math' && b.html.includes('katex')));
});

test('deep vision parses an uploaded image using the low reasoning budget', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-deep-image-'));
  const target = path.join(dir, 'asset.png');
  fs.copyFileSync(imageFixture, target);
  const calls = [];
  const ai = {
    async json(request) {
      calls.push(request);
      assert.equal(request.reasoningEffort, 'low');
      assert.equal(request.images.length, 1);
      assert.equal(request.images[0].data.length, fs.statSync(imageFixture).size);
      return {
        kind: 'formula',
        description: '注意力机制的两条公式与流程图',
        transcript: '# 注意力机制\n\n**1. 缩放点积注意力**\n\n$$\\text{Attention}(Q,K,V)=\\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$\n\n> 图：输入序列 → 线性投影 → 缩放点积注意力 → Softmax 权重。',
      };
    },
  };
  const doc = {
    id: 'doc-image', title: '公式截图', sourceType: 'file', fileName: 'formula.png', mime: 'image/png', fileStored: null,
    blocks: [{ type: 'image', assetId: 'asset-1', alt: '公式截图' }], assets: [{ id: 'asset-1', file: 'asset.png', mime: 'image/png' }],
  };
  const store = { assetPath: (asset) => path.join(dir, asset.file), filePath: (name) => path.join(dir, name) };
  const updated = await deepParseDocument({ ai, doc, store, stamp, cleanStr });
  assert.equal(calls.length, 1);
  assert.equal(updated.aiDeepVersion, DEEP_VERSION);
  assert.equal(updated.deepStats.imagesOCR, 1);
  assert.equal(updated.assetNotes['asset-1'].kind, 'formula');
  assert.equal(updated.blocks[0].type, 'image');
  assert.equal(updated.blocks[0].caption, '注意力机制的两条公式与流程图');
  assert.ok(updated.blocks.some((b) => b.type === 'math' && b.html.includes('katex')));
  assert.ok(updated.blocks.some((b) => b.type === 'p' && /<strong>[^<]*缩放点积注意力<\/strong>/.test(b.html || '')));
  assert.equal((updated.blocks.find((b) => b.type === 'p')?.html || '').includes('**'), false);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('deep vision rasterizes a textless PDF page and replaces the pending placeholder', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kp-deep-pdf-'));
  const target = path.join(dir, 'scan.pdf');
  fs.copyFileSync(pdfFixture, target);
  const calls = [];
  const ai = {
    async json(request) {
      calls.push(request);
      assert.equal(request.reasoningEffort, 'low');
      assert.equal(request.images.length, 1);
      assert.ok(request.images[0].data.length > 20_000, 'rasterization should produce a real page bitmap');
      assert.equal(Buffer.from(request.images[0].data.subarray(0, 4)).toString('hex'), '89504e47');
      return {
        markdown: '# 注意力机制：公式与流程\n\n**1. 缩放点积注意力**\n\n$$\\text{Attention}(Q,K,V)=\\text{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$\n\n**2. 多头注意力**\n\n$$\\text{MultiHead}(Q,K,V)=\\text{Concat}(\\text{head}_1,\\dots,\\text{head}_h)W^O$$\n\n$$\\text{head}_i=\\text{Attention}(QW_i^Q,KW_i^K,VW_i^V)$$\n\n## 3. 一个前向流程\n\n> 图：**输入序列 X** → **线性投影 WQ / WK / WV** → **缩放点积注意力** → **Softmax 权重**。\n\n图注：Q、K、V 分别表示查询、键和值；$d_k$ 是键向量维度。',
      };
    },
  };
  const placeholder = '这份 PDF 可能是扫描件或主要由图片组成。DSH 正在用视觉模型识别页面内容，请稍候…';
  const doc = {
    id: 'doc-scan', title: '扫描讲义', sourceType: 'file', fileName: 'scan.pdf', mime: 'application/pdf', fileStored: 'scan.pdf',
    blocks: [{ type: 'p', text: placeholder }], sourceBlocks: [{ type: 'p', text: placeholder }], assets: [], assetNotes: {},
  };
  const store = { filePath: (name) => path.join(dir, name), assetPath: (asset) => path.join(dir, asset.file) };
  const updated = await deepParseDocument({ ai, doc, store, stamp, cleanStr });
  assert.equal(calls.length, 1);
  assert.equal(updated.deepStats.pagesOCR, 1);
  assert.equal(updated.deepStats.formulas, 4);
  assert.equal(updated.deepStats.pdfVision, true);
  assert.equal(updated.blocks.some((b) => String(b.text || '').includes('请稍候')), false);
  assert.equal(updated.blocks.filter((b) => b.type === 'math').length, 3);
  assert.ok(updated.blocks.some((b) => b.type === 'p' && b.html && b.html.includes('katex') && b.mathCount === 1));
  assert.ok(updated.blocks.some((b) => b.html && /<strong>[^<]*缩放点积注意力<\/strong>/.test(b.html)));
  assert.ok(updated.blocks.some((b) => b.type === 'quote' && b.html && b.html.includes('<strong>输入序列 X</strong>')));
  assert.equal(updated.blocks.some((b) => (b.html || '').includes('**')), false);
  assert.equal(updated.deepWarnings.length, 0);
  fs.rmSync(dir, { recursive: true, force: true });
});
