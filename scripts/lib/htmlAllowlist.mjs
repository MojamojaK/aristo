/**
 * Checks the build-time HTML that GreenhousePage renders with
 * dangerouslySetInnerHTML. Only plain content tags and safe attributes are
 * allowed, so a data change can never add a script, an event handler or a
 * javascript: URL.
 */

const ALLOWED_TAGS = new Set([
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'img', 'br',
  'hr', 'strong', 'em', 'b', 'i', 'code', 'pre', 'blockquote', 'span', 'div',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);
const ALLOWED_ATTRS = new Set([
  'href', 'src', 'alt', 'title', 'width', 'height', 'class',
]);
const URL_ATTRS = new Set(['href', 'src']);
// Relative paths and plain http(s) URLs only. No javascript:, data:, //host.
function isSafeUrl(value) {
  const url = value.trim().replace(/[\u0000-\u0020]/g, '');
  if (url.startsWith('//')) return false;
  if (/^https?:\/\//i.test(url)) return true;
  // No scheme: a colon may only appear after the first / ? or #.
  return !/^[^/?#]*:/.test(url);
}

/** Returns a list of problems found in the HTML (empty when it is fine). */
export function findUnsafeHtml(html) {
  const problems = [];
  if (/<!--|<!\[CDATA\[|<\?/.test(html)) problems.push('comment or CDATA/PI block');
  for (const tag of html.matchAll(/<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g)) {
    const name = tag[1].toLowerCase();
    if (!ALLOWED_TAGS.has(name)) {
      problems.push(`tag <${name}> is not allowed`);
      continue;
    }
    for (const attr of tag[2].matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      const key = attr[1].toLowerCase();
      const value = attr[2] ?? attr[3] ?? attr[4] ?? '';
      if (!ALLOWED_ATTRS.has(key)) {
        problems.push(`attribute "${key}" on <${name}> is not allowed`);
      } else if (URL_ATTRS.has(key) && !isSafeUrl(value)) {
        problems.push(`unsafe ${key} URL on <${name}>`);
      }
    }
  }
  // A "<" that did not start an allowed tag (for example "<script" split oddly).
  const stripped = html.replace(/<\/?[a-zA-Z][a-zA-Z0-9-]*(?:[^>"']|"[^"]*"|'[^']*')*>/g, '');
  if (/<[a-zA-Z!/?]/.test(stripped)) problems.push('malformed tag');
  return problems;
}
