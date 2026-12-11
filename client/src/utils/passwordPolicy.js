export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

export const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters and include at least one letter and one number.';

export function evaluatePasswordStrength(password = '') {
  const hasMinLength = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasBonus = password.length >= 12 || /[^A-Za-z0-9]/.test(password);

  let score = 0;
  if (hasMinLength) score += 1;
  if (hasLetter) score += 1;
  if (hasNumber) score += 1;
  if (hasMinLength && hasLetter && hasNumber && hasBonus) score += 1;

  let label = 'Too weak';
  let tone = 'weak';
  if (score >= 4) {
    label = 'Strong';
    tone = 'strong';
  } else if (score === 3) {
    label = 'Meets requirements';
    tone = 'good';
  } else if (score === 2) {
    label = 'Fair';
    tone = 'fair';
  }

  return {
    score,
    label,
    tone,
    isValid: hasMinLength && hasLetter && hasNumber,
    checks: [
      { id: 'len', label: 'Minimum 8 characters', met: hasMinLength },
      { id: 'letter', label: 'Contains at least one letter (A–Z)', met: hasLetter },
      { id: 'number', label: 'Contains at least one number (0–9)', met: hasNumber },
    ],
  };
}
