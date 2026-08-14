'use client';

import { useRef, useState } from 'react';

/** Accessible 6-digit code input with auto-advance and backspace handling. */
export function OtpInput({
  length = 6,
  onChange,
  onComplete,
}: {
  length?: number;
  onChange?: (code: string) => void;
  onComplete?: (code: string) => void;
}) {
  const [values, setValues] = useState<string[]>(() => Array.from({ length }, () => ''));
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  const setAt = (index: number, char: string) => {
    setValues((prev) => {
      const next = [...prev];
      next[index] = char;
      const code = next.join('');
      onChange?.(code);
      if (onComplete && next.every((c) => c !== '')) {
        onComplete(code);
      }
      return next;
    });
  };

  const handleChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    setAt(index, digit);
    if (digit && index < length - 1) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !values[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  return (
    <div className="otp" dir="ltr" role="group" aria-label="קוד אימות">
      {values.map((value, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          className="cell"
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={value}
          aria-label={`ספרה ${index + 1}`}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
        />
      ))}
    </div>
  );
}
