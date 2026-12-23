import fs from 'node:fs';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { normalizeBlocksMath, blockPlainText } from './math.js';
import { MAX_IMAGE_BYTES, sniffImageMime } from './media.js';

export const MAX_IMPORT_BYTES = 45 * 1024 * 1024;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

function clean(text) {
  return String(text ?? '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function decodeEntities(text) {
  return String(text)
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function mathDelimiter(source, display) {
  const tex = String(source || '').trim().replace(/^\s*\$\$?|\$\$?\s*$/g, '').trim();
  if (!tex) return '';
  return display ? `$$${tex}$$` : `$${tex}$`;
}

/**
 * MathJax/KaTeX put the original TeX in annotations or scripts before painting
 * it. Readability otherwise keeps only visual glyph fragments. Replace those
 * wrappers with inert text delimiters before Readability runs.
 */
export function normalizeMathDom(document) {
  for (const script of [...document.querySelectorAll('script[type^="math/tex"]')]) {
    const type = script.getAttribute('type') || '';
    const placeholder = mathDelimiter(script.textContent, /mode\s*=\s*display/i.test(type));
    if (!placeholder) continue;
    const span = document.createElement('span'); span.textContent = placeholder; script.replaceWith(span);
  }
  const nodes = [...document.querySelectorAll('.katex-display,.katex,mjx-container,.MathJax_Display,.MathJax,math')];
  for (const el of nodes) {
    if (!el.parentNode || !document.contains(el)) continue;
    // Query order is outer-first; descendants of a replaced wrapper are gone
    // from the live document and must not be emitted a second time.
    let tex = el.querySelector?.('annotation[encoding="application/x-tex"]')?.textContent
      || el.querySelector?.('annotation')?.textContent
      || el.getAttribute?.('data-latex') || el.getAttribute?.('data-tex') || el.getAttribute?.('alttext')
      || el.querySelector?.('[data-mjx-tex]')?.getAttribute?.('data-mjx-tex') || '';
    if (!tex.trim()) continue;
    const display = el.classList?.contains('katex-display') || el.classList?.contains('MathJax_Display')
      || (el.tagName?.toLowerCase() === 'mjx-container' && el.getAttribute('display') === 'true')
      || (el.tagName?.toLowerCase() === 'math' && el.getAttribute('display') === 'block');
    const placeholder = mathDelimiter(tex, display);
    if (!placeholder) continue;
    const span = document.createElement('span'); span.textContent = placeholder; el.replaceWith(span);
  }
  // MediaWiki's math renderer is common in university wikis: the TeX sits in
  // the image alt attribute rather than in a MathML annotation.
  for (const img of [...document.querySelectorAll('img.mwe-math-element,img[alt^="{\\displaystyle"]')]) {
    const alt = img.getAttribute('alt') || '';
    const tex = alt.replace(/^\{\\displaystyle\s*/, '').replace(/\}$/, '');
    if (!tex.trim()) continue;
    const span = document.createElement('span'); span.textContent = mathDelimiter(tex, false); img.replaceWith(span);
  }
}

function absoluteHttpUrl(raw, baseUrl) {
  if (!raw) return '';
  const value = String(raw).trim();
  if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(value)) return value;
  if (/^data:/i.test(value)) return '';
  try {
    const url = new URL(value, baseUrl || undefined);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch { return ''; }
}

function resolveImageSource(img, baseUrl) {
  const lazyAttrs = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'data-url', 'data-echo', 'data-lazyload'];
  let src = img.getAttribute('src') || '';
  if (!src || /^data:image\/(?:gif|svg)/i.test(src) || /(?:^|\/)(?:blank|spacer|placeholder|loading)[^/]*\.(?:gif|svg)/i.test(src)) {
    const lazy = lazyAttrs.map((a) => img.getAttribute(a)).find((v) => v && !/^data:image\/(?:gif|svg)/i.test(v));
    if (lazy) src = lazy;
  }
  if (!src) {
    const set = img.getAttribute('srcset') || img.getAttribute('data-srcset') || '';
    src = set.split(',').map((s) => s.trim().split(/\s+/)[0]).filter(Boolean)[0] || '';
  }
  const resolved = absoluteHttpUrl(src, baseUrl);
  if (resolved) { img.setAttribute('src', resolved); img.setAttribute('data-kp-src', resolved); }
  return resolved;
}

export function resolveDomImages(document, baseUrl) {
  for (const img of [...document.querySelectorAll('img')]) resolveImageSource(img, baseUrl);
}

function seemsDecorativeImage(src, alt, className = '') {
  if (alt && alt.length > 2 && !/^(image|img|图片|image \d+|photo)$/i.test(alt.trim())) return false;
  const clue = `${src} ${alt} ${className}`.toLowerCase();
  return /(?:^|[\/_.-])(avatar|emoji|emoticon|icon|favicon|logo|sprite|spacer|pixel|tracking|badge|qr(?:code)?)(?:[\/_.-]|$)/.test(clue);
}

function htmlElementText(el, document, images) {
  let out = '';
  for (const child of el.childNodes) {
    if (child.nodeType === 3) { out += child.textContent || ''; continue; }
    if (child.nodeType !== 1) continue;
    const tag = child.tagName.toLowerCase();
    if (tag === 'script' || tag === 'style' || tag === 'noscript' || tag === 'svg') continue;
    if (tag === 'br') { out += '\n'; continue; }
    if (tag === 'img') {
      const src = child.getAttribute('data-kp-src') || child.getAttribute('src') || '';
      const alt = clean(child.getAttribute('alt') || '');
      if (!src || images.length >= 12 || seemsDecorativeImage(src, alt, child.getAttribute('class') || '')) continue;
      const key = `img-${images.length}`;
      images.push({ key, url: src, alt });
      out += `\n[[KPIMAGE:${key}]]\n`;
      continue;
    }
    out += htmlElementText(child, document, images);
    if (/^(?:p|div|li|blockquote|tr|h[1-6]|section)$/.test(tag)) out += '\n';
  }
  return out;
}

function blockTypeForTag(tag) {
  if (tag === 'h1' || tag === 'h2') return 'h2';
  if (tag === 'h3' || tag === 'h4') return 'h3';
  if (tag === 'li') return 'li';
  if (tag === 'blockquote') return 'quote';
  if (tag === 'pre') return 'code';
  return 'p';
}

export function blocksFromHtml(html, options = {}) {
  const { document } = parseHTML(`<html><body><div id="__kp_article">${html || ''}</div></body></html>`);
  const root = document.querySelector('#__kp_article');
  const blocks = [];
  const images = [];
  if (!root) return { blocks, images };
  const selector = 'h1,h2,h3,h4,p,li,blockquote,pre,table';
  for (const el of root.querySelectorAll(selector)) {
    if (el.closest('li') && el.tagName !== 'LI') continue;
    if (el.closest('pre,table') && !['PRE', 'TABLE'].includes(el.tagName)) continue;
    if (el.closest('blockquote') && el.tagName !== 'BLOCKQUOTE') continue;
    const tag = el.tagName.toLowerCase();
    if (tag === 'table') {
      const rows = [...el.querySelectorAll('tr')].map((tr) => [...tr.querySelectorAll('th,td')].map((cell) => clean(cell.textContent)).join('  |  ')).filter((row) => row.replace(/[|\s]/g, ''));
      if (rows.length) {
        const last = blocks[blocks.length - 1];
        const text = rows.join('\n');
        if (!last || last.text !== text) blocks.push({ type: 'code', text });
      }
      continue;
    }
    let raw;
    if (tag === 'pre') raw = el.textContent || '';
    else raw = htmlElementText(el, document, images);
    const pieces = raw.split(/\[\[KPIMAGE:([a-z0-9-]+)\]\]/i);
    for (let i = 0; i < pieces.length; i++) {
      if (i % 2 === 1) {
        const image = images.find((x) => x.key === pieces[i]);
        if (image) blocks.push({ type: 'image', token: image.key, alt: image.alt });
        continue;
      }
      let text = clean(pieces[i]).replace(/\n{2,}/g, '\n');
      if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') text = text.replace(/\s*[¶§]\s*$/u, '').trim();
      if (!text || text.length > 20000) continue;
      const type = blockTypeForTag(tag);
      const last = blocks[blocks.length - 1];
      // Many docs render a pull-quote and then repeat the same lead as a paragraph.
      if (last && last.type !== 'image' && last.text === text) continue;
      blocks.push({ type, text });
    }
  }
  return { blocks, images };
}

export function blocksFromMarkdown(input, options = {}) {
  const markdown = String(input || '').replace(/\r\n?/g, '\n').trim();
  if (!markdown) return { blocks: [], images: [] };
  const blocks = [];
  const images = [];
  let paragraph = [];
  const flush = () => {
    if (!paragraph.length) return;
    const raw = paragraph.join('\n').trim();
    paragraph = [];
    if (!raw) return;
    const heading = raw.match(/^(#{1,4})\s+([\s\S]+)$/);
    if (heading && !heading[2].includes('\n')) { blocks.push({ type: heading[1].length <= 2 ? 'h2' : 'h3', text: heading[2].trim() }); return; }
    const lines = raw.split('\n');
    for (const line of lines) {
      if (!line.trim()) continue;
      if (/^([-*•]|\d+[.)])\s+/.test(line)) blocks.push({ type: 'li', text: line.replace(/^([-*•]|\d+[.)])\s+/, '').trim() });
      else blocks.push({ type: 'p', text: line.trim() });
    }
  };
  let code = null;
  for (const line of markdown.split('\n')) {
    if (code) {
      if (/^```/.test(line.trim())) { blocks.push({ type: 'code', text: code.join('\n') }); code = null; }
      else code.push(line);
      continue;
    }
    if (/^```/.test(line.trim())) { flush(); code = []; continue; }
    if (!line.trim()) { flush(); continue; }
    if (/^#{1,4}\s+/.test(line)) { flush(); paragraph.push(line); flush(); continue; }
    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) { flush(); continue; }
    if (/^\s*>\s?/.test(line)) { flush(); blocks.push({ type: 'quote', text: line.replace(/^\s*>\s?/, '').trim() }); continue; }
    const imageOnly = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)$/);
    const embedded = [...line.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)];
    if (embedded.length) {
      flush();
      let textWithout = line;
      for (const hit of embedded) {
        const alt = clean(hit[1] || '');
        let url = hit[2].trim();
        if (url.startsWith('<') && url.endsWith('>')) url = url.slice(1, -1);
        url = absoluteHttpUrl(url, options.baseUrl || '');
        if (url && images.length < 12) {
          const key = `img-${images.length}`;
          images.push({ key, url, alt });
          blocks.push({ type: 'image', token: key, alt });
          textWithout = textWithout.replace(hit[0], ' ');
        } else if (alt && !imageOnly) {
          textWithout = textWithout.replace(hit[0], alt);
        } else if (!textWithout.trim()) {
          // Leave a readable fallback only when the image cannot be fetched.
          if (alt) blocks.push({ type: 'p', text: `[图片：${alt}]` });
          textWithout = textWithout.replace(hit[0], '');
        }
      }
      if (textWithout.trim()) paragraph.push(textWithout.trim());
      continue;
    }
    paragraph.push(line);
  }
  if (code) blocks.push({ type: 'code', text: code.join('\n') });
  flush();
  return { blocks, images };
}

