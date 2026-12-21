import { copy } from '@/lib/copy';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string | null {
  const normalized = normalizeEmail(email);
  if (normalized.length === 0 || normalized.length > 254 || !EMAIL_RE.test(normalized)) {
    return copy.validation.email;
  }
  return null;
}

export function validatePassword(password: string): string | null {
  return password.length >= 8 && password.length <= 128 ? null : copy.validation.password;
}

export function validateDisplayName(name: string): string | null {
  const trimmed = name.trim();
  return trimmed.length >= 1 && trimmed.length <= 80 ? null : copy.validation.name;
}

export function validatePasswordConfirm(password: string, confirm: string): string | null {
  return password === confirm ? null : copy.validation.passwordMatch;
}
