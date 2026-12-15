import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// จุดเริ่มต้นของแอป: บอก React ให้วาดคอมโพเนนต์ App ลงใน <div id="root"> ของ index.html
// StrictMode ช่วยจับโค้ดที่มีปัญหาตอนพัฒนา (เช่นรัน Effect สองครั้งเพื่อเช็กว่าเราเก็บกวาดถูก)
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
