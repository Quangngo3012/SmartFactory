import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Bản đồ án chạy cổng 5175 — 5173 là app thật của xưởng (SRS Phần 0, D5).
  // strictPort: cổng bận thì báo lỗi, không tự nhảy cổng khác (CORS của backend chỉ cho 5175).
  server: { port: 5175, strictPort: true },
})
