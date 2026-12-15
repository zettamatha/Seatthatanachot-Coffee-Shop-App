const bahtFormatter = new Intl.NumberFormat('th-TH', {
  style: 'currency',
  currency: 'THB',
  maximumFractionDigits: 0,
});

/** แปลงราคา (จำนวนเต็ม หน่วยบาท) เป็นข้อความ เช่น 55 → "฿55" */
export function formatBaht(price) {
  return bahtFormatter.format(price);
}
