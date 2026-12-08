import { fileURLToPath } from 'node:url';

export default {
  root: fileURLToPath(new URL('../frontend/', import.meta.url)),
  publicDir: process.env.PORTFOLIO_RELEASE_ASSETS,
  define: { 'import.meta.env.PORTFOLIO_STATIC': 'true' },
};
