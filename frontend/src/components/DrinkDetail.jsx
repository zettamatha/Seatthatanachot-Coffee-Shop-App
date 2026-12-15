import { formatBaht } from '../lib/format.js';
import AuthPanel from './AuthPanel.jsx';
import OrderForm from './OrderForm.jsx';

export default function DrinkDetail({ drink, isLoading, requestedId, user, onLoggedIn, onOrderCreated }) {
  if (!drink) {
    let text = 'เลือกเครื่องดื่มจากเมนูเพื่อดูรายละเอียดและสั่ง';
    if (requestedId && isLoading) text = 'กำลังโหลดรายละเอียด…';
    else if (requestedId) text = 'ไม่พบเครื่องดื่มนี้ในผลการค้นหา';

    return (
      <>
        <h2 id="detail-heading">รายละเอียด</h2>
        <p className="notice">{text}</p>
      </>
    );
  }

  let orderArea;
  if (user === undefined) {
    orderArea = <p role="status" className="notice">กำลังตรวจสอบการเข้าสู่ระบบ…</p>;
  } else if (user === null) {
    orderArea = <AuthPanel onLoggedIn={onLoggedIn} />;
  } else {
    // key={drink.id}: เปลี่ยนเครื่องดื่มเมื่อไร React จะสร้างฟอร์มใหม่ ค่าที่กรอกค้างไว้จะถูกล้าง
    orderArea = <OrderForm key={drink.id} drink={drink} user={user} onOrderCreated={onOrderCreated} />;
  }

  return (
    <>
      <h2 id="detail-heading">{drink.name}</h2>
      <p>{drink.description}</p>
      <p className="price">{formatBaht(drink.price)}</p>
      {orderArea}
    </>
  );
}
