import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The app reads the pipeline's output directly, so re-running surveillance/run.py updates what it shows.
// The build inlines everything into one HTML file that opens offline by double-click.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile()],
  resolve: { alias: { '@results': fileURLToPath(new URL('../surveillance/out/results.json', import.meta.url)) } },
  server: { fs: { allow: ['..'] } },
  build: { chunkSizeWarningLimit: 1500 },
});
