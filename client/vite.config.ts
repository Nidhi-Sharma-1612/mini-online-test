import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Use the shared package's source directly: no build step needed in dev.
    alias: { '@mot/shared': path.resolve(import.meta.dirname, '../shared/src/index.ts') },
  },
  server: {
    port: 5173,
    // Same-origin in dev too, so the httpOnly session cookie just works.
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:4000' },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
