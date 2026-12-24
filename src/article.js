import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import mark from 'markdown-it-mark';
import hljs from 'highlight.js/lib/common';
import DOMPurify from 'dompurify';
import Turndown from 'turndown';
import { gfm } from 'turndown-plugin-gfm';
import { blobAsData, localImage, loadImage, storeImages } from './images.js';

const md = new MarkdownIt({
  html: true,
  linkify: true,
  highlight(source, language) {
    return language && hljs.getLanguage(language)
      ? hljs.highlight(source, { language, ignoreIllegals: true }).value
      : '';
  }
}).use(footnote).use(mark);

const turndown = new Turndown({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' })
  .use(gfm);
turndown.keep(node => ['SPAN', 'MARK'].includes(node.nodeName) && Boolean(node.getAttribute('style')));

const authorStyle = [
  'color', 'background-color', 'font-weight', 'font-style', 'text-decoration',
  'text-align', 'vertical-align'
];

function sanitize(html) {
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|img):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    ALLOWED_TAGS: [
      'p', 'section', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'small',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'br', 'hr', 'blockquote', 'pre', 'code',
      'ol', 'ul', 'li', 'a', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody',
      'tfoot', 'tr', 'td', 'th', 'sup', 'sub', 'del', 'mark', 'input'
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'class', 'id', 'style', 'start',
      'colspan', 'rowspan', 'type', 'checked', 'disabled'
    ],
    ALLOW_DATA_ATTR: false
  });
  for (const node of fragment.querySelectorAll('[style]')) {
    const saved = authorStyle.map(name => [name, node.style.getPropertyValue(name)]);
    node.removeAttribute('style');
    for (const [name, value] of saved) if (value) node.style.setProperty(name, value);
  }
  for (const node of fragment.querySelectorAll('input')) {
    node.replaceWith(document.createTextNode(node.checked ? '☑ ' : '☐ '));
  }
  return fragment;
}

