// Отвечает за экран запроса кода сброса пароля.

import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { authApi } from '../api';

export function RequestPasswordResetPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!email) {
      setError('Введите email');
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.requestPasswordReset({ email });
      navigate('/reset-password', { state: { email } });
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">System Atlas</p>
        <h1>Reset password</h1>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <StatusMessage message={error} tone="error" />
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          <KeyRound size={18} />
          {isSubmitting ? 'Sending...' : 'Send reset code'}
        </button>
        <p className="auth-switch">
          Already have a code? <Link to="/reset-password">Enter code</Link>
        </p>
        <p className="auth-switch">
          Back to <Link to="/login">login</Link>
        </p>
      </form>
    </main>
  );
}
