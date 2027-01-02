import { defineConfig } from 'vite';

export default defineConfig({
  // 로컬 개발: 브라우저는 Vite(5173)로 요청하고 Vite가 Spring Boot(8081)로 전달한다.
  // 같은 출처 쿠키를 사용하므로 개발 중에도 CSRF를 끄거나 광범위한 CORS를 열지 않는다.
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': { target: 'http://127.0.0.1:8081', changeOrigin: true },
      '/oauth2/authorization': { target: 'http://127.0.0.1:8081', changeOrigin: true },
      '/login/oauth2/code': { target: 'http://127.0.0.1:8081', changeOrigin: true },
    },
  },
});
