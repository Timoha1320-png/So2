import { defineConfig } from 'vite';

export default defineConfig({
  // относительные пути: работает на https://user.github.io/любое-имя-репо/
  base: './',
  build: { target: 'safari15', outDir: 'dist', chunkSizeWarningLimit: 800 },
});
