export interface PasswordRuleResult {
  validLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasDigit: boolean;
  hasSpecial: boolean;
  classCount: number;
  isValid: boolean;
}

const SPECIAL_CHARS = /[\p{P}\p{S}]/u;


export function evaluatePasswordPolicy(password: string,minLength = 12,): PasswordRuleResult {

  const validLength = password.length >= minLength && password.length <= 128;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecial = SPECIAL_CHARS.test(password);
  const classCount = [hasUpper, hasLower, hasDigit, hasSpecial].filter(Boolean).length;

  return {
    validLength,
    hasUpper,
    hasLower,
    hasDigit,
    hasSpecial,
    classCount,
    isValid: validLength && classCount >= 3,
  };
}


export function validateEmail(email: string): string | null {
  
  const trimmed = email.trim().toLowerCase();
  const parts = trimmed.split('@');
  if (
    parts.length !== 2 ||
    !parts[0] ||
    !parts[1] ||
    /\s/.test(trimmed) ||
    !parts[1].includes('.')
  ) {
    return 'Please enter a valid email address.';
  }
  return null;
}


export function validateUsername(username: string): string | null {
  const normalized = username.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 32) {
    return 'Username must be between 3 and 32 characters.';
  }
  if (!/^[a-z0-9._-]+$/.test(normalized)) {
    return 'Username can only contain letters, numbers, dots, underscores, and hyphens.';
  }
  return null;
}
