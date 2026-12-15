import { useState } from 'react';
import { listMyOrders, updateOrderStatus } from '../api/coffeeApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { STATUS_LABELS, formatTime } from '../lib/orderStatus.js';

// คำสั่งซื้อของฉัน: โหลดซ้ำทุก 10 วินาที เพื่อให้เห็นเมื่อพนักงานกด "พร้อมรับ"
export default function MyOrders({ refreshKey }) {
  const orders = usePolling(listMyOrders, 10_000, refreshKey);
  const [cancelError, setCancelError] = useState('');

  async function cancel(order) {
    if (!window.confirm(`ยกเลิกคิว #${order.queueNumber} (${order.drinkName}) ใช่ไหม?`)) return;
    setCancelError('');
    try {
      await updateOrderStatus(order.id, 'cancelled');
    } catch (error) {
      setCancelError(error.message);
    }
    orders.reload();
  }

  return (
    <section className="panel wide" aria-labelledby="my-orders-heading">
      <div className="section-heading">
        <h2 id="my-orders-heading">คำสั่งซื้อของฉัน</h2>
        <button type="button" onClick={orders.reload}>รีเฟรช</button>
      </div>

      {orders.status === 'loading' && <p role="status" className="notice">กำลังโหลด…</p>}
      {orders.status === 'error' && (
        <p role="alert" className="notice notice-error">
          อัปเดตไม่สำเร็จ: {orders.message} {orders.items.length > 0 && '(แสดงข้อมูลล่าสุดที่มี)'}
        </p>
      )}
      {cancelError && <p role="alert" className="notice notice-error">{cancelError}</p>}
      {orders.status === 'success' && orders.items.length === 0 && (
        <p className="notice">ยังไม่มีคำสั่งซื้อ เลือกเครื่องดื่มจากเมนูด้านบนได้เลย</p>
      )}

      {orders.items.length > 0 && (
        <ul className="order-list">
          {orders.items.map((order) => (
            <li key={order.id} className={`order-item status-${order.status}`}>
              <span className="queue-badge">#{order.queueNumber}</span>
              <span className="order-main">
                <strong>{order.drinkName}</strong> · หวาน {order.sweetness}%
                <span className="hint"> สั่งเมื่อ {formatTime(order.createdAt)}</span>
              </span>
              <span className="status-label">{STATUS_LABELS[order.status]}</span>
              {order.status === 'waiting' && (
                <button type="button" onClick={() => cancel(order)}>
                  ยกเลิก<span className="visually-hidden"> คิว {order.queueNumber}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
