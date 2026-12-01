import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' — 레포 이름과 무관하게 GitHub Pages / USB 로컬 실행 모두 동작 (해시 라우팅)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
});
