import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// ตอนพัฒนา: หน้าเว็บอยู่ที่ :5173 ส่วน API อยู่ที่ :3000
// proxy ส่งต่อคำขอ /api/... ไปที่ Express ให้ เบราว์เซอร์จึงเห็นเป็น origin เดียวกัน
// คุกกีเซสชันจึงทำงานได้ และไม่ต้องตั้ง CORS
const apiProxy = { '/api': 'http://localhost:3000' };

export default defineConfig({
  plugins: [react()],
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
});
