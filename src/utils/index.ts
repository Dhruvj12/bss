import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, differenceInDays, isAfter, isBefore, isToday } from 'date-fns';

// ─── Tailwind merge helper ───────────────────────────────────
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// ─── ID generation ───────────────────────────────────────────
export function uid(): string {
  return crypto.randomUUID?.() ?? Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

// ─── Date formatting ─────────────────────────────────────────
export function fmtDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'dd-MMM-yyyy');
  } catch {
    return '—';
  }
}

export function fmtDateTime(dateStr?: string | null): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'dd-MMM-yyyy HH:mm');
  } catch {
    return '—';
  }
}

export function fmtTime(timeStr?: string | null): string {
  if (!timeStr) return '—';
  try {
    const [h, m] = timeStr.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  } catch {
    return timeStr;
  }
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function daysBetween(dateA: string, dateB: string): number {
  return differenceInDays(parseISO(dateB), parseISO(dateA));
}

export function isOverdue(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  return isBefore(parseISO(dateStr), new Date()) && !isToday(parseISO(dateStr));
}

export function isFutureDate(dateStr?: string | null): boolean {
  if (!dateStr) return false;
  return isAfter(parseISO(dateStr), new Date());
}

// ─── Currency formatting (INR) ───────────────────────────────
export function fmtCur(n?: number | null): string {
  if (n == null) return '—';
  return '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function fmtCurShort(n?: number | null): string {
  if (n == null) return '—';
  const a = Math.abs(n);
  if (a >= 1e7) return '₹' + (n / 1e7).toFixed(1) + 'Cr';
  if (a >= 1e5) return '₹' + (n / 1e5).toFixed(1) + 'L';
  if (a >= 1e3) return '₹' + (n / 1e3).toFixed(1) + 'K';
  return '₹' + n;
}

// ─── Number formatting ──────────────────────────────────────
export function fmtNum(n?: number | null): string {
  if (n == null) return '—';
  return Number(n).toLocaleString('en-IN');
}

export function pct(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

export function sum<T>(arr: T[], fn: (item: T) => number): number {
  return arr.reduce((s, x) => s + (fn(x) || 0), 0);
}

// ─── Phone formatting / validation ──────────────────────────
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    return '+91 ' + digits.slice(2);
  }
  if (digits.length === 10) {
    return '+91 ' + digits;
  }
  return phone;
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) {
    return digits.slice(2);
  }
  if (digits.length === 10) {
    return digits;
  }
  return digits;
}

export function isValidPhone(phone: string): boolean {
  const digits = normalizePhone(phone);
  return /^[6-9]\d{9}$/.test(digits);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ─── Ageing buckets ─────────────────────────────────────────
export type AgeingBucket = '0-30' | '31-60' | '61-90' | '90+';

export function getAgeingBucket(days: number): AgeingBucket {
  if (days <= 30) return '0-30';
  if (days <= 60) return '31-60';
  if (days <= 90) return '61-90';
  return '90+';
}

export function getAgeingColor(bucket: AgeingBucket): string {
  const colors: Record<AgeingBucket, string> = {
    '0-30': '#16a34a',
    '31-60': '#d97706',
    '61-90': '#e67700',
    '90+': '#DC2626',
  };
  return colors[bucket];
}

// ─── Search / Filter helpers ─────────────────────────────────
export function matchesSearch(text: string, query: string): boolean {
  if (!query) return true;
  return text.toLowerCase().includes(query.toLowerCase());
}

export function debounce<T extends (...args: unknown[]) => void>(fn: T, ms: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return ((...args: unknown[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  }) as T;
}

// ─── Misc ────────────────────────────────────────────────────
export function truncate(str: string, len: number): string {
  if (str.length <= len) return str;
  return str.slice(0, len) + '…';
}

export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Phone / Email validation (India) ──────────────────────
export function normalisePhoneIN(raw: string): string {
  // Strip everything non-digit, drop leading 91 if 12 digits, take last 10
  const d = String(raw || '').replace(/\D/g, '');
  const withoutCC = d.length > 10 && d.startsWith('91') ? d.slice(2) : d;
  return withoutCC.slice(0, 10);
}

export function isValidPhoneIN(phone: string): boolean {
  const p = normalisePhoneIN(phone);
  return /^[6-9]\d{9}$/.test(p);
}

export function formatPhoneDisplayIN(phone: string): string {
  const p = normalisePhoneIN(phone);
  if (!p) return '';
  return `+91 ${p}`;
}
