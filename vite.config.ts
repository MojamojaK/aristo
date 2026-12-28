import { createHash } from 'node:crypto'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages cannot send a Content-Security-Policy header, so production
// builds add one as a <meta> tag. Inline scripts are allowed only by hash,
// computed here so the policy cannot drift from the page. It is build-only:
// the dev server injects its own inline scripts.
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
          (m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`,
        )
        const policy = [
          `default-src 'self'`,
          `script-src 'self' ${hashes.join(' ')}`.trim(),
          `style-src 'self' 'unsafe-inline'`,
          `img-src 'self' data:`,
          `font-src 'self'`,
          `connect-src 'self'`,
          `object-src 'none'`,
          `base-uri 'self'`,
          `form-action 'self'`,
        ].join('; ')
        return html.replace(
          '<head>',
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        )
      },
    },
  }
}

export default defineConfig({
  plugins: [react(), contentSecurityPolicy()],
  base: '/aristo/',
})
