const RICH_TEXT_PREFIX = '<!--LSPD_REPORT_RICH_V1-->';
const ALLOWED_TAGS = new Set([
  'A', 'B', 'BLOCKQUOTE', 'BR', 'CODE', 'DIV', 'EM', 'FONT', 'H1', 'H2', 'H3',
  'H4', 'I', 'LI', 'OL', 'P', 'PRE', 'S', 'SPAN', 'STRIKE', 'STRONG', 'U', 'UL',
]);
const BLOCK_TAGS = new Set(['BLOCKQUOTE', 'DIV', 'H1', 'H2', 'H3', 'H4', 'LI', 'P', 'PRE']);
const FONT_SIZES = ['', '10px', '12px', '14px', '18px', '24px', '32px', '48px'];

const isSafeColor = (value: string): boolean =>
  /^(#[\da-f]{3,8}|rgba?\([\d.%\s,]+\)|[a-z]{3,20})$/i.test(value.trim());

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const sanitizeReportHtml = (html: string): string => {
  if (typeof DOMParser === 'undefined') return escapeHtml(html);

  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const cleanChildren = (parent: ParentNode): string => Array.from(parent.childNodes).map((node) => {
    if (node.nodeType === Node.TEXT_NODE) return escapeHtml(node.textContent || '');
    if (!(node instanceof Element)) return '';
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'MATH', 'TEMPLATE'].includes(node.tagName)) return '';
    if (!(node instanceof HTMLElement)) return '';

    const children = cleanChildren(node);
    if (!ALLOWED_TAGS.has(node.tagName)) return children;

    const tagName = node.tagName === 'FONT' ? 'SPAN' : node.tagName.toLowerCase();
    if (node.tagName === 'BR') return '<br>';
    const styles: string[] = [];
    const color = node.getAttribute('color') || node.style.color;
    if (color && isSafeColor(color)) styles.push(`color:${color.trim()}`);

    let fontSize = node.style.fontSize;
    if (!fontSize && node.tagName === 'FONT') {
      fontSize = FONT_SIZES[Number(node.getAttribute('size'))] || '';
    }
    if (/^(10|12|14|18|24|32|48)px$/.test(fontSize)) styles.push(`font-size:${fontSize}`);

    const textAlign = node.style.textAlign || node.getAttribute('align') || '';
    if (['left', 'center', 'right', 'justify'].includes(textAlign)) {
      styles.push(`text-align:${textAlign}`);
    }

    let attributes = styles.length > 0 ? ` style="${escapeHtml(styles.join(';'))}"` : '';
    if (node.tagName === 'A') {
      const href = node.getAttribute('href') || '';
      if (/^(https?:|mailto:)/i.test(href)) {
        attributes += ` href="${escapeHtml(href)}" rel="noopener noreferrer"`;
      }
    }
    return `<${tagName}${attributes}>${children}</${tagName}>`;
  }).join('');

  return cleanChildren(parsed.body);
};

const htmlToText = (html: string): string => {
  if (typeof DOMParser === 'undefined') return html.replace(/<[^>]*>/g, '');

  const parsed = new DOMParser().parseFromString(sanitizeReportHtml(html), 'text/html');
  const readNode = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || '';
    if (!(node instanceof Element)) return '';
    if (node.tagName === 'BR') return '\n';
    const content = Array.from(node.childNodes).map(readNode).join('');
    return BLOCK_TAGS.has(node.tagName) ? `${content}\n` : content;
  };
  return Array.from(parsed.body.childNodes)
    .map(readNode)
    .join('')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const reportDescriptionToText = (description: string): string => {
  if (!description.startsWith(RICH_TEXT_PREFIX)) return description;
  return htmlToText(description.slice(RICH_TEXT_PREFIX.length));
};

export const reportDescriptionToHtml = (description: string): string => {
  if (!description.startsWith(RICH_TEXT_PREFIX)) {
    return escapeHtml(description).replace(/\r?\n/g, '<br>');
  }
  return sanitizeReportHtml(description.slice(RICH_TEXT_PREFIX.length));
};

export const reportHtmlToText = (html: string): string => htmlToText(html);

export const encodeReportHtml = (html: string): string =>
  `${RICH_TEXT_PREFIX}${sanitizeReportHtml(html)}`;

export const reportDescriptionToEditorHtml = (description: string): string =>
  reportDescriptionToHtml(description);
