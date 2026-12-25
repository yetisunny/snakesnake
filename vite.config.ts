import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the build works at any address: username.github.io/any-repo-name/.
  base: './',
  build: {
    target: 'es2022',
    // Three.js alone is about 500 kB; the default 500 kB warning is just noise here.
    chunkSizeWarningLimit: 900,
  },
});
