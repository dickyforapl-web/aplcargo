import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Aplikasi disajikan di aplcargo.asia/konsolidasi
export default defineConfig({
  base: '/konsolidasi/',
  plugins: [react()],
  build: { target: 'es2022', chunkSizeWarningLimit: 900, outDir: 'dist/konsolidasi', emptyOutDir: true },
});
