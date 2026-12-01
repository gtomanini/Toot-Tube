import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    // Phaser alone is about 1.5 MB minified; one bundle is fine for this game.
    chunkSizeWarningLimit: 2000,
  },
});
