import fs from 'node:fs';
import { normalizeBlocksMath } from './math.js';
import { blocksFromMarkdown, blocksFromPdfText, contentFromBlocks, estimateReadMinutes } from './readers.js';

export const DEEP_VERSION = 2;
export const MAX_VISION_IMAGES = 8;
export const MAX_VISION_PAGES = 8;

function limitedClean(value, max = 20000) {
  return String(value ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').trim().slice(0, max);
}

async function parallelMap(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      const index = next++;
      try { results[index] = await worker(items[index], index); }
      catch (error) { results[index] = { __error: error }; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

const IMAGE_SYSTEM = '你是嵌在 DeepSeek Harness 学习知识平台里的多模态文档识别引擎。你只输出合法 JSON 对象，不要 Markdown 代码块或额外说明。你对图片中不存在的文字绝不编造。';

async function transcribeEmbeddedImage(ai, asset, doc, imageBlocks, contextBefore, contextAfter, index) {
  if (!fs.existsSync(asset.filePath)) throw new Error('图片文件已不存在');
  const data = fs.readFileSync(asset.filePath);
  const context = [
    `图片所在资料：《${doc.title}》`,
    `图片前后的原文（仅用于判断术语，不可当成图片里一定有的文字）：\n${[contextBefore.slice(-900), contextAfter.slice(0, 600)].filter(Boolean).join('\n…\n')}`,
    asset.alt ? `原图说明：${asset.alt}` : '',
  ].filter(Boolean).join('\n');
  const result = await ai.json({
    system: IMAGE_SYSTEM,
    prompt: `请识别这张学习资料中的第 ${index + 1} 张图片。\n${context}\n\n请只返回 JSON：\n{"kind":"formula|diagram|table|chart|photo|screenshot|text|other","description":"一句准确、简短的中文图注；如果图片没有可解释的信息就写空字符串","transcript":"图片中清晰可辨认内容的完整 Markdown 转写；若没有可选文字则为空字符串"}\n\n转写要求：\n1. 按人类自然的阅读顺序；标题用 #，列表用 -，代码用围栏，表格用 Markdown 表格。\n2. 所有数学公式完整转写为可被 KaTeX 渲染的 LaTeX：行内公式 $...$，独立公式 $$...$$。不要把 \\frac、^、_ 等原始代码当成普通文字丢失结构，也不要为了转写公式而篡改原意。\n3. 坐标系/架构图/流程图等无文字图像：在 description 中忠实描述结构、箭头、各节点与关系；transcript 可留空，若图内有标签则一并转写。\n4. 只写图中真实可见的内容；看不清的局部写 [无法辨认]，不要猜测补全。\n5. 保留原图语言，不要额外解题、总结或添加图外知识。`,
    images: [{ data, mediaType: asset.mime, name: `knowledge-os-image-${index + 1}` }],
    maxTokens: 6000, temperature: 0.1, reasoningEffort: 'low',
  });
  return {
    kind: limitedClean(result.kind, 30) || 'other',
    description: limitedClean(result.description, 300),
    transcript: limitedClean(result.transcript ?? result.markdown ?? result.text, 30000),
  };
}

export function rewriteWithImageTranscripts(blocks, notes) {
  const output = [];
  for (const block of blocks || []) {
    if (block?.type === 'image' && block.assetId) {
      const note = notes[block.assetId];
      output.push({ ...block, ...(note?.description ? { caption: note.description } : {}) });
      if (note?.transcript) {
        const parsed = blocksFromMarkdown(note.transcript).blocks;
        const normalized = normalizeBlocksMath(parsed).blocks;
        for (const item of normalized) if (item.type !== 'image') output.push({ ...item, aiFrom: 'image', aiAssetId: block.assetId });
      }
      continue;
    }
    output.push(block);
  }
  return normalizeBlocksMath(output).blocks;
}

function pageText(items) {
  return (items || []).map((item) => item?.str || '').join(' ').replace(/\s+/g, ' ').trim();
}

async function renderPdf(ai, filePath, originalTitle, warnings) {
  let pdfjs, canvasLib;
  try { pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs'); canvasLib = await import('@napi-rs/canvas'); }
  catch (error) { warnings.push(`PDF 视觉模块未能加载：${error?.message || error}`); return null; }
  const { createCanvas } = canvasLib;
  if (!globalThis.DOMMatrix && canvasLib.DOMMatrix) globalThis.DOMMatrix = canvasLib.DOMMatrix;
  if (!globalThis.Path2D && canvasLib.Path2D) globalThis.Path2D = canvasLib.Path2D;
  if (!globalThis.ImageData && canvasLib.ImageData) globalThis.ImageData = canvasLib.ImageData;
  const data = new Uint8Array(fs.readFileSync(filePath));
  let pdf;
  let loadingTask;
  try {
    loadingTask = pdfjs.getDocument({ data, useSystemFonts: true, disableFontFace: true, isEvalSupported: false, verbosity: 0 });
    pdf = await loadingTask.promise;
  } catch (error) {
    warnings.push(`PDF 页面像素化失败：${error?.message || error}`);
    return null;
  }
  const pageCount = pdf.numPages;
  const pages = [];
  for (let n = 1; n <= pageCount; n++) {
    try {
      const page = await pdf.getPage(n);
      const textItems = await page.getTextContent();
      const text = pageText(textItems.items);
      let imageOps = 0;
      try {
        const ops = await page.getOperatorList();
        imageOps = ops.fnArray.filter((fn) => fn === pdfjs.OPS.paintImageXObject || fn === pdfjs.OPS.paintInlineImageXObject || fn === pdfjs.OPS.paintImageMaskXObject || fn === pdfjs.OPS.paintImageXObjectRepeat).length;
      } catch { /* operator inspection is only a prioritisation hint */ }
      pages.push({ n, page, text, imageOps, render: false, png: null, markdown: null, error: null });
    } catch (error) { warnings.push(`第 ${n} 页文本层读取失败。`); }
  }
  let chosen;
  if (pageCount <= MAX_VISION_PAGES) chosen = pages;
  else chosen = pages.filter((p) => p.text.length < 80 || p.imageOps > 0).slice(0, MAX_VISION_PAGES);
  if (!chosen.length) { try { await loadingTask.destroy(); } catch { /* ignore */ } return { pageCount, pages, usedVision: 0 }; }
  for (const item of chosen) {
    try {
      const base = item.page.getViewport({ scale: 1 });
      const scale = Math.min(2.2, 1700 / Math.max(base.width, base.height, 1));
      const viewport = item.page.getViewport({ scale });
      const canvas = createCanvas(Math.max(1, Math.ceil(viewport.width)), Math.max(1, Math.ceil(viewport.height)));
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
      await item.page.render({ canvasContext: context, viewport, canvas }).promise;
      item.png = canvas.toBuffer('image/png');
      item.render = true;
    } catch (error) { warnings.push(`第 ${item.n} 页像素化失败，已保留文本层。`); }
  }
  const renderable = chosen.filter((p) => p.render && p.png);
  const results = await parallelMap(renderable, 2, async (item) => {
    const result = await ai.json({
      system: IMAGE_SYSTEM,
      prompt: `请把这份 PDF《${originalTitle}》的第 ${item.n} 页（共 ${pageCount} 页）完整转写为可阅读的 Markdown。\n请只返回 JSON：{"markdown":"整页 Markdown 转写"}\n\n要求：\n1. 严格按页面的阅读顺序，保留标题层级、段落、列表、引用、代码、表格、图表编号与脚注。\n2. 数学公式一律转成可被 KaTeX 渲染的 LaTeX：行内 $...$，独立公式 $$...$$。特别注意分式、上下标、求和、积分、矩阵、希腊字母与公式编号；不要只抄出乱码或缺失符号。\n3. 图片、架构图、流程图、曲线图：在相应阅读位置用一段简洁的 Markdown 引用（> 图：……）描述其真正的结构与关系；坐标轴/节点文字尽量保留。\n4. 只转写本页真实可见内容，不补写不存在的内容；局部不确定写 [无法辨认]。原文若是中文保持中文，若为英文保持英文，不要翻译成另一门语言。\n5. 不要添加“以下是转写”等页外说明，不要用代码围栏包裹整个输出。`,
      images: [{ data: item.png, mediaType: 'image/png', name: `knowledge-os-pdf-page-${item.n}.png` }],
      maxTokens: 7500, temperature: 0.1, reasoningEffort: 'low',
    });
    const md = limitedClean(result.markdown ?? result.transcript ?? result.text, 50000);
    if (!md) throw new Error('empty');
    return md;
  });
  renderable.forEach((item, i) => {
    const got = results[i];
    if (got && typeof got === 'string') { item.markdown = got; item.used = true; }
    else {
      item.error = got?.__error;
      warnings.push(`第 ${item.n} 页视觉识别未成功，已保留文本层${item.error?.message ? `：${String(item.error.message).slice(0, 80)}` : ''}`);
    }
  });
  try { await loadingTask.destroy(); } catch { /* ignore */ }
  return { pageCount, pages, usedVision: renderable.filter((p) => p.used).length };
}

function blocksFromPdfVision(result, originalBlocks) {
  if (!result) return originalBlocks;
  if (result.pageCount === 1) {
    const only = result.pages[0];
    if (only?.markdown) return normalizeBlocksMath(blocksFromMarkdown(only.markdown).blocks).blocks;
    return originalBlocks;
  }
  const output = [];
  for (const item of result.pages) {
    output.push({ type: 'h3', text: `第 ${item.n} 页` });
    if (item.markdown) {
      for (const b of normalizeBlocksMath(blocksFromMarkdown(item.markdown).blocks).blocks) output.push(b);
    } else if (item.text) {
      for (const b of blocksFromPdfText(item.text)) output.push(b);
    } else output.push({ type: 'p', text: '[本页暂未识别出可读文字]' });
  }
  return normalizeBlocksMath(output).blocks;
}

/**
 * Deep parsing is deliberately DSH-native: the learner's current multimodal
 * model transcribes images, diagrams and formula-heavy PDF pages. The original
 * extracted text is always kept as fallback for pages the model fails on.
 */
export async function deepParseDocument({ ai, doc, store, stamp, cleanStr }) {
  if (doc.aiDeepVersion === DEEP_VERSION && !doc.deepNeedsRetry) return doc;
  const warnings = Array.isArray(doc.deepWarnings) ? [...doc.deepWarnings] : [];
  const stats = { ...(doc.deepStats || { imagesOCR: 0, pagesOCR: 0, formulas: doc.mathCount || 0 }) };
  let updated = structuredClone(doc);
  if (!Array.isArray(updated.sourceBlocks)) updated.sourceBlocks = structuredClone(updated.blocks || []);
  let retryable = false;
  updated.assetNotes = updated.assetNotes && typeof updated.assetNotes === 'object' ? updated.assetNotes : {};
  updated.assets = Array.isArray(updated.assets) ? updated.assets : [];
  const assetById = new Map(updated.assets.map((a) => [a.id, a]));
  const imageBlocks = (updated.blocks || []).filter((b) => b.type === 'image' && b.assetId);
  const uniqueAssetIds = [...new Set(imageBlocks.map((b) => b.assetId))];
  let visionWorkRequested = uniqueAssetIds.length > 0;
  if (uniqueAssetIds.length > MAX_VISION_IMAGES) warnings.push(`这份资料有 ${uniqueAssetIds.length} 张图片，本次优先用视觉模型识别前 ${MAX_VISION_IMAGES} 张。`);
  for (let idx = 0; idx < Math.min(uniqueAssetIds.length, MAX_VISION_IMAGES); idx++) {
    const assetId = uniqueAssetIds[idx];
    if (updated.assetNotes[assetId]?.transcript !== undefined) continue;
    const asset = assetById.get(assetId);
    if (!asset) continue;
    const blockIndex = updated.blocks.findIndex((b) => b.type === 'image' && b.assetId === assetId);
    const plainBefore = (updated.blocks.slice(Math.max(0, blockIndex - 4), blockIndex) || []).map((b) => b.text || '').join('\n');
    const plainAfter = (updated.blocks.slice(blockIndex + 1, blockIndex + 5) || []).map((b) => b.text || '').join('\n');
    try {
      const note = await transcribeEmbeddedImage(ai, { ...asset, filePath: store.assetPath(asset) }, updated, imageBlocks, plainBefore, plainAfter, idx);
      updated.assetNotes[assetId] = { ...note, recognizedAt: stamp() };
      stats.imagesOCR++;
    } catch (error) {
      if (error?.status === 415) throw error;
      retryable = true;
      warnings.push(`第 ${idx + 1} 张图片识别失败：${cleanStr?.(error?.message, 120) || String(error?.message || error).slice(0, 120)}`);
    }
  }
  let blocks = structuredClone(updated.sourceBlocks || []);
  if (uniqueAssetIds.length && Object.keys(updated.assetNotes).length) {
    const rewritten = rewriteWithImageTranscripts(blocks, updated.assetNotes);
    blocks = rewritten;
  }
  const isPdf = updated.sourceType === 'file' && (/(?:\.pdf)$/i.test(updated.fileName || '') || /application\/pdf/i.test(updated.mime || '')) && updated.fileStored;
  if (isPdf) {
    const filePath = store.filePath(updated.fileStored);
    if (fs.existsSync(filePath)) {
      const pdfResult = await renderPdf(ai, filePath, updated.title, warnings);
      if (pdfResult) {
        blocks = blocksFromPdfVision(pdfResult, blocks);
        stats.pagesOCR = pdfResult.usedVision;
        stats.pageCount = pdfResult.pageCount;
        if (pdfResult.usedVision) stats.pdfVision = true;
        if (pdfResult.pages?.some((p) => p.render && p.error)) retryable = true;
      }
    }
  }
  // Remove the placeholder that was only shown while a scan was waiting for OCR.
  if (blocks.length === 1 && blocks[0].type === 'p' && String(blocks[0].text || '').startsWith('这份 PDF 可能是扫描件')) {
    blocks = [{ type: 'p', text: '这份扫描版 PDF 暂未识别出文字，请确认当前 DSH 模型支持图片输入后再重新 AI 整理。' }];
  }
  const normalized = normalizeBlocksMath(blocks);
  updated.blocks = normalized.blocks;
  updated.content = contentFromBlocks(updated.blocks);
  updated.mathCount = normalized.mathCount;
  updated.readingMinutes = estimateReadMinutes(updated.content);
  updated.strongTags = (updated.blocks || []).filter((b) => b.type === 'math').length;
  updated.aiDeepVersion = DEEP_VERSION;
  updated.deepParsedAt = stamp();
  updated.deepStats = { ...stats, formulas: normalized.mathCount };
  updated.deepWarnings = [...new Set(warnings)].slice(0, 12);
  updated.deepNeedsRetry = retryable;
  return updated;
}
