import { defineConfig } from 'vite';

const proxy = {
  '/api': { target: 'http://127.0.0.1:8000', changeOrigin: false },
};

export default defineConfig({
  server: { port: 8005, strictPort: true, proxy },
  preview: { port: 8005, strictPort: true, proxy },
});
