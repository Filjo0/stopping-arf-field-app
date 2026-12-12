import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
const {seasonality} = JSON.parse(readFileSync(new URL('../surveillance/out/results.json', import.meta.url), 'utf8')).context;
export default defineConfig(({mode})=>({
  publicDir: mode === "pages" ? false : "public",
  base: './',
  define: { __SEASON__: JSON.stringify(seasonality) },
  plugins: [react()],
  server: { port: 5173, proxy: { '/clinic.html':'http://127.0.0.1:8765','/early-warning.html':'http://127.0.0.1:8765','/api': 'http://127.0.0.1:8765' } },
}));
