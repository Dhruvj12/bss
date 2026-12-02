import { useState } from 'react';
import { normalisePhoneIN, isValidPhoneIN, isValidEmail } from '@/utils';

interface PhoneProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  onValid?: (v: boolean) => void;
}

/**
 * Phone input with locked +91 prefix, max 10 digits, digit-only, inline error.
 * `value` and `onChange` deal with the 10-digit local number (no +91).
 */
export function PhoneInputIN({ value, onChange, placeholder, className, required, onValid }: PhoneProps) {
  const [touched, setTouched] = useState(false);
  const clean = normalisePhoneIN(value);
  const isValid = clean === '' && !required ? true : isValidPhoneIN(clean);
  const showError = touched && clean !== '' && !isValid;

  return (
    <div className="min-w-0">
      <div className={`flex min-w-0 ${className || ''}`}>
        <span className="inline-flex items-center px-2.5 rounded-l-[0.7rem] border-2 border-r-0 border-ink-soft bg-muted text-[12px] text-foreground font-bold select-none flex-shrink-0">
          +91
        </span>
        <input
          type="tel"
          inputMode="numeric"
          value={clean}
          maxLength={10}
          placeholder={placeholder || '9876543210'}
          onChange={(e) => {
            const next = normalisePhoneIN(e.target.value);
            onChange(next);
            onValid?.(next === '' && !required ? true : isValidPhoneIN(next));
          }}
          onBlur={() => setTouched(true)}
          className={`flex-1 min-w-0 px-3 py-2 text-[13px] !rounded-l-none ${showError ? '!border-bss-red' : ''}`}
        />
      </div>
      {showError && (
        <div className="text-[10px] text-red-500 mt-0.5">
          Enter a valid 10-digit Indian mobile number (starts with 6-9)
        </div>
      )}
    </div>
  );
}

interface EmailProps {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  required?: boolean;
  onValid?: (v: boolean) => void;
}

export function EmailInput({ value, onChange, placeholder, className, required, onValid }: EmailProps) {
  const [touched, setTouched] = useState(false);
  const isValid = value === '' && !required ? true : isValidEmail(value);
  const showError = touched && value !== '' && !isValid;

  return (
    <div className="min-w-0">
      <input
        type="email"
        value={value}
        placeholder={placeholder || 'name@company.com'}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next);
          onValid?.(next === '' && !required ? true : isValidEmail(next));
        }}
        onBlur={() => setTouched(true)}
        className={`w-full min-w-0 px-3 py-2 text-[13px] ${showError ? '!border-bss-red' : ''} ${className || ''}`}
      />
      {showError && (
        <div className="text-[10px] text-red-500 mt-0.5">
          Enter a valid email (must contain @ and domain)
        </div>
      )}
    </div>
  );
}
