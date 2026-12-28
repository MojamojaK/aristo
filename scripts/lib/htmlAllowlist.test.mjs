// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { findUnsafeHtml } from './htmlAllowlist.mjs';

describe('findUnsafeHtml', () => {
  it('accepts plain content with safe links and images', () => {
    const html =
      '<h2>T</h2><p>x <a href="https://example.com/a?b=1">l</a></p>' +
      '<ul><li>a</li></ul><img src="/aristo/assets/images/a.jpg" width="300">';
    expect(findUnsafeHtml(html)).toEqual([]);
  });

  it.each([
    ['<script>alert(1)</script>', 'tag <script>'],
    ['<img src="/a.jpg" onerror="x()">', 'attribute "onerror"'],
    ['<a href="javascript:alert(1)">x</a>', 'unsafe href'],
    ['<a href="JaVaScRiPt:alert(1)">x</a>', 'unsafe href'],
    ['<img src="data:text/html;base64,AAAA">', 'unsafe src'],
    ['<a href="//evil.example/x">x</a>', 'unsafe href'],
    ['<iframe src="https://example.com"></iframe>', 'tag <iframe>'],
    ['<p style="x:y">a</p>', 'attribute "style"'],
    ['<!-- hidden --><p>a</p>', 'comment'],
  ])('rejects %s', (html, expected) => {
    expect(findUnsafeHtml(html).join('|')).toContain(expected);
  });
});
