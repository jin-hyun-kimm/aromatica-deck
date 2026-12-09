import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// base './' — 레포 이름과 무관하게 GitHub Pages / USB 로컬 실행 모두 동작 (해시 라우팅)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
    // 입구 두 개: 발표 화면(index.html)과 결과물 시연용 휴대폰 페이지(refill/index.html)
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        refill: fileURLToPath(new URL('./refill/index.html', import.meta.url)),
      },
    },
  },
});
