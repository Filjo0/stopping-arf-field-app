import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// The app reads the pipeline's output directly, so re-running surveillance/run.py updates what it shows.
// The build inlines everything into one HTML file that opens offline by double-click.
export default defineConfig({
  base: './',
  plugins: [react(), viteSingleFile(), {
    name: 'aggregate-surveillance',
    resolveId(id) { if (id === '@results') return '\0aggregate-results'; },
    load(id) {
      if (id !== '\0aggregate-results') return;
      const report = JSON.parse(readFileSync(new URL('../surveillance/out/results.json', import.meta.url),'utf8'));
      delete report.clinic;
      return 'export default ' + JSON.stringify(report);
    }
  }],
  server: { fs: { allow: ['..'] } },
  build: { outDir: "out", chunkSizeWarningLimit: 1500 },
});
