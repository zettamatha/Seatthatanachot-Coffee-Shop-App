import { useCallback, useEffect, useState } from 'react';

// custom hook: โหลดรายการจาก API แล้วโหลดซ้ำทุก intervalMs มิลลิวินาที (polling, บท 4)
//
// fetcher ต้องเป็นฟังก์ชันที่ "ไม่เปลี่ยนตัว" ทุกครั้งที่ render (เช่นฟังก์ชันระดับโมดูล listMyOrders)
// ไม่งั้น Effect จะรันใหม่ทุก render แล้วยิงคำขอไม่หยุด
//
// ถ้าโหลดรอบหลังพัง ยังแสดงข้อมูลเดิมไว้ พร้อมคำเตือน (ทำงานได้บางส่วน ดีกว่าหน้าว่าง, บท 14)
export function usePolling(fetcher, intervalMs, refreshKey = 0) {
  const [state, setState] = useState({ status: 'loading', items: [], message: '' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetcher(controller.signal)
      .then((items) => setState({ status: 'success', items, message: '' }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState((prev) => ({ ...prev, status: 'error', message: error.message }));
      });
    return () => controller.abort();
  }, [fetcher, tick, refreshKey]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), intervalMs);
    return () => clearInterval(id); // cleanup: ไม่งั้นออกจากหน้าแล้วยังยิงคำขอต่อ
  }, [intervalMs]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
