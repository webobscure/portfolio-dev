import { defineConfig } from 'vite';

// `base` is relative so the same build works on GitHub Pages (project sub-path),
// Netlify, Vercel and a plain static host without reconfiguration.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 2048,
    target: 'es2020',
    sourcemap: false
  },
  server: {
    port: Number(process.env.PORT) || 5173,
    host: true
  }
});
