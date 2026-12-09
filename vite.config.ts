import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Relative paths everywhere: the game is served from a sub-folder (GitHub Pages) and from portals.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync('package.json', 'utf8')).version) },
});
