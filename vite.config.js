import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  base: './',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    modulePreload: false,
    minify: 'terser',
    rollupOptions: {
      output: {
        manualChunks: undefined,
        entryFileNames: 'js/app.js',
        chunkFileNames: 'js/[name].js',
        assetFileNames: (assetInfo) => {
          const ext = assetInfo.name.split('.').pop();
          if (/css/.test(ext)) return 'css/style.css';
          if (/(png|jpg|svg|gif|webp)/.test(ext)) return 'assets/images/[name].[ext]';
          if (/(mp3|wav|ogg)/.test(ext)) return 'assets/audio/[name].[ext]';
          return 'assets/[name].[ext]';
        }
      }
    }
  },
  server: {
    host: true,
    port: 3000
  }
});
