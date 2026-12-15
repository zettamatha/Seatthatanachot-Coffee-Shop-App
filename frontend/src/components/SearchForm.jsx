import { useState } from 'react';

// ฟอร์มค้นหา: ค้นเมื่อกดปุ่ม/Enter เท่านั้น (ไม่ยิงคำขอทุกครั้งที่พิมพ์ทีละตัวอักษร)
export default function SearchForm({ initialQuery, onSearch }) {
  // controlled input: ค่าในช่องมาจาก state เสมอ
  const [text, setText] = useState(initialQuery);

  function handleSubmit(event) {
    event.preventDefault(); // กันเบราว์เซอร์โหลดหน้าใหม่ตามพฤติกรรมเดิมของ <form>
    onSearch(text.trim());
  }

  return (
    <form role="search" className="search-form" onSubmit={handleSubmit}>
      <label htmlFor="drink-search">ค้นหาเครื่องดื่ม</label>
      <div className="search-row">
        <input
          id="drink-search"
          type="search"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="เช่น ลาเต้"
        />
        <button type="submit">ค้นหา</button>
      </div>
    </form>
  );
}
