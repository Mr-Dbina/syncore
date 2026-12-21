import { copy } from '@/lib/copy';

import {
  normalizeEmail,
  validateDisplayName,
  validateEmail,
  validatePassword,
  validatePasswordConfirm,
} from '../validation';

describe('auth validation', () => {
  it('normalizes email by trimming and lowercasing', () => {
    expect(normalizeEmail('  Alice@Example.COM ')).toBe('alice@example.com');
  });

  it('validates email shape and length', () => {
    expect(validateEmail(' alice@example.com ')).toBeNull();
    expect(validateEmail('')).toBe(copy.validation.email);
    expect(validateEmail('alice@example')).toBe(copy.validation.email);
    expect(validateEmail('ali ce@example.com')).toBe(copy.validation.email);
    expect(validateEmail(`${'a'.repeat(250)}@x.co`)).toBe(copy.validation.email);
  });

  it('validates password length 8 to 128', () => {
    expect(validatePassword('1234567')).toBe(copy.validation.password);
    expect(validatePassword('12345678')).toBeNull();
    expect(validatePassword('x'.repeat(128))).toBeNull();
    expect(validatePassword('x'.repeat(129))).toBe(copy.validation.password);
  });

  it('validates display name 1 to 80 trimmed characters', () => {
    expect(validateDisplayName('   ')).toBe(copy.validation.name);
    expect(validateDisplayName(' Divina ')).toBeNull();
    expect(validateDisplayName('x'.repeat(80))).toBeNull();
    expect(validateDisplayName('x'.repeat(81))).toBe(copy.validation.name);
  });

  it('requires matching password confirmation', () => {
    expect(validatePasswordConfirm('password1', 'password1')).toBeNull();
    expect(validatePasswordConfirm('password1', 'password2')).toBe(copy.validation.passwordMatch);
  });
});
