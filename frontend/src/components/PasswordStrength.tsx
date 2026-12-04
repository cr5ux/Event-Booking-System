import { evaluatePasswordPolicy } from '../utils/validation';

interface PasswordStrengthProps {
  password: string;
}

export function PasswordStrength({ password }: PasswordStrengthProps) {
  const result = evaluatePasswordPolicy(password);

  return (
    <div className="policy-box" aria-live="polite">
      <div className="policy-title">
        <span>Password policy</span>
        <span>
          {result.isValid
            ? 'Meets requirements'
            : `${result.classCount}/3 character types`}
        </span>
      </div>
      <div className="policy-grid">
        <div className={`policy-item ${result.validLength ? 'met' : ''}`}>
          <span className="policy-dot" />
          <span>12–128 characters</span>
        </div>
        <div className={`policy-item ${result.hasUpper ? 'met' : ''}`}>
          <span className="policy-dot" />
          <span>Uppercase letter (A–Z)</span>
        </div>
        <div className={`policy-item ${result.hasLower ? 'met' : ''}`}>
          <span className="policy-dot" />
          <span>Lowercase letter (a–z)</span>
        </div>
        <div className={`policy-item ${result.hasDigit ? 'met' : ''}`}>
          <span className="policy-dot" />
          <span>Number (0–9)</span>
        </div>
        <div className={`policy-item ${result.hasSpecial ? 'met' : ''}`}>
          <span className="policy-dot" />
          <span>Special symbol (!@#…)</span>
        </div>
      </div>
    </div>
  );
}
