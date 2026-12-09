/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

/** In dev, fill the placeholders that scripts/prerender.mjs fills at build time. */
const devHtml = (): Plugin => ({
  name: 'irarm-dev-html',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace('%%PATH%%', '').replace('%%RENDER%%', 'render').replace('<!--app-guard-->', '<script>document.documentElement.classList.add("js");if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.classList.add("gl")</script>'),
});
const php = { target: `http://127.0.0.1:${process.env.DEV_PHP_PORT || 4551}`, changeOrigin: false };

export default defineConfig(({ isSsrBuild }) => ({
  base: '/',
  publicDir: isSsrBuild ? false : 'public', // the server build is only for the prerender
  define: { __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) },
  plugins: [react(), tailwindcss(), devHtml()],
  build: {
    outDir: isSsrBuild ? '.ssr' : 'dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    assetsInlineLimit: 1024,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 800,
    rollupOptions: { input: isSsrBuild ? resolve(import.meta.dirname, 'src/entry-server.tsx') : { main: resolve(import.meta.dirname, 'index.html'), admin: resolve(import.meta.dirname, 'admin/index.html') } },
  },
  ssr: { noExternal: true },
  server: { port: Number(process.env.VITE_PORT || 4552), host: '127.0.0.1', proxy: { '/api': php, '/uploads': php } },
  preview: { port: 4553, host: '127.0.0.1' },
  test: { include: ['tests/unit/**/*.test.ts'] },
}));