export async function richTextToMarkdown(html) {
  const container = document.createElement('div');
  container.append(sanitize(html));
  const images = [...container.querySelectorAll('img')];
  const embedded = images.filter(img => /^data:image\//i.test(img.getAttribute('src')));
  if (embedded.length) {
    const blobs = await Promise.all(embedded.map(async img => (await fetch(img.getAttribute('src'))).blob()));
    const references = await storeImages(blobs);
    embedded.forEach((img, index) => img.setAttribute('src', references[index]));
  }
  const missing = images.filter(img => !img.getAttribute('src') || /^(file|blob):/i.test(img.getAttribute('src')));
  for (const img of missing) {
    img.setAttribute('src', 'unavailable-image');
  }
  return turndown.turndown(container);
}

export function imageMarkdown(url, label = '图片') {
  const text = label.replace(/[\[\]\r\n]/g, ' ').trim() || '图片';
  return '![' + text + '](<' + url.trim().replaceAll('<', '%3C').replaceAll('>', '%3E') + '>)';
}

export function matchLocalImages(text, files) {
  const extensions = /\.(?:png|jpe?g|gif|webp|avif|bmp|svg|ico)$/i;
  const destination = /(!\[[^\]\n]*\]\(\s*)(<[^>\n]+>|[^\s)]+)(?=[\s)])/g;
  const fenced = md.parse(text, {}).filter(token => /^(fence|code_block)$/.test(token.type));
  const matched = [];
  let offset = 0;
  for (const [index, line] of text.split('\n').entries()) {
    if (!fenced.some(token => index >= token.map[0] && index < token.map[1])) {
      for (const match of line.matchAll(destination)) {
        const [, prefix, raw] = match;
        const path = raw.replace(/^<|>$/g, '').split(/[?#]/)[0];
        if (/^(?:[a-z]+:|\/\/)/i.test(path) || !extensions.test(path)) continue;
        const basename = path.replaceAll('\\', '/').split('/').at(-1);
        let name = basename;
        try { name = decodeURIComponent(basename); } catch { /* Keep a literal percent sign. */ }
        const matches = files.flatMap((file, i) => file.name.toLowerCase() === name.toLowerCase() ? [i] : []);
        if (matches.length !== 1) continue;
        const start = offset + match.index + prefix.length;
        matched.push({ from: start, to: start + raw.length, index: matches[0] });
      }
    }
    offset += line.length + 1;
  }
  return matched;
}

const baseStyles = {
  container: 'max-width: 660px; margin: 0 auto; padding: 24px; font-family: system-ui, sans-serif; color: #24241f; font-size: 16px; line-height: 1.8; word-wrap: break-word;',
  img: 'display: block; width: auto; max-width: 100%; height: auto; margin: 16px auto;',
  pre: 'overflow-x: auto; white-space: pre-wrap; overflow-wrap: anywhere;',
  'pre code': 'display: block; font-family: SFMono-Regular, Menlo, monospace; font-size: 13px; padding: 0; border: 0; background: transparent; color: inherit; white-space: inherit; font-weight: normal;',
  mark: 'color: inherit; background-color: #f1eee8;',
  figure: 'margin: 16px 0;',
  figcaption: 'text-align: center; font-size: 0.85em; opacity: .75;',
  table: 'width: 100%; border-collapse: collapse; table-layout: fixed;',
  '.image-grid': 'box-sizing: border-box; table-layout: fixed; width: 100%; margin: 16px 0; border: 0; border-collapse: separate; border-spacing: 6px; background: transparent;',
  '.image-grid tr': 'border: 0;',
  '.image-grid td': 'padding: 0; border: 0; background: transparent; vertical-align: top; text-align: center;',
  '.image-grid img': 'margin: 0 !important; width: 100%;',
  '.footnotes': 'margin-top: 24px; font-size: .88em;'
};

function addStyles(element, rules) {
  if (!rules) return;
  const declaration = document.createElement('span').style;
  declaration.cssText = rules;
  for (const key of declaration) {
    element.style.setProperty(key, declaration.getPropertyValue(key), declaration.getPropertyPriority(key));
  }
}

function makeGrid(article) {
  const photos = [];
  function flush() {
    if (photos.length < 2) {
      photos.length = 0;
      return;
    }
    const columns = photos.length === 2 || photos.length === 4 ? 2 : 3;
    const table = document.createElement('table');
    table.className = 'image-grid';
    table.setAttribute('role', 'presentation');
    photos[0].block.before(table);
    for (let i = 0; i < photos.length; i += columns) {
      const row = table.insertRow();
      for (let col = 0; col < columns; col++) {
        const cell = row.insertCell();
        cell.style.width = (100 / columns) + '%';
        const photo = photos[i + col];
        if (photo) cell.append(photo.image);
      }
    }
    for (const block of new Set(photos.map(photo => photo.block))) block.remove();
    photos.length = 0;
  }

  for (const block of [...article.children]) {
    const nodes = [...block.childNodes].filter(node =>
      node.nodeType !== Node.TEXT_NODE || node.textContent.trim());
    if (block.matches('p') && nodes.length && nodes.every(node => node.nodeName === 'IMG' || node.nodeName === 'BR')) {
      for (const image of block.querySelectorAll('img')) photos.push({ block, image });
    } else {
      flush();
    }
  }
  flush();
}

const codeColors = [
  ['.hljs-comment,.hljs-quote', '#666e69', '#a0a9a4'],
  ['.hljs-keyword,.hljs-selector-tag,.hljs-literal', '#873778', '#efa4dc'],
  ['.hljs-string,.hljs-regexp,.hljs-attr', '#246349', '#a8d8a2'],
  ['.hljs-number,.hljs-built_in,.hljs-symbol', '#9b481f', '#ffc094'],
  ['.hljs-title,.hljs-function,.hljs-type', '#235e92', '#a6d3ff']
];

function styleCode(article) {
  for (const pre of article.querySelectorAll('pre')) {
    const rgb = pre.style.backgroundColor.match(/\d+/g)?.map(Number);
    const dark = rgb && rgb[0] * .299 + rgb[1] * .587 + rgb[2] * .114 < 110;
    if (dark && !pre.style.color) pre.style.color = '#edf0ec';
    for (const [selectors, light, night] of codeColors) {
      for (const node of pre.querySelectorAll(selectors)) node.style.color = dark ? night : light;
    }
  }
}

export async function renderArticle(markdown, theme) {
  const article = document.createElement('section');
  article.append(sanitize(md.render(markdown)));
  for (const link of article.querySelectorAll('a[href]')) {
    if (link.getAttribute('href').startsWith('#')) continue;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  makeGrid(article);
  const needsImages = await Promise.all([...article.querySelectorAll('img')].map(async img => {
    const src = img.getAttribute('src') || '';
    const local = src.match(localImage);
    if (local) {
      const data = await loadImage(local[1]);
      if (data) {
        img.src = data;
        return false;
      }
    } else if (/^(https?:\/\/|\/\/|data:image\/)/i.test(src)) {
      return false;
    }
    const label = document.createElement('span');
    label.textContent = img.alt ? '图片待导入 · ' + img.alt : '图片待导入';
    label.setAttribute('style', 'display: block; padding: 10px; background: #f2f1ed; color: #57564d;');
    img.replaceWith(label);
    return true;
  }));

  addStyles(article, baseStyles.container);
  addStyles(article, theme.styles.container);
  const selectors = [...new Set([...Object.keys(baseStyles), ...Object.keys(theme.styles)])]
    .sort((a, b) => Number(/[. ]/.test(a)) - Number(/[. ]/.test(b)));
  const authored = [...article.querySelectorAll('[style]')].map(node => [node, node.style.cssText]);
  for (const selector of selectors) {
    if (selector === 'container') continue;
    for (const node of article.querySelectorAll(selector)) {
      addStyles(node, baseStyles[selector]);
      addStyles(node, theme.styles[selector]);
    }
  }
  for (const [node, declaration] of authored) addStyles(node, declaration);
  styleCode(article);
  return { article, missing: needsImages.filter(Boolean).length };
}

export function darkPreviewHtml(article) {
  const preview = article.cloneNode(true);
  for (const node of [preview, ...preview.querySelectorAll('[style]')]) {
    const { style } = node;
    for (const property of [...style]) {
      if (property !== 'color' && !property.endsWith('-color')) continue;
      const color = style.getPropertyValue(property);
      const lightness = property === 'background-color'
        ? 'clamp(0.16, calc(l * 0.28), 0.30)'
        : property.startsWith('border-')
          ? 'clamp(0.30, calc(0.72 - l * 0.42), 0.63)'
          : 'max(l, calc(0.98 - l * 0.46), 0.70)';
      const mapped = `oklch(from ${color} ${lightness} min(c, 0.14) h)`;
      if (CSS.supports('color', mapped)) {
        style.setProperty(property, mapped, style.getPropertyPriority(property));
      }
    }
  }
  return preview.outerHTML;
}

export function isGif(image) {
  const src = image.getAttribute('src') || '';
  return /^data:image\/gif[;,]/i.test(src) || /\.gif(?:[?#]|$)/i.test(src);
}

export async function copyArticle(rendered, includeGif) {
  const { article } = rendered;
  const copy = article.cloneNode(true);
  for (const name of ['max-width', 'margin', 'padding']) copy.style.removeProperty(name);
  // 微信公众号的 darkmode-no-gradient 也会检查整个文章容器的背景。
  const gradient = /\b(?:linear|radial|conic)-gradient\(/i;
  for (const node of [copy, ...copy.querySelectorAll('[style]')]) {
    const { style } = node;
    if (gradient.test(style.backgroundImage)) {
      style.removeProperty('background-image');
      if (style.backgroundClip.includes('text')) {
        style.removeProperty('background-clip');
        style.removeProperty('-webkit-text-fill-color');
      }
    }
    if (gradient.test(style.borderImageSource)) style.removeProperty('border-image');
  }
  const inherited = ['font-family', 'font-size', 'line-height', 'color'];
  for (const node of copy.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,td,th,blockquote,figcaption')) {
    for (const name of inherited) {
      if (!node.style.getPropertyValue(name)) {
        const from = node.closest('blockquote,li,td,th');
        const value = (node !== from && from?.style.getPropertyValue(name)) || copy.style.getPropertyValue(name);
        if (value) node.style.setProperty(name, value);
      }
    }
  }
  let remote = 0;
  let gifs = 0;
  const documentHtml = Promise.all([...copy.querySelectorAll('img')].map(async img => {
    if (!includeGif && isGif(img)) {
      const message = document.createElement('span');
      message.textContent = 'GIF 动图 · 请在公众号后台上传';
      message.style.cssText = 'display: block; padding: 8px; color: #6c6252; background-color: #f5f1e8;';
      img.replaceWith(message);
      gifs++;
      return;
    }
    if (img.src.startsWith('data:')) return;
    try {
      const response = await fetch(img.src, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error('图片读取失败');
      const blob = await response.blob();
      if (!blob.type.startsWith('image/')) throw new Error('响应不是图片');
      img.src = await blobAsData(blob);
    } catch {
      remote++;
    }
  })).then(() => copy.outerHTML);

  await writeClipboard(documentHtml, article.textContent);
  return { remote, gifs };
}

export async function copyForX({ article }) {
  const copy = article.cloneNode(true);
  function replace(node, tag, content) {
    const replacement = document.createElement(tag);
    replacement.append(...content);
    node.replaceWith(replacement);
  }
  for (const node of copy.querySelectorAll('h1,h4,h5,h6')) {
    replace(node, node.matches('h1') ? 'h2' : 'h3', [...node.childNodes]);
  }
  for (const image of copy.querySelectorAll('img')) {
    replace(image, 'span', ['[' + (image.alt || '图片') + ']']);
  }
  for (const node of copy.querySelectorAll('pre,table')) {
    const lines = node.matches('pre')
      ? node.textContent.trimEnd().split('\n')
      : [...node.rows].map(row => [...row.cells].map(cell => cell.textContent.trim()).filter(Boolean).join(' | '));
    replace(node, 'blockquote', lines.flatMap((line, index) =>
      index ? [document.createElement('br'), line] : [line]));
  }
  for (const rule of copy.querySelectorAll('hr')) replace(rule, 'p', ['———']);
  const html = DOMPurify.sanitize(copy.innerHTML, {
    ALLOWED_TAGS: ['p', 'h2', 'h3', 'strong', 'em', 'del', 'a', 'ul', 'ol', 'li', 'blockquote', 'br', 'b', 'i', 's'],
    ALLOWED_ATTR: ['href'],
    ALLOW_DATA_ATTR: false
  });
  await writeClipboard(Promise.resolve(html), copy.textContent);
}

async function writeClipboard(documentHtml, plainText) {
  if (navigator.clipboard?.write && window.ClipboardItem) {
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': documentHtml.then(html => new Blob([html], { type: 'text/html' })),
      'text/plain': new Blob([plainText], { type: 'text/plain' })
    })]);
  } else {
    const html = await documentHtml;
    const onCopy = event => {
      event.preventDefault();
      event.clipboardData.setData('text/html', html);
      event.clipboardData.setData('text/plain', plainText);
    };
    document.addEventListener('copy', onCopy, { once: true });
    try {
      if (!document.execCommand('copy')) throw new Error('当前浏览器无法写入剪贴板');
    } finally {
      document.removeEventListener('copy', onCopy);
    }
  }
}
