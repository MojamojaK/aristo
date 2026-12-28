// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..', '..');

describe('public/404.html content security policy', () => {
  const html = readFileSync(join(root, 'public', '404.html'), 'utf-8');

  it('allows exactly its own inline script by hash', () => {
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    expect(scripts).toHaveLength(1);
    const hash = `sha256-${createHash('sha256').update(scripts[0][1]).digest('base64')}`;
    expect(html).toContain(`script-src '${hash}'`);
  });

  it('blocks everything else', () => {
    expect(html).toContain("default-src 'none'");
  });
});
