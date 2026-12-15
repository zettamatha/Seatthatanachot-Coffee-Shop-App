export const STATUS_LABELS = {
  waiting: 'กำลังเตรียม',
  ready: 'พร้อมรับ',
  picked_up: 'รับแล้ว',
  cancelled: 'ยกเลิกแล้ว',
};

export function formatTime(isoString) {
  return new Date(isoString).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
}
