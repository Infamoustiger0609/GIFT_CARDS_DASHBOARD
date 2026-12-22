import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const root = path.dirname(fileURLToPath(import.meta.url))

// Cinema-only build: `vite --mode cinema` / `npm run build:cinema` (see .env.cinema and
// CLAUDE.md "Cinema deployment"). Everything below is a no-op in the normal build.
export default defineConfig(({ mode }) => {
  if (mode !== 'cinema') return { plugins: [react()] }
  return {
    plugins: [
      react(),
      {
        // Cinema page metadata (title, robots, favicon; no gift card wording in the HTML) and
        // the entry point: index.html is pointed at main.cinema.jsx, so App.jsx and every
        // gift card page/data module is never part of this build's module graph.
        name: 'cinema-html',
        transformIndexHtml: {
          // 'pre': must run before Vite reads the entry <script> out of the HTML.
          order: 'pre',
          handler(html) {
            return html
              .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" type="image/jpeg" href="/pvr-inox-logo.jpeg" />\n    <meta name="robots" content="noindex, nofollow" />')
              .replace('/src/main.jsx', '/src/main.cinema.jsx')
              .replace(/<title>[^<]*<\/title>/, '<title>PVR INOX · Cinema Target</title>')
          }
        }
      }
    ],
    // Only the two cinema cubes and the logo (assembled by scripts/assemble-cinema-public.mjs).
    publicDir: 'public-cinema',
    build: { outDir: 'dist-cinema', emptyOutDir: true },
    resolve: {
      alias: [
        // Every import of the full FilterContext (relative, with or without lib/ and .jsx) resolves
        // to the small cinema filter context.
        { find: /^(?:\.{1,2}\/)+(?:lib\/)?FilterContext(?:\.jsx)?$/, replacement: path.join(root, 'src/lib/CinemaFilterContext.jsx') }
      ]
    }
  }
})
