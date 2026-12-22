import path from 'node:path';
import { createRequire } from 'node:module';
import katex from 'katex';

const require = createRequire(import.meta.url);
export const KATEX_DIST = path.dirname(require.resolve('katex'));

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

const MATH_TOKEN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\\begin\{([A-Za-z*]+)\}([\s\S]+?)\\end\{\4\}|(?<!\\)\$(?!\$)([^\n$]+?)(?<!\\)\$/g;

function likelyInlineMath(source) {
  if (!source || /^\s|\s$/.test(source)) return false;
  if (source.length > 800) return false;
  if (/^\d[\d.,]*$/.test(source)) return false;
  if (/^[A-Za-z][A-Za-z0-9]?$/.test(source)) return true;
  return /[\\_^{}=<>+\-*/]|\b(?:frac|sqrt|sum|int|prod|lim|alpha|beta|gamma|theta|lambda|mu|sigma|omega|mathbb|mathbf|mathcal|text)\b/.test(source);
}

function renderOne(source, displayMode) {
  const latex = String(source).trim();
  if (!latex) return null;
  try {
    return katex.renderToString(latex, {
      displayMode, throwOnError: true, strict: 'ignore', trust: false, output: 'html', errorColor: '#e5484d',
    });
  } catch {
    return null;
  }
}

function renderProse(text) {
  let html = escapeHtml(text);
  html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/(^|[\s（(])\*([^*\n]+)\*(?=$|[\s，。；：、）)!?])/g, '$1<em>$2</em>');
  html = html.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  return html.replace(/\n/g, '<br>');
}

/** Render mixed prose + TeX to escaped HTML. Only KaTeX output is ever raw. */
export function renderRichText(text) {
  const input = String(text ?? '');
  MATH_TOKEN.lastIndex = 0;
  let html = '';
  let cursor = 0;
  let mathCount = 0;
  let match;
  while ((match = MATH_TOKEN.exec(input))) {
    html += renderProse(input.slice(cursor, match.index));
    const full = match[0];
    let source;
    let displayMode = false;
    if (match[1] !== undefined) { source = match[1]; displayMode = true; }
    else if (match[2] !== undefined) { source = match[2]; displayMode = true; }
    else if (match[3] !== undefined) source = match[3];
    else if (match[4] !== undefined) { source = full; displayMode = true; }
    else source = match[6];
    if (!displayMode && !likelyInlineMath(source)) {
      html += renderProse(full);
    } else {
      const rendered = renderOne(source, displayMode);
      if (rendered) {
        html += displayMode ? `<span class="kp-math-block">${rendered}</span>` : `<span class="kp-math-inline">${rendered}</span>`;
        mathCount++;
      } else html += renderProse(full);
    }
    cursor = match.index + full.length;
  }
  html += renderProse(input.slice(cursor));
  return { html, mathCount };
}

function wholeDisplayTex(text) {
  const value = String(text ?? '').trim();
  let match = value.match(/^\$\$([\s\S]+)\$\$$/);
  if (match) return match[1].trim();
  match = value.match(/^\\\[([\s\S]+)\\\]$/);
  if (match) return match[1].trim();
  match = value.match(/^\\begin\{([A-Za-z*]+)\}[\s\S]+\\end\{\1\}$/);
  if (match) return value;
  return null;
}

/**
 * Upgrade plain text blocks with server-rendered KaTeX. The readable source is
 * kept in `text` for selection, search, notes and AI prompts; `html` is only
 * rendered for text that actually contains a successfully parsed formula.
 */
export function normalizeBlocksMath(input = []) {
  let mathCount = 0;
  const output = [];
  for (const original of input) {
    if (!original || typeof original !== 'object') continue;
    const block = { ...original };
    if (block.type === 'image' || block.type === 'math' || block.type === 'code') { output.push(block); continue; }
    const displayTex = wholeDisplayTex(block.text);
    if (displayTex) {
      const html = renderOne(displayTex, true);
      if (html) {
        output.push({ type: 'math', text: displayTex, html, display: true });
        mathCount++;
        continue;
      }
    }
    const rendered = renderRichText(block.text || '');
    if (rendered.mathCount) { block.html = rendered.html; block.mathCount = rendered.mathCount; mathCount += rendered.mathCount; }
    else if (rendered.html !== escapeHtml(block.text || '').replace(/\n/g, '<br>')) block.html = rendered.html;
    output.push(block);
  }
  const total = output.reduce((n, b) => n + (b.type === 'math' ? 1 : Number(b.mathCount) || 0), 0);
  return { blocks: output, mathCount: total || mathCount };
}

export function blockPlainText(block) {
  if (!block) return '';
  if (block.type === 'image') return block.alt ? `[图片：${block.alt}]` : '';
  if (block.type === 'math') return block.display ? `$$${block.text}$$` : block.text;
  return String(block.text || '');
}
