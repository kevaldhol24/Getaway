import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { GAME_NAME } from './src/core/brand';
import { privacyHtml } from './src/legal/privacy';

/** Fills privacy.html with the policy text (src/legal/privacy.ts), so the public page is plain HTML with no script. */
const privacyPage = (): Plugin => ({
  name: 'privacy-page',
  transformIndexHtml: {
    order: 'pre',
    handler: (html, ctx) => (ctx.path.endsWith('privacy.html') ? html.replaceAll('%GAME_NAME%', GAME_NAME).replace('<!--policy-->', privacyHtml()) : html),
  },
});

// Relative paths everywhere: the game is served from a sub-folder (GitHub Pages) and from portals.
export default defineConfig({
  base: './',
  plugins: [privacyPage()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
    // Two pages: the game, and the privacy policy (its public URL is .../privacy.html).
    rollupOptions: { input: { main: 'index.html', privacy: 'privacy.html' } },
  },
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
});
