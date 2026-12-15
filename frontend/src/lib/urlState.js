// URL เป็น "สถานะการนำทาง" ที่แชร์และกู้คืนได้ (บท 5)
// ตัวอย่าง: /?q=ลาเต้&drink=2  = ค้นคำว่า "ลาเต้" และกำลังเปิดเครื่องดื่ม id 2
// ส่งลิงก์นี้ให้เพื่อน หรือกดรีเฟรช ก็กลับมาเห็นหน้าจอเดิม

export function readNavFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return {
    q: params.get('q') ?? '',
    drink: params.get('drink'), // เป็นข้อความหรือ null
  };
}

export function writeNavToUrl(nav) {
  const params = new URLSearchParams();
  if (nav.q) params.set('q', nav.q);
  if (nav.drink) params.set('drink', nav.drink);

  const search = params.toString();
  // pushState เปลี่ยน URL โดยไม่โหลดหน้าใหม่ และทำให้ปุ่ม Back ของเบราว์เซอร์ใช้ได้
  window.history.pushState(null, '', search ? `?${search}` : window.location.pathname);
}
