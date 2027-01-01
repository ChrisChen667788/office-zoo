import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import { gateStage } from './stageBuild';

// v6.160 — 代理目标可用环境变量改端口(默认不变):本机 3100/3101 被别的服务占用时,
// FURBALL_API_PORT=3200 PORT=3200 WS_PORT=3201 npm run dev 即可整套挪开。
// API 端口不读 PORT —— 预览类工具常给 vite 进程注入 PORT=5173,会把代理指回 vite 自己。
// v6.169.5 — 目标改为 127.0.0.1(而非 localhost):macOS 上 localhost 会被 DNS 先解析成 ::1(IPv6),
// 而服务器默认只绑 127.0.0.1(IPv4 回环),会导致代理连接失败。
const API = `http://127.0.0.1:${process.env.FURBALL_API_PORT ?? '3100'}`;
const WS = `http://127.0.0.1:${process.env.WS_PORT ?? '3101'}`;

export default defineConfig(({ mode }) => ({
  plugins: [
    gateStage(loadEnv(mode, __dirname, 'VITE_OZ_')),
    react(),
    tailwindcss(),
  ],
  // Let animation code stay cached when route copy or illustrations change.
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(framer-motion|motion-dom|motion-utils)\//.test(id)) return 'motion';
        },
      },
    },
  },
  resolve: {
    alias: {
      ...(loadEnv(mode, __dirname, 'VITE_OZ_STAGE_REVIEW').VITE_OZ_STAGE_REVIEW==='1'
        ? {'./localStage': path.resolve(__dirname,'src/first-show/reviewedStage.ts')} : {}),
      '@furball/shared': path.resolve(__dirname, '../shared/src')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api':     API,
      // Same-origin proxy for AI-generated assets. Without this the browser
      // hits :3100 cross-origin — usually fine for <img>, but Safari ITP can
      // silently fail to render images served from a different port even
      // within the same hostname. Proxying removes the cross-origin axis.
      '/avatars': API,
      '/icons':   API,
      // v5.1.0 — talkshow persona portraits (parallel to /avatars + /icons).
      // Without this proxy, GET /talkshow-personas/<id>.png falls through
      // to the SPA index.html → the <img> tag's onError fires → the emoji
      // fallback shows up everywhere, defeating the whole v5.1.0 visual
      // upgrade. Caught the first time the user reloaded after v5.1.0
      // shipped.
      '/talkshow-personas': API,
      // v5.2.0 — archetype portraits, lazy-generated server-side.
      '/archetype-portraits': API,
      // v6.165 — 裁了么 HR 立绘与单口人设循环视频:之前漏了代理,开发环境里一直落到 SPA 兜底页。
      '/fired-hr-portraits': API,
      '/talkshow-personas-video': API,
      '/socket.io': {
        target: WS,
        ws: true
      }
    }
  }
}));
