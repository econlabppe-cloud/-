'use client';
import { useEffect, useState } from 'react';

// שדה מספר נוח להקלדה: אפשר למחוק הכול, אין "0" מוביל, והטקסט מסומן בעת פוקוס.
// value — מספר; onChange(number) — נקרא בכל הקלדה תקינה (שדה ריק = 0).
export default function NumberField({ value, onChange, min = 0, max, className = '', placeholder = '0', ...rest }) {
  const [text, setText] = useState(String(value ?? 0));

  // סנכרון כשהערך משתנה מבחוץ (לא בזמן שהשדה ריק בהקלדה)
  useEffect(() => {
    setText(prev => (prev === '' && Number(value) === 0) || Number(prev) === Number(value) ? prev : String(value ?? 0));
  }, [value]);

  const clamp = (n) => {
    if (Number.isNaN(n)) return 0;
    if (max !== undefined && n > max) return max;
    if (min !== undefined && n < min) return min;
    return n;
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={text}
      placeholder={placeholder}
      className={className}
      onFocus={e => e.target.select()}
      onChange={e => {
        const raw = e.target.value.replace(/[^\d.]/g, '');
        setText(raw);
        const n = clamp(raw === '' || raw === '.' ? 0 : Number(raw));
        onChange(n);
        if (String(n) !== raw && raw !== '' && n !== Number(raw)) setText(String(n)); // הוגבל למקסימום
      }}
      onBlur={() => setText(String(clamp(Number(text) || 0)))}
      {...rest}
    />
  );
}
