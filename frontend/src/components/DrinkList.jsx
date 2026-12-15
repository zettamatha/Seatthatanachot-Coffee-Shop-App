import { formatBaht } from '../lib/format.js';

// แสดงรายการเครื่องดื่มให้ครบ 4 สถานะ: กำลังโหลด / ผิดพลาด / ว่าง / สำเร็จ (บท 4)
export default function DrinkList({ state, selectedId, onSelect, onRetry }) {
  if (state.status === 'loading') {
    return <p role="status" className="notice">กำลังโหลดเมนู…</p>;
  }

  if (state.status === 'error') {
    return (
      <div role="alert" className="notice notice-error">
        <p>โหลดเมนูไม่สำเร็จ: {state.message}</p>
        <button type="button" onClick={onRetry}>ลองอีกครั้ง</button>
      </div>
    );
  }

  if (state.items.length === 0) {
    return <p role="status" className="notice">ไม่พบเครื่องดื่มที่ตรงกับคำค้น ลองคำอื่นดูนะ</p>;
  }

  return (
    <ul className="drink-grid">
      {state.items.map((drink) => {
        const isSelected = String(drink.id) === selectedId;
        return (
          // key ใช้ id จากฐานข้อมูลซึ่งคงที่ ไม่ใช้ลำดับในอาร์เรย์ (index)
          <li key={drink.id}>
            <article className={isSelected ? 'drink-card is-selected' : 'drink-card'}>
              <h3>{drink.name}</h3>
              <p className="price">{formatBaht(drink.price)}</p>
              <button type="button" aria-pressed={isSelected} onClick={() => onSelect(drink.id)}>
                เลือก<span className="visually-hidden"> {drink.name}</span>
              </button>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
