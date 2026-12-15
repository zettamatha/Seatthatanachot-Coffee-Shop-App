// log แบบมีโครงสร้าง (บท 8): เขียนเป็น JSON บรรทัดละ 1 เหตุการณ์
// เครื่องมือค้นหา/กรองได้ง่าย เช่น หา requestId เดียวกันทั้งหมด
// กฎเหล็ก: ห้ามใส่รหัสผ่าน, โทเคน, คุกกี หรือเนื้อหาคำขอทั้งก้อนลงใน log

export function createLogger(level = 'info') {
  const silent = level === 'silent';

  function write(severity, event, fields = {}) {
    if (silent) return;
    const line = JSON.stringify({ time: new Date().toISOString(), level: severity, event, ...fields });
    if (severity === 'error') console.error(line);
    else console.log(line);
  }

  return {
    info: (event, fields) => write('info', event, fields),
    warn: (event, fields) => write('warn', event, fields),
    error: (event, fields) => write('error', event, fields),
  };
}