export function blocksFromText(input) {
  const text = clean(input);
  if (!text) return [];
  const blocks = blocksFromMarkdown(text).blocks;
  return normalizeBlocksMath(blocks.length ? blocks : [{ type: 'p', text }]).blocks;
}

// PDF text extraction returns one line per visual line. Reflow wrapped lines into
// readable paragraphs and turn short, standalone lines into headings.
export function blocksFromPdfText(input) {
  const lines = String(input ?? '').replace(/\r\n?/g, '\n').split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (!lines.length) return [];
  const terminal = /[.!?。！？:：;；]$/;
  const isHeading = (line, i) => {
    if (line.length > 76 || /[.!?。！？]$/.test(line)) return false;
    const words = line.split(/\s+/).filter(Boolean).length;
    const cjk = (line.match(/[\u3400-\u9fff]/g) || []).length;
    const compact = (words <= 8 && line.length <= 72) || (cjk > 0 && cjk <= 26 && line.length <= 36 && words <= 2);
    return compact && (i === 0 || terminal.test(lines[i - 1]));
  };
  const blocks = [];
  let para = '';
  const flush = () => { if (para) blocks.push({ type: 'p', text: para }); para = ''; };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^(?:[•·▪◦●]|[-*])\s+/.test(line)) { flush(); blocks.push({ type: 'li', text: line.replace(/^(?:[•·▪◦●]|[-*])\s+/, '') }); continue; }
    if (isHeading(line, i)) { flush(); blocks.push({ type: 'h2', text: line }); continue; }
    if (para && terminal.test(lines[i - 1]) && /^[A-Z0-9\u3400-\u9fff]/.test(line)) flush();
    if (!para) para = line;
    else if (/[\u3400-\u9fff]$/.test(para) && /^[\u3400-\u9fff]/.test(line)) para += line;
    else if (/-$/.test(para) && /^[a-z]/.test(line)) para = para.slice(0, -1) + line;
    else para += ' ' + line;
  }
  flush();
  return blocks.length ? blocks : blocksFromText(input);
}

