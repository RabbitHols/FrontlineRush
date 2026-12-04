import { defineConfig } from 'vite';
// `vite build --mode release` esclude l'anteprima dei modelli (models.html).
export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: { input: mode === 'release' ? { game: 'index.html' } : { game: 'index.html', models: 'models.html' } },
  },
}));
