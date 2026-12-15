import { useState } from 'react';
import { listQueue, updateOrderStatus } from '../api/coffeeApi.js';
import { usePolling } from '../hooks/usePolling.js';
import { STATUS_LABELS, formatTime } from '../lib/orderStatus.js';

// ปุ่มถัดไปของแต่ละสถานะ (ฝั่งพนักงาน)
const NEXT_ACTION = {
  waiting: { status: 'ready', label: 'ทำเสร็จ → พร้อมรับ' },
  ready: { status: 'picked_up', label: 'ลูกค้ารับแล้ว' },
};

// หน้าคิวของพนักงาน: แสดงเฉพาะเมื่อผู้ใช้เป็น staff
// หมายเหตุ: การซ่อนหน้านี้จากลูกค้า "ไม่ใช่" มาตรการความปลอดภัย
// ความปลอดภัยจริงอยู่ที่เซิร์ฟเวอร์ (requireRole('staff') ตอบ 403)
export default function QueueBoard() {
  const queue = usePolling(listQueue, 5_000);
  const [pendingId, setPendingId] = useState(null);
  const [actionError, setActionError] = useState('');

  async function advance(order) {
    const action = NEXT_ACTION[order.status];
    setPendingId(order.id);
    setActionError('');
    try {
      await updateOrderStatus(order.id, action.status);
    } catch (error) {
      setActionError(`คิว #${order.queueNumber}: ${error.message}`);
    } finally {
      setPendingId(null);
      queue.reload();
    }
  }

  return (
    <section className="panel wide staff-panel" aria-labelledby="queue-heading">
      <div className="section-heading">
        <h2 id="queue-heading">คิวของร้าน (พนักงาน)</h2>
        <button type="button" onClick={queue.reload}>รีเฟรช</button>
      </div>

      {queue.status === 'loading' && <p role="status" className="notice">กำลังโหลดคิว…</p>}
      {queue.status === 'error' && <p role="alert" className="notice notice-error">{queue.message}</p>}
      {actionError && <p role="alert" className="notice notice-error">{actionError}</p>}
      {queue.status === 'success' && queue.items.length === 0 && <p className="notice">ไม่มีคิวค้าง 🎉</p>}

      {queue.items.length > 0 && (
        <table className="queue-table">
          <caption className="visually-hidden">คิวที่ยังไม่เสร็จ เรียงตามเวลาสั่ง</caption>
          <thead>
            <tr>
              <th scope="col">คิว</th>
              <th scope="col">เครื่องดื่ม</th>
              <th scope="col">ผู้รับ</th>
              <th scope="col">สถานะ</th>
              <th scope="col">ทำรายการ</th>
            </tr>
          </thead>
          <tbody>
            {queue.items.map((order) => (
              <tr key={order.id} className={`status-${order.status}`}>
                <td>#{order.queueNumber}<div className="hint">{formatTime(order.createdAt)}</div></td>
                <td>
                  {order.drinkName} · หวาน {order.sweetness}%
                  {order.note && <div className="hint">“{order.note}”</div>}
                </td>
                <td>{order.customer}</td>
                <td>{STATUS_LABELS[order.status]}</td>
                <td>
                  <button type="button" disabled={pendingId === order.id} onClick={() => advance(order)}>
                    {NEXT_ACTION[order.status].label}
                    <span className="visually-hidden"> คิว {order.queueNumber}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
