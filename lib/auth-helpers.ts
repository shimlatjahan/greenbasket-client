import type { UserRole } from '@/types';

export function normalizeRole(role?: string | null): UserRole {
  if (role === 'admin' || role === 'manager' || role === 'customer') {
    return role;
  }
  return 'customer';
}

export function getDashboardPath(role?: string | null): string {
  const normalized = normalizeRole(role);
  if (normalized === 'admin') return '/dashboard/admin';
  if (normalized === 'manager') return '/dashboard/manager';
  return '/dashboard/customer';
}

export function formatRoleLabel(role?: string | null): string {
  const normalized = normalizeRole(role);
  if (normalized === 'admin') return 'Admin';
  if (normalized === 'manager') return 'Store Manager';
  return 'Customer';
}

export function getSafeRedirect(raw?: string | null): string {
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\')) {
    return raw;
  }
  return '';
}

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface PasswordValidationResult {
  isValid: boolean;
  rules: {
    length: boolean;
    uppercase: boolean;
    lowercase: boolean;
  };
  errorMessage: string;
}

export function validatePassword(password: string): PasswordValidationResult {
  const rules = {
    length: password.length >= 6,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
  };

  const missing: string[] = [];
  if (!rules.length) missing.push('at least 6 characters');
  if (!rules.uppercase) missing.push('one uppercase letter');
  if (!rules.lowercase) missing.push('one lowercase letter');

  return {
    isValid: missing.length === 0,
    rules,
    errorMessage:
      missing.length === 0 ? '' : `Password must contain ${missing.join(', ')}.`,
  };
}