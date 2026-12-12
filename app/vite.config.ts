import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/clinic.html':'http://127.0.0.1:8765','/early-warning.html':'http://127.0.0.1:8765','/api': 'http://127.0.0.1:8765' } },
});
