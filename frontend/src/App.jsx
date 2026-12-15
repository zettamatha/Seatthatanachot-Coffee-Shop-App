import { useEffect, useState } from 'react';
import { getCurrentUser, listDrinks, logout } from './api/coffeeApi.js';
import { readNavFromUrl, writeNavToUrl } from './lib/urlState.js';
import SearchForm from './components/SearchForm.jsx';
import DrinkList from './components/DrinkList.jsx';
import DrinkDetail from './components/DrinkDetail.jsx';
import MyOrders from './components/MyOrders.jsx';
import QueueBoard from './components/QueueBoard.jsx';

export default function App() {
  // สถานะการนำทาง (คำค้น + เครื่องดื่มที่เลือก) อ่านมาจาก URL
  const [nav, setNav] = useState(readNavFromUrl);

  // สถานะของรายการเครื่องดื่ม: 'loading' | 'error' | 'success'
  // (สถานะ "ว่าง" คือ success แต่ items ไม่มีข้อมูล)
  const [drinks, setDrinks] = useState({ status: 'loading', items: [], message: '' });

  // เพิ่มค่านี้เมื่อผู้ใช้กด "ลองอีกครั้ง" เพื่อให้ Effect ด้านล่างโหลดใหม่
  const [retryCount, setRetryCount] = useState(0);

  // ผู้ใช้ที่ล็อกอินอยู่: undefined = ยังไม่รู้ (กำลังถามเซิร์ฟเวอร์), null = ยังไม่ล็อกอิน
  const [user, setUser] = useState(undefined);

  // เพิ่มค่านี้เมื่อสั่งสำเร็จ เพื่อบอก "คำสั่งซื้อของฉัน" ให้โหลดใหม่ทันที
  const [ordersVersion, setOrdersVersion] = useState(0);

  // Effect 1: ฟังปุ่ม Back/Forward ของเบราว์เซอร์ แล้วอ่าน URL ใหม่
  useEffect(() => {
    function handlePopState() {
      setNav(readNavFromUrl());
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Effect 2: ถามเซิร์ฟเวอร์ครั้งเดียวตอนเปิดหน้า ว่าล็อกอินอยู่ไหม
  useEffect(() => {
    let ignore = false; // กันการ setState หลังคอมโพเนนต์หายไป
    getCurrentUser()
      .then((me) => { if (!ignore) setUser(me); })
      .catch(() => { if (!ignore) setUser(null); });
    return () => { ignore = true; };
  }, []);

  // Effect 3: โหลดเมนูทุกครั้งที่คำค้นเปลี่ยน (ประสานกับระบบภายนอก = เซิร์ฟเวอร์)
  useEffect(() => {
    const controller = new AbortController();
    setDrinks({ status: 'loading', items: [], message: '' });

    listDrinks(nav.q, controller.signal)
      .then((items) => setDrinks({ status: 'success', items, message: '' }))
      .catch((error) => {
        // ถูกยกเลิกเพราะผู้ใช้ค้นคำใหม่แล้ว — ไม่ต้องแสดงอะไร
        if (controller.signal.aborted) return;
        setDrinks({ status: 'error', items: [], message: error.message });
      });

    // cleanup: ถ้าคำค้นเปลี่ยนก่อนคำตอบเก่ามาถึง ให้ยกเลิกคำขอเก่า
    // ป้องกันคำตอบที่ช้ากว่ามาทับคำตอบใหม่ (race condition)
    return () => controller.abort();
  }, [nav.q, retryCount]);

  function navigate(changes) {
    const next = { ...nav, ...changes };
    writeNavToUrl(next);
    setNav(next);
  }

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setUser(null); // ล้างฝั่งหน้าเว็บเสมอ แม้เรียก API ไม่สำเร็จ
    }
  }

  // ข้อมูลที่ "คำนวณได้" จากสถานะเดิม ไม่ต้องเก็บเป็น state ใหม่
  const selectedDrink = drinks.items.find((drink) => String(drink.id) === nav.drink) ?? null;

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <div>
            <h1>Campus Coffee Queue</h1>
            <p>สั่งเครื่องดื่มล่วงหน้า แล้วมารับตามคิว ไม่ต้องยืนรอหน้าร้าน</p>
          </div>
          {user && (
            <div className="user-box">
              <span>
                {user.displayName}
                {user.role === 'staff' && ' (พนักงาน)'}
              </span>
              <button type="button" onClick={handleLogout}>ออกจากระบบ</button>
            </div>
          )}
        </div>
      </header>

      <main className="layout">
        <section className="panel" aria-labelledby="menu-heading">
          <h2 id="menu-heading">เมนูเครื่องดื่ม</h2>
          {/* key={nav.q}: เมื่อคำค้นใน URL เปลี่ยน (เช่นกด Back) ให้ช่องค้นหาเริ่มใหม่ด้วยค่าจาก URL */}
          <SearchForm
            key={nav.q}
            initialQuery={nav.q}
            onSearch={(q) => navigate({ q, drink: null })}
          />
          <DrinkList
            state={drinks}
            selectedId={nav.drink}
            onSelect={(id) => navigate({ drink: String(id) })}
            onRetry={() => setRetryCount((count) => count + 1)}
          />
        </section>

        <section className="panel" aria-labelledby="detail-heading">
          <DrinkDetail
            drink={selectedDrink}
            isLoading={drinks.status === 'loading'}
            requestedId={nav.drink}
            user={user}
            onLoggedIn={setUser}
            onOrderCreated={() => setOrdersVersion((v) => v + 1)}
          />
        </section>

        {user?.role === 'staff' && <QueueBoard />}
        {user && <MyOrders refreshKey={ordersVersion} />}
      </main>
    </>
  );
}
