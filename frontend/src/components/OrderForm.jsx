import { useState } from 'react';
import { ApiError, createOrder } from '../api/coffeeApi.js';
import {
  CUSTOMER_MAX,
  NOTE_MAX,
  SWEETNESS_LEVELS,
  hasErrors,
  validateOrder,
} from '../lib/orderRules.js';

const EMPTY_VALUES = { customer: '', sweetness: 50, note: '' };

// ฟอร์มสั่งเครื่องดื่ม = "เครื่องสถานะขนาดเล็ก" (บท 6)
// status เป็นได้: 'editing' (กำลังกรอก) | 'submitting' (กำลังส่ง)
//                 'success' (สำเร็จ)     | 'failed' (ส่งไม่สำเร็จ เช่น คิวเต็ม/เครือข่ายล่ม)
export default function OrderForm({ drink, user, onOrderCreated }) {
  // ใส่ชื่อผู้รับเป็นชื่อของผู้ใช้ไว้ก่อน (แก้ได้ เผื่อสั่งให้เพื่อน)
  const initialValues = { ...EMPTY_VALUES, customer: user.displayName };
  const [values, setValues] = useState(initialValues);
  const [fieldErrors, setFieldErrors] = useState({});
  const [status, setStatus] = useState('editing');
  const [message, setMessage] = useState('');
  const [createdOrder, setCreatedOrder] = useState(null);
  // key ของ "ความตั้งใจสั่งครั้งนี้": ถ้าเน็ตหลุดแล้วกดส่งใหม่ จะส่ง key เดิม
  // เซิร์ฟเวอร์จึงรู้ว่าเป็นคำสั่งซื้อเดิม ไม่ออกคิวให้ซ้ำสองใบ
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  function updateField(name, value) {
    // สร้างออบเจ็กต์ใหม่ ไม่แก้ของเดิม (immutability) React จึงรู้ว่าค่าเปลี่ยน
    setValues((prev) => ({ ...prev, [name]: value }));
    // แก้ข้อมูลแล้ว = คำสั่งซื้อใหม่ จึงต้องใช้ key ใหม่
    setIdempotencyKey(crypto.randomUUID());
    // ผู้ใช้แก้ช่องไหน ก็ลบข้อความผิดพลาดของช่องนั้น
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (status === 'submitting') return; // กันกดซ้ำแล้วได้คำสั่งซื้อสองรายการ

    const payload = {
      drinkId: drink.id,
      customer: values.customer.trim(),
      sweetness: values.sweetness,
      note: values.note.trim(),
    };

    // ตรวจฝั่งลูกข่ายก่อน เพื่อบอกผู้ใช้เร็ว ๆ (แต่เซิร์ฟเวอร์ต้องตรวจซ้ำเสมอ!)
    const errors = validateOrder(payload);
    if (hasErrors(errors)) {
      setFieldErrors(errors);
      setMessage('กรุณาแก้ไขข้อมูลที่มีเครื่องหมายแจ้งเตือน');
      return;
    }

    setStatus('submitting');
    setMessage('');
    try {
      const order = await createOrder(payload, idempotencyKey);
      setCreatedOrder(order);
      setStatus('success');
      onOrderCreated();
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        // เซิร์ฟเวอร์บอกว่าข้อมูลช่องไหนผิด → แสดงใต้ช่องนั้น
        setFieldErrors(error.fieldErrors);
        setMessage('เซิร์ฟเวอร์ตรวจพบข้อมูลไม่ถูกต้อง กรุณาแก้ไข');
        setStatus('editing');
      } else if (error instanceof ApiError && error.status === 401) {
        setMessage('เซสชันหมดอายุ กรุณารีเฟรชหน้าแล้วเข้าสู่ระบบใหม่');
        setStatus('failed');
      } else if (error instanceof ApiError && error.status === 409) {
        setMessage(error.message); // เช่น "คิวเต็ม กรุณาลองใหม่ในอีกสักครู่"
        setStatus('failed');
      } else {
        setMessage(error.message || 'ส่งคำสั่งซื้อไม่สำเร็จ กรุณาลองใหม่');
        setStatus('failed');
      }
    }
  }

  function startNewOrder() {
    setValues(initialValues);
    setCreatedOrder(null);
    setIdempotencyKey(crypto.randomUUID());
    setMessage('');
    setStatus('editing');
  }

  if (status === 'success') {
    return (
      <div role="status" className="notice notice-success">
        <p>
          สั่งสำเร็จ! หมายเลขคิวของคุณคือ <strong className="queue-number">#{createdOrder.queueNumber}</strong>
        </p>
        <p>
          {drink.name} · หวาน {createdOrder.sweetness}% · ผู้รับ {createdOrder.customer}
        </p>
        <button type="button" onClick={startNewOrder}>สั่งอีกแก้ว</button>
      </div>
    );
  }

  const isSubmitting = status === 'submitting';

  return (
    // noValidate: ปิดข้อความเตือนสำเร็จรูปของเบราว์เซอร์ เพื่อให้ข้อความของเราสม่ำเสมอ
    <form className="order-form" onSubmit={handleSubmit} noValidate>
      <h3>สั่งเครื่องดื่มนี้</h3>

      <div className="field">
        <label htmlFor="customer">ชื่อผู้รับ</label>
        <input
          id="customer"
          name="customer"
          autoComplete="name"
          maxLength={CUSTOMER_MAX}
          required
          value={values.customer}
          onChange={(event) => updateField('customer', event.target.value)}
          aria-invalid={Boolean(fieldErrors.customer)}
          aria-describedby={fieldErrors.customer ? 'customer-error' : undefined}
        />
        {fieldErrors.customer && (
          <p id="customer-error" className="field-error">{fieldErrors.customer}</p>
        )}
      </div>

      <fieldset
        className="field"
        aria-describedby={fieldErrors.sweetness ? 'sweetness-error' : undefined}
      >
        <legend>ระดับความหวาน</legend>
        <div className="sweetness-options">
          {SWEETNESS_LEVELS.map((level) => (
            <label key={level} className="radio-option">
              <input
                type="radio"
                name="sweetness"
                value={level}
                checked={values.sweetness === level}
                onChange={() => updateField('sweetness', level)}
              />
              {level}%
            </label>
          ))}
        </div>
        {fieldErrors.sweetness && (
          <p id="sweetness-error" className="field-error">{fieldErrors.sweetness}</p>
        )}
      </fieldset>

      <div className="field">
        <label htmlFor="note">หมายเหตุ (ไม่บังคับ)</label>
        <textarea
          id="note"
          name="note"
          rows={2}
          maxLength={NOTE_MAX}
          value={values.note}
          onChange={(event) => updateField('note', event.target.value)}
          aria-invalid={Boolean(fieldErrors.note)}
          aria-describedby={fieldErrors.note ? 'note-error note-hint' : 'note-hint'}
        />
        <p id="note-hint" className="hint">
          {values.note.length}/{NOTE_MAX} ตัวอักษร เช่น "น้ำแข็งน้อย"
        </p>
        {fieldErrors.note && <p id="note-error" className="field-error">{fieldErrors.note}</p>}
      </div>

      {fieldErrors.drinkId && <p className="field-error">{fieldErrors.drinkId}</p>}

      {message && (
        <p role="alert" className={status === 'failed' ? 'notice notice-error' : 'notice notice-warning'}>
          {message}
        </p>
      )}

      <button type="submit" className="primary" disabled={isSubmitting}>
        {isSubmitting ? 'กำลังส่งคำสั่งซื้อ…' : 'ยืนยันการสั่ง'}
      </button>
    </form>
  );
}