export function contentFromBlocks(blocks) {
  return (blocks || []).map(blockPlainText).filter(Boolean).join('\n\n');
}

function decodeHtmlBuffer(buffer, contentType = '') {
  const head = Buffer.from(buffer).subarray(0, 4096).toString('latin1');
  const hint = `${contentType} ${head.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] || ''}`.toLowerCase();
  let encoding = 'utf-8';
  if (/gbk|gb2312|gb18030/.test(hint)) encoding = 'gbk';
  else if (/big5/.test(hint)) encoding = 'big5';
  try { return new TextDecoder(encoding).decode(buffer); } catch { return new TextDecoder('utf-8').decode(buffer); }
}

export function extractReadableHtml(html, fallbackTitle = '', options = {}) {
  let article = null;
  const { document } = parseHTML(html);
  const pageTitle = clean(document.querySelector('title')?.textContent || '');
  // Prepare native formulas and lazy images on the live document first; the
  // article fragment that Readability returns is cloned from this same DOM.
  try { normalizeMathDom(document); } catch { /* malformed math is left as text */ }
  try { resolveDomImages(document, options.baseUrl || ''); } catch { /* keep original images */ }
  try {
    article = new Readability(document, { charThreshold: 120, keepClasses: false }).parse();
  } catch { /* fall back to body text below */ }
  let blocks = [];
  let images = [];
  if (article?.content) { const got = blocksFromHtml(article.content, options); blocks = got.blocks; images = got.images; }
  if (!blocks.length) {
    const body = document.querySelector('article,main,#content,.content,body');
    const got = blocksFromHtml(body?.innerHTML || '', options); blocks = got.blocks; images = got.images;
  }
  if (!blocks.length) {
    // A client-rendered page often has only a short loading shell plus a large
    // inline <script>. Never mistake JavaScript source for article text: strip
    // executable/style nodes before taking the last-resort text fallback.
    const readableBody = document.body?.cloneNode(true);
    readableBody?.querySelectorAll('script,style,noscript,template,svg,canvas').forEach((node) => node.remove());
    const text = clean(readableBody?.textContent || document.documentElement?.textContent || '');
    blocks = blocksFromText(text);
  }
  const normalized = normalizeBlocksMath(blocks);
  blocks = normalized.blocks;
  const content = contentFromBlocks(blocks);
  return {
    title: clean(article?.title || pageTitle || fallbackTitle), blocks, content, excerpt: clean(article?.excerpt || ''),
    pendingImages: images, mathCount: normalized.mathCount || 0,
  };
}

