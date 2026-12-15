import { useState } from 'react';
import { ApiError, login, register } from '../api/coffeeApi.js';

const EMPTY = { email: '', password: '', displayName: '' };

// ฟอร์มเข้าสู่ระบบ/สมัครสมาชิก (สลับโหมดได้)
export default function AuthPanel({ onLoggedIn }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [values, setValues] = useState(EMPTY);
  const [fieldErrors, setFieldErrors] = useState({});
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isRegister = mode === 'register';

  function update(name, value) {
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setFieldErrors({});
    setMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setFieldErrors({});
    setMessage('');
    try {
      const user = isRegister
        ? await register(values)
        : await login({ email: values.email, password: values.password });
      setValues(EMPTY); // ล้างรหัสผ่านออกจากหน่วยความจำของหน้าเว็บ
      onLoggedIn(user);
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setFieldErrors(error.fieldErrors);
      } else {
        setMessage(error.message); // 401 / 409 / 429 / เน็ตหลุด: เซิร์ฟเวอร์ส่งข้อความภาษาไทยมาแล้ว
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function field(name, label, type, autoComplete) {
    const errorId = `${name}-auth-error`;
    return (
      <div className="field">
        <label htmlFor={`auth-${name}`}>{label}</label>
        <input
          id={`auth-${name}`}
          type={type}
          autoComplete={autoComplete}
          value={values[name]}
          onChange={(event) => update(name, event.target.value)}
          aria-invalid={Boolean(fieldErrors[name])}
          aria-describedby={fieldErrors[name] ? errorId : undefined}
        />
        {fieldErrors[name] && <p id={errorId} className="field-error">{fieldErrors[name]}</p>}
      </div>
    );
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit} noValidate>
      <h2>{isRegister ? 'สมัครสมาชิก' : 'เข้าสู่ระบบเพื่อสั่งเครื่องดื่ม'}</h2>
      {field('email', 'อีเมล', 'email', 'email')}
      {field('password', 'รหัสผ่าน', 'password', isRegister ? 'new-password' : 'current-password')}
      {isRegister && field('displayName', 'ชื่อที่แสดง', 'text', 'nickname')}
      {message && <p role="alert" className="notice notice-error">{message}</p>}
      <div className="button-row">
        <button type="submit" className="primary" disabled={isSubmitting}>
          {isSubmitting ? 'กำลังส่ง…' : isRegister ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
        </button>
        <button type="button" className="link-button" onClick={switchMode}>
          {isRegister ? 'มีบัญชีแล้ว? เข้าสู่ระบบ' : 'ยังไม่มีบัญชี? สมัครสมาชิก'}
        </button>
      </div>
    </form>
  );
}
