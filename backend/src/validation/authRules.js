export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegistration(input) {
  const errors = {};

  const email = typeof input.email === 'string' ? input.email.trim() : '';
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    errors.email = 'รูปแบบอีเมลไม่ถูกต้อง';
  }

  const password = typeof input.password === 'string' ? input.password : '';
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    errors.password = `รหัสผ่านต้องยาว ${PASSWORD_MIN}–${PASSWORD_MAX} ตัวอักษร`;
  }

  const displayName = typeof input.displayName === 'string' ? input.displayName.trim() : '';
  if (displayName === '' || displayName.length > 40) {
    errors.displayName = 'กรุณากรอกชื่อที่แสดง (ไม่เกิน 40 ตัวอักษร)';
  }

  return errors;
}

export function validateLogin(input) {
  const errors = {};
  if (typeof input.email !== 'string' || input.email.trim() === '') errors.email = 'กรุณากรอกอีเมล';
  if (typeof input.password !== 'string' || input.password === '') errors.password = 'กรุณากรอกรหัสผ่าน';
  return errors;
}
