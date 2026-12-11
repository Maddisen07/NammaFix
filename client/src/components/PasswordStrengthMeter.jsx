import { evaluatePasswordStrength } from '../utils/passwordPolicy';

export default function PasswordStrengthMeter({ password = '' }) {
  const result = evaluatePasswordStrength(password);
  const bars = [1, 2, 3, 4];

  return (
    <div className="strength-meter" aria-live="polite">
      <div className="strength-header">
        <span className="strength-caption">Password strength:</span>
        <span className={`strength-label tone-${result.tone}`}>
          {password ? result.label : 'Enter password'}
        </span>
      </div>

      <div className="strength-bars" aria-hidden="true">
        {bars.map((step) => (
          <span
            key={step}
            className={`strength-bar ${password && result.score >= step ? `is-filled tone-${result.tone}` : ''}`}
          />
        ))}
      </div>

      <ul className="strength-rules">
        {result.checks.map((rule) => (
          <li key={rule.id} className={`strength-rule ${rule.met ? 'is-met' : ''}`}>
            <span className="mono" aria-hidden="true">
              {rule.met ? '[ok]' : '[ ]'}
            </span>
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