function looksBlocked(title, text, finalUrl = '') {
  const head = String(text || '').slice(0, 1200);
  const t = String(title || '').trim();
  if (/^(?:安全验证|验证码|人机验证|访问验证|Just a moment|Attention Required|Access Denied|403 Forbidden|404 Not Found)(?:\s|$|[-—·|:：])/i.test(t)) return true;
  if (/Warning:.*(?:CAPTCHA|error|blocked|login|forbidden)/i.test(head)) return true;
  if (/(?:\/account\/unhuman|\/captcha|\/signin|\/login)(?:[/?#]|$)/i.test(finalUrl) && head.length < 3000) return true;
  if (/(?:请完成安全验证|请输入验证码|验证您的身份|Enable JavaScript and cookies to continue|Checking your browser before accessing|Too Many Requests)/i.test(head) && head.length < 5000) return true;
  return false;
}

function textAmount(blocks) {
  return (blocks || []).reduce((n, b) => n + (b.type === 'image' ? 0 : String(b.text || '').length), 0);
}

function usableExtraction(extracted) {
  const chars = textAmount(extracted.blocks);
  if (looksBlocked(extracted.title, extracted.content, extracted.sourceUrl || '')) return false;
  if (chars >= 60) return true;
  return (extracted.pendingImages || []).length > 0 && chars >= 1;
}

function errorDetail(error) {
  const message = String(error?.message || error || '未知错误');
  if (/abort|timeout|timed out|超时/i.test(message) || error?.name === 'TimeoutError') return '请求超时';
  if (/Execution context was destroyed|Target page, context or browser has been closed|browser has been closed|Navigation failed/i.test(message)) return '页面发生了跳转或中止';
  if (/net::ERR_|ECONNREFUSED|ENOTFOUND|EAI_AGAIN/i.test(message)) return '网络不可达';
  if (/返回的是验证页|验证码|人机验证|安全验证/.test(message)) return '页面要求登录或人机验证';
  if (/正文过短|没有提取到足够的正文/.test(message)) return '没有获取到足够的正文';
  if (/HTTP (\d+)/.test(message)) return message.match(/HTTP (\d+)/)[0];
  if (/no browser|not installed|not found/i.test(message)) return '未找到可用浏览器';
  return message.replace(/^[a-zA-Z.]+:\s*/, '').slice(0, 32) || '读取失败';
}

async function tryJinaReader(url, raw, attempts) {
  // Jina's hosted Reader requires a bearer token for programmatic use. Keep it
  // as an optional accelerator instead of making every blocked page wait for
  // an anonymous request that can only return HTTP 401.
  const apiKey = String(process.env.JINA_API_KEY || '').trim();
  if (!apiKey) { attempts.push('Jina Reader（未配置可选的 JINA_API_KEY，已跳过）'); return null; }
  try {
    const response = await fetch(`https://r.jina.ai/${url.href}`, {
      signal: AbortSignal.timeout(45000),
      headers: { authorization: `Bearer ${apiKey}`, 'user-agent': UA, accept: 'text/plain', 'x-return-format': 'markdown', 'x-with-generated-alt': 'true' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const rawText = await response.text();
    if (rawText.length > MAX_IMPORT_BYTES) throw new Error('返回内容过大');
    const marker = rawText.search(/^Markdown Content:\s*$/m);
    const header = marker >= 0 ? rawText.slice(0, marker) : rawText.slice(0, 2500);
    const body = marker >= 0 ? rawText.slice(marker).replace(/^Markdown Content:\s*$/m, '').trim() : rawText.trim();
    const title = clean(header.match(/^Title:\s*(.+)$/m)?.[1] || raw.hostname);
    const finalUrl = header.match(/^Final URL:\s*(.+)$/m)?.[1]?.trim() || url.href;
    if (!body || body.length < 60 || /^Warning:/m.test(header) || looksBlocked(title, body, finalUrl)) throw new Error('页面需要登录或人机验证');
    const parsed = blocksFromMarkdown(body, { baseUrl: finalUrl });
    let blocks = parsed.blocks.map((b) => b.type === 'code' ? b : { ...b, text: String(b.text || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\((?:https?:)?\/\/[^)]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim() }).filter((b) => b.type === 'image' || b.text);
    const normalized = normalizeBlocksMath(blocks);
    blocks = normalized.blocks;
    const content = contentFromBlocks(blocks);
    if (textAmount(blocks) < 60 && !(blocks.some((b) => b.type === 'image') && textAmount(blocks) > 0)) throw new Error('提取到的正文过短');
    return {
      title, blocks, content, excerpt: '', pendingImages: parsed.images, mathCount: normalized.mathCount || 0,
      mime: 'text/html', size: Buffer.byteLength(rawText), sourceType: 'url', sourceUrl: finalUrl,
      extraction: { method: 'jina-reader', label: 'Jina Reader', fallback: true },
    };
  } catch (error) {
    attempts.push(`Jina Reader（${errorDetail(error)}）`);
    return null;
  }
}

function findBrowserExecutable() {
  const candidates = [
    process.env.KNOWLEDGE_OS_BROWSER_PATH,
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

async function tryRenderedBrowser(url, attempts, hints = {}) {
  const executablePath = findBrowserExecutable();
  if (!executablePath) { attempts.push('浏览器渲染（未找到 Chrome / Edge）'); return null; }
  let browser;
  try {
    const { chromium } = await import('playwright-core');
    browser = await chromium.launch({ headless: true, executablePath, args: ['--disable-blink-features=AutomationControlled'] });
    const context = await browser.newContext({ locale: 'zh-CN', userAgent: UA, viewport: { width: 1365, height: 900 } });
    const page = await context.newPage();
    await page.goto(url.href, { waitUntil: 'domcontentloaded', timeout: 35000 });
    await page.waitForTimeout(2200);
    // Scroll once so lazy-loaded articles/images enter the DOM.
    await page.evaluate(async () => { for (let i = 0; i < 3; i++) { window.scrollBy(0, 760); await new Promise((r) => setTimeout(r, 260)); } window.scrollTo(0, 0); });
    const finalUrl = page.url();
    const pageTitle = clean(await page.title().catch(() => ''));
    const bodyText = await page.locator('body').innerText({ timeout: 2500 }).catch(() => '');
    if (looksBlocked(pageTitle, bodyText, finalUrl)) throw new Error('页面要求登录或人机验证');
    const html = await page.content();
    if (pageTitle && !looksBlocked(pageTitle, bodyText, finalUrl)) hints.title = pageTitle;
    const extracted = extractReadableHtml(html, pageTitle || url.hostname, { baseUrl: finalUrl });
    if (usableExtraction(extracted)) {
      return { ...extracted, mime: 'text/html', size: Buffer.byteLength(html), sourceType: 'url', sourceUrl: finalUrl,
        extraction: { method: 'browser', label: '真实浏览器渲染', fallback: true } };
    }
    // Canvas/JS-only pages may have no DOM text. Keep a screenshot as an image
    // block so DSH's vision model can transcribe it during AI enrichment.
    if (bodyText.trim().length < 40 && !looksBlocked(pageTitle, bodyText, finalUrl)) {
      const screenshot = await page.screenshot({ type: 'png', fullPage: false });
      const key = 'browser-visual';
      const blocks = [{ type: 'image', token: key, alt: `浏览器渲染截图：${pageTitle || url.hostname}`, caption: 'DSH 将用视觉模型识别这张网页截图' }];
      return { title: pageTitle || url.hostname, blocks, content: contentFromBlocks(blocks), excerpt: '', pendingImages: [{ key, data: Buffer.from(screenshot), alt: '网页截图' }], mathCount: 0,
        mime: 'text/html', size: Buffer.byteLength(html), sourceType: 'url', sourceUrl: finalUrl,
        extraction: { method: 'browser-vision', label: '浏览器渲染 + DSH 视觉识别', fallback: true } };
    }
    throw new Error('没有提取到足够的正文');
  } catch (error) {
    attempts.push(`真实浏览器渲染（${errorDetail(error)}）`);
    return null;
  } finally { try { await browser?.close(); } catch { /* ignore */ } }
}

function normalizedUrlKey(raw) {
  try {
    const u = new URL(raw);
    u.hash = '';
    u.pathname = u.pathname.replace(/\/+$/, '') || '/';
    return `${u.protocol}//${u.host}${u.pathname}${u.search}`;
  } catch { return ''; }
}

function titleBigrams(value) {
  const s = String(value || '').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  const set = new Set();
  if (s.length < 2) { if (s) set.add(s); return set; }
  for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
  return set;
}

export function relevantSearchSources(targetUrl, targetTitle, sources = []) {
  let target;
  try { target = new URL(targetUrl); } catch { return []; }
  const targetPath = target.pathname + target.search;
  const ids = [...targetPath.matchAll(/\d{5,}/g)].map((m) => m[0]);
  const wanted = normalizedUrlKey(target.href);
  const wantedTitle = looksBlocked(targetTitle, '', target.href) ? '' : clean(targetTitle);
  const titleTokens = titleBigrams(wantedTitle);
  const seen = new Set();
  const ranked = [];
  for (const source of Array.isArray(sources) ? sources : []) {
    if (!source || typeof source.url !== 'string') continue;
    if (looksBlocked(source.title || '', '', source.url)) continue;
    const url = source.url.replace(/#.*$/, '');
    const key = normalizedUrlKey(url);
    if (!key || seen.has(key)) continue;
    let match = false;
    let score = 0;
    if (key === wanted) { match = true; score = 1; }
    if (!match && ids.length) {
      let candidate;
      try { candidate = new URL(url); } catch { /* not a valid result URL */ }
      if (candidate && [...(candidate.pathname + candidate.search).matchAll(/\d{5,}/g)].some((m) => ids.includes(m[0]))) { match = true; score = 0.9; }
    }
    if (!match && titleTokens.size >= 4) {
      const got = titleBigrams(source.title || '');
      let overlap = 0;
      for (const part of titleTokens) if (got.has(part)) overlap++;
      score = Math.max(score, overlap / titleTokens.size);
      if (score >= 0.62) match = true;
    }
    if (!match) continue;
    const text = clean(source.summary || source.snippet || '');
    if (text.length < 120) continue;
    seen.add(key);
    ranked.push({ url, title: clean(source.title || ''), text, publishedAt: source.publishedAt || null, relevance: score });
  }
  // Prefer the original URL's index snapshot, then longer/more relevant copies
  // so that one short social snippet cannot crowd out the actual article.
  return ranked.sort((a, b) => (b.relevance - a.relevance) || (b.text.length - a.text.length)).slice(0, 3);
}

async function tryWebSearchSnapshot(url, attempts, webSearch, titleHint = '') {
  if (typeof webSearch !== 'function') { attempts.push('AI 联网检索（此环境未提供搜索服务）'); return null; }
  const queries = [url.href];
  if (titleHint && titleHint.length >= 4) queries.unshift(`${titleHint} ${url.hostname}`);
  const found = [];
  for (const query of queries) {
    try {
      const result = await webSearch(query);
      const relevant = relevantSearchSources(url.href, titleHint, result?.sources || []);
      for (const item of relevant) if (!found.some((x) => normalizedUrlKey(x.url) === normalizedUrlKey(item.url))) found.push(item);
      if (found.length) break;
    } catch (error) { attempts.push(`AI 联网检索（${errorDetail(error)}）`); }
  }
  if (!found.length) {
    attempts.push('AI 联网检索（未找到与原文对应的可读结果）');
    return null;
  }
  const blocks = [{
    type: 'quote',
    text: '原网页拒绝自动读取或只返回了不完整内容。以下整理自 DSH 联网搜索找到的相关索引快照，可能不是原文全文或并非最新版本；请以每条来源链接为准。',
  }];
  for (const item of found) {
    if (item.title) blocks.push({ type: 'h2', text: item.title });
    const parsed = blocksFromMarkdown(item.text, { baseUrl: item.url });
    blocks.push(...parsed.blocks.filter((b) => b.type !== 'image'));
    blocks.push({ type: 'p', text: `检索来源：${item.url}` });
  }
  const normalized = normalizeBlocksMath(blocks);
  const content = contentFromBlocks(normalized.blocks);
  return {
    title: clean(titleHint) || found.find((x) => normalizedUrlKey(x.url) === normalizedUrlKey(url.href))?.title || url.hostname,
    blocks: normalized.blocks, content, excerpt: '', pendingImages: [], mathCount: normalized.mathCount || 0,
    mime: 'text/markdown', size: Buffer.byteLength(content), sourceType: 'url', sourceUrl: url.href,
    extraction: {
      method: 'search-snapshot', label: 'DSH 联网检索快照 · 非原文全文', fallback: true, secondarySource: true,
      sourceCount: found.length, sourceUrls: found.map((x) => x.url),
    },
  };
}

async function tryDeepSeekFetch(url, raw, attempts, deepFetch) {
  if (typeof deepFetch !== 'function') return null;
  try {
    const result = await deepFetch(url.href);
    if (!result || Number(result.statusCode) >= 400) throw new Error(`HTTP ${result?.statusCode || 502}`);
    const kind = result.body?.kind || '';
    const content = String(result.body?.content || result.content || '');
    if (!content || content.length < 60) throw new Error('提取到的正文过短');
    let extracted;
    if (kind === 'markdown' || kind === 'text') {
      const parsed = blocksFromMarkdown(content, { baseUrl: result.url || url.href });
      const normalized = normalizeBlocksMath(parsed.blocks);
      extracted = { title: clean(url.hostname), blocks: normalized.blocks, content: contentFromBlocks(normalized.blocks), excerpt: '', pendingImages: parsed.images, mathCount: normalized.mathCount || 0 };
    } else {
      extracted = extractReadableHtml(content, url.hostname, { baseUrl: result.url || url.href });
    }
    if (looksBlocked(extracted.title, extracted.content, url.href) || textAmount(extracted.blocks) < 60) throw new Error('返回的是验证页或正文过短');
    return { ...extracted, mime: kind === 'html' ? 'text/html' : 'text/markdown', size: Buffer.byteLength(content), sourceType: 'url', sourceUrl: result.url || url.href,
      extraction: { method: 'deepseek-fetch', label: 'DSH 网页读取服务', fallback: true } };
  } catch (error) {
    attempts.push(`DSH 网页读取（${errorDetail(error)}）`);
    return null;
  }
}

/**
 * Acquisition ladder: free direct HTTP → Jina public Reader → real system
 * browser (JS/lazy content) → optional DSH paid fetch provider. Every fallback
 * is source-checked: a CAPTCHA page is never accepted as article text.
 */
export async function extractFromUrl(rawUrl, options = {}) {
  let url;
  try { url = new URL(String(rawUrl).trim()); } catch { throw new Error('链接格式不正确，请粘贴完整的 http(s) 链接。'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('目前只支持 http 或 https 链接。');
  const attempts = [];
  const hints = { title: '' };
  // 1) Direct HTTP
  try {
    const response = await fetch(url.href, {
      redirect: 'follow', signal: AbortSignal.timeout(25000),
      headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.8', 'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8' },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > MAX_IMPORT_BYTES) throw new Error('网页内容超过 45 MB');
    const contentType = response.headers.get('content-type') || '';
    const finalName = decodeURIComponent(new URL(response.url || url.href).pathname.split('/').pop() || url.hostname) || url.hostname;
    if (/pdf/i.test(contentType) || /\.pdf$/i.test(url.pathname)) {
      const file = await extractFromFile(Buffer.from(buffer), `${finalName.replace(/\.pdf$/i, '') || '网页 PDF'}.pdf`, 'application/pdf');
      return { ...file, sourceType: 'url', sourceUrl: response.url || url.href, extraction: { ...(file.extraction || {}), method: 'direct-pdf', label: '网页 PDF' } };
    }
    // Raw source files and Markdown notes are often served as text/plain.
    // Read them directly instead of sending them through the HTML reader,
    // which would (correctly) reject them as "too short".
    const plainKind = /^(?:text\/plain|text\/markdown|text\/x-markdown|application\/(?:json|yaml|x-yaml|xml|toml|csv))(?:\s*;|$)/i.test(contentType.trim())
      || /\.(?:md|mdx|markdown|txt|json|ya?ml|csv|toml|xml|log)$/i.test(url.pathname);
    if (plainKind) {
      let textName = finalName || '网页文本';
      if (!/\.[a-z0-9]{1,10}$/i.test(textName)) textName += /markdown/i.test(contentType) ? '.md' : /json/i.test(contentType) ? '.json' : '.txt';
      const file = await extractFromFile(Buffer.from(buffer), textName, contentType);
      return { ...file, sourceType: 'url', sourceUrl: response.url || url.href, extraction: { ...(file.extraction || {}), method: 'direct-text', label: '网页文本直连', fallback: false } };
    }
    const html = decodeHtmlBuffer(buffer, contentType);
    const extracted = extractReadableHtml(html, finalName, { baseUrl: response.url || url.href });
    if (!looksBlocked(extracted.title, html.slice(0, 4000), response.url || url.href)) hints.title = extracted.title;
    if (!usableExtraction(extracted)) throw new Error(/安全验证|captcha|验证码/i.test(html.slice(0, 5000)) ? '页面要求登录或人机验证' : '提取到的正文过短');
    return { ...extracted, mime: 'text/html', size: buffer.byteLength, sourceType: 'url', sourceUrl: response.url || url.href,
      extraction: { method: 'direct', label: '网页直连', fallback: false } };
  } catch (error) { attempts.push(`网页直连（${errorDetail(error)}）`); }
  // 2) Jina Reader (open-source reader service, renders many JS pages to MD)
  const viaJina = await tryJinaReader(url, true, attempts);
  if (viaJina) return viaJina;
  // 3) Real local browser using installed Edge/Chrome (no browser download)
  const viaBrowser = await tryRenderedBrowser(url, attempts, hints);
  if (viaBrowser) return viaBrowser;
  // 4) DSH's paid fetch provider if installed/selected
  const viaDeepSeek = await tryDeepSeekFetch(url, true, attempts, options.deepFetch);
  if (viaDeepSeek) return viaDeepSeek;
  // 5) AI search-assisted rescue: use DSH's web search provider to find a
  // legitimate indexed copy/mirror, then verify URL or title relevance. Never
  // accept a random search result as if it were the requested article.
  const viaSearch = await tryWebSearchSnapshot(url, attempts, options.webSearch, hints.title);
  if (viaSearch) return viaSearch;
  throw new Error(`没能读取这个网页。${attempts.length ? `已尝试：${attempts.join('；')}。` : ''}该站点可能需要登录或人机验证。请在浏览器登录后复制正文，用“粘贴文本”导入；扫描件可导出为 PDF / 图片上传，由 DSH 视觉模型识别。`);
}

function extOf(name = '', mime = '') {
  const m = String(name).toLowerCase().match(/\.([a-z0-9]+)$/);
  if (m) return m[1];
  if (/pdf/.test(mime)) return 'pdf';
  if (/wordprocessingml/.test(mime)) return 'docx';
  if (/presentationml/.test(mime)) return 'pptx';
  if (/spreadsheetml/.test(mime)) return 'xlsx';
  if (/html/.test(mime)) return 'html';
  if (/markdown/.test(mime)) return 'md';
  if (/json/.test(mime)) return 'json';
  return 'txt';
}

function baseName(name = '未命名资料') {
  return String(name).replace(/\.[^.]+$/, '').trim() || '未命名资料';
}

async function extractPptx(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => Number(a.match(/slide(\d+)\.xml/)[1]) - Number(b.match(/slide(\d+)\.xml/)[1]));
  const blocks = [];
  const pendingImages = [];
  for (let i = 0; i < slideNames.length; i++) {
    const xml = await zip.files[slideNames[i]].async('string');
    const texts = [];
    for (const match of xml.matchAll(/<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>/g)) {
      const t = clean(decodeEntities(match[1]));
      if (t) texts.push(t);
    }
    if (texts.length) {
      blocks.push({ type: 'h2', text: `第 ${i + 1} 页` });
      for (const t of texts) blocks.push({ type: 'p', text: t });
    }
    const base = slideNames[i].split('/').pop();
    const relsName = `ppt/slides/_rels/${base}.rels`;
    if (zip.files[relsName]) {
      const rels = await zip.files[relsName].async('string');
      for (const match of xml.matchAll(/r:(?:embed|link)="([^"]+)"/g)) {
        const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((tag) => new RegExp(`Id="${match[1]}"`).test(tag));
        const target = rel?.match(/Target="([^"]+)"/)?.[1];
        if (!target || !/\.(?:png|jpe?g|webp|gif)$/i.test(target)) continue;
        const mediaPath = path.posix.normalize(path.posix.join('ppt/slides', target)).replace(/^\/+/, '');
        if (!zip.files[mediaPath]) continue;
        const existing = pendingImages.find((p) => p.path === mediaPath);
        let item = existing;
        if (!item && pendingImages.length < 12) {
          const ext = mediaPath.split('.').pop().toLowerCase();
          const mime = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
          const data = await zip.files[mediaPath].async('base64');
          item = { key: `pptx-${pendingImages.length}`, path: mediaPath, url: `data:${mime};base64,${data}`, alt: `第 ${i + 1} 页的图片` };
          pendingImages.push(item);
        }
        if (item && !blocks.some((b) => b.type === 'image' && b.keyRef === item.key)) {
          blocks.push({ type: 'image', token: item.key, alt: item.alt, keyRef: item.key });
        }
      }
    }
  }
  return { blocks, pendingImages: pendingImages.map(({ key, url, alt }) => ({ key, url, alt })) };
}

async function extractWorkbook(buffer) {
  const workbook = new ExcelJS.Workbook();
  try { await workbook.xlsx.load(buffer); }
  catch { throw new Error('无法读取这个 Excel 工作簿，请确认是有效的 .xlsx 文件（旧版 .xls 请先另存为 .xlsx）。'); }
  const blocks = [];
  workbook.eachSheet((sheet) => {
    const rows = [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      const cells = [];
      for (let i = 1; i <= row.cellCount; i++) {
        const cell = row.getCell(i);
        let value = '';
        try { value = String(cell.text ?? ''); } catch { value = ''; }
        cells.push(value.replace(/\r?\n/g, ' / ').replace(/\t/g, ' ').trim());
      }
      const line = cells.join(' | ').trim();
      if (line.replace(/[|\s]/g, '')) rows.push(line);
    });
    if (!rows.length) return;
    blocks.push({ type: 'h2', text: `工作表：${sheet.name}` });
    for (const row of rows) blocks.push({ type: 'code', text: row });
  });
  return blocks;
}

export async function extractFromFile(buffer, name = '未命名资料', mime = '') {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (!buf.length) throw new Error('文件是空的。');
  if (buf.length > MAX_IMPORT_BYTES) throw new Error('文件超过 45 MB，暂不支持导入。');
  const ext = extOf(name, mime);
  let blocks = [];
  let pendingImages = [];
  let extraction = null;
  let title = baseName(name);
  if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext) || /^image\/(?:png|jpe?g|webp|gif)$/i.test(mime)) {
    const actualMime = sniffImageMime(buf);
    if (!actualMime) throw new Error('无法识别这张图片，请使用 PNG、JPG、WebP 或 GIF。');
    if (buf.length > MAX_IMAGE_BYTES) throw new Error('单张图片超过 8 MB，请压缩或截图后再上传。');
    return {
      title, blocks: [{ type: 'image', token: 'uploaded', alt: title }], content: `[图片：${title}]`,
      pendingImages: [{ key: 'uploaded', data: buf, alt: title }], mime: actualMime, size: buf.length,
      extraction: { method: 'image-upload', label: '图片 · 等待 DSH 视觉识别', needsVision: true }, mathCount: 0,
    };
  }
  if (ext === 'pdf' || mime === 'application/pdf') {
    let parsed;
    // pdf-parse 1.1.1 can read past a small Node Buffer into the shared pool
    // backing store. Pass a copy with its own exact-sized ArrayBuffer.
    try { parsed = await pdfParse(new Uint8Array(buf)); } catch (error) { throw new Error(`PDF 解析失败：${error?.message || '文件可能已损坏或加密'}。`); }
    blocks = blocksFromPdfText(parsed.text || '');
    const infoTitle = clean(parsed.info?.Title || '');
    if (infoTitle && infoTitle.length < 150) title = infoTitle;
    extraction = { method: 'pdf-text', label: 'PDF 文本层', needsVision: true, pageCount: Number(parsed.numpages) || null };
    if (!blocks.length || textAmount(blocks) < 12) {
      blocks = [{ type: 'p', text: '这份 PDF 可能是扫描件或主要由图片组成。DSH 正在用视觉模型识别页面内容，请稍候…' }];
    }
  } else if (ext === 'docx') {
    try {
      const result = await mammoth.convertToHtml({ buffer: buf }, {
        convertImage: mammoth.images.imgElement(async (image) => {
          const base64 = await image.read('base64');
          return { src: `data:${image.contentType};base64,${base64}` };
        }),
      });
      const parsed = blocksFromHtml(result.value || '');
      blocks = parsed.blocks; pendingImages = parsed.images;
      if (!blocks.length) {
        const raw = await mammoth.extractRawText({ buffer: buf });
        blocks = blocksFromText(raw.value || '');
      }
      extraction = { method: 'docx', label: 'Word 正文与内嵌图片', needsVision: pendingImages.length > 0 };
    } catch (error) { throw new Error(`Word 文档解析失败：${error?.message || '文件可能已损坏'}。`); }
  } else if (ext === 'pptx') {
    const parsed = await extractPptx(buf);
    blocks = parsed.blocks; pendingImages = parsed.pendingImages;
    extraction = { method: 'pptx', label: 'PowerPoint 正文与图片', needsVision: pendingImages.length > 0 };
  } else if (ext === 'xlsx') {
    blocks = await extractWorkbook(buf);
    extraction = { method: 'xlsx', label: 'Excel 表格', needsVision: false };
  } else if (['html', 'htm', 'xhtml'].includes(ext) || /html/.test(mime)) {
    const extracted = extractReadableHtml(buf.toString('utf8'), title);
    return { ...extracted, mime: mime || 'text/html', size: buf.length, extraction: { method: 'html-file', label: 'HTML', fallback: false, needsVision: (extracted.pendingImages || []).length > 0 } };
  } else if (['md', 'markdown', 'txt', 'csv', 'tsv', 'json', 'log', 'yaml', 'yml', 'xml'].includes(ext) || /^text\//.test(mime)) {
    blocks = blocksFromText(buf.toString('utf8'));
  } else if (ext === 'doc' || ext === 'ppt' || ext === 'xls' || ext === 'epub') {
    throw new Error(`暂不支持旧版/该格式（.${ext}）。请另存为 PDF、DOCX、PPTX、XLSX 或 TXT 后上传。`);
  } else {
    const text = buf.toString('utf8');
    if (/^\s*<(!doctype|html)/i.test(text)) {
      const extracted = extractReadableHtml(text, title);
      return { ...extracted, mime: mime || 'text/html', size: buf.length };
    }
    blocks = blocksFromText(text);
  }
  const normalized = normalizeBlocksMath(blocks);
  blocks = normalized.blocks;
  let content = contentFromBlocks(blocks);
  if ((!content || content.length < 20) && !pendingImages.length) {
    throw new Error('未能提取到可读文字。请确认文件未损坏，或另存为 PDF / DOCX / TXT 后重试。');
  }
  // Guard against binary garbage accidentally imported as text.
  const bad = (content.match(/[\u0000-\u0008\u000e-\u001f\ufffd]/g) || []).length;
  if (bad / Math.max(1, content.length) > 0.03) throw new Error('文件内容无法识别为文本，请确认格式后重试。');
  blocks = blocks.filter((b) => b.type === 'image' || !/[\u0000-\u0008\u000e-\u001f]/.test(b.text || ''));
  content = contentFromBlocks(blocks);
  return { title, blocks, content, pendingImages, extraction, mime: mime || '', size: buf.length, mathCount: normalized.mathCount || 0 };
}

export function guessTags(title = '', text = '', sourceUrl = '') {
  const hay = `${title}\n${String(text).slice(0, 5000)}`.toLowerCase();
  const tags = [];
  const add = (t) => { if (!tags.includes(t)) tags.push(t); };
  if (/人工智能|深度学习|神经网络|机器学习|transformer|大模型|llm|pytorch|强化学习|deep learning|machine learning/.test(hay)) { add('人工智能'); add('深度学习'); }
  if (/论文|文献|研究|实验|abstract|arxiv|doi|review|方法论/.test(hay)) add('科研');
  if (/医学|临床|疾病|患者|诊断|治疗|病理|药理|医学/.test(hay)) add('医学');
  if (/数学|定理|证明|概率|线性代数|微积分|统计|theorem|probability/.test(hay)) add('数学');
  if (/编程|代码|python|javascript|typescript|算法|数据结构|开发|programming|software/.test(hay)) add('编程');
  if (/英语|英文|单词|语法|english|vocabulary/.test(hay)) add('英语');
  if (/考研|考试|复习|真题|备考|冲刺/.test(hay)) add('备考');
  let domain = '';
  try { domain = new URL(sourceUrl).hostname.replace(/^www\./, ''); } catch { /* ignore */ }
  if (/github\.io$/.test(domain)) add('开源笔记');
  if (/mp\.weixin\.qq\.com$/.test(domain)) add('公众号');
  if (tags.length === 0) add('学习资料');
  return tags.slice(0, 4);
}

export function estimateReadMinutes(content = '') {
  const cjk = (content.match(/[\u3400-\u9fff]/g) || []).length;
  const latinWords = (content.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 420 + latinWords / 220));
}
