// Отвечает за экран подтверждения email кодом.

import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { authApi } from '../api';
import { useAuth } from '../authContext';

export function ConfirmEmailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { setSession } = useAuth();
  const prefilledEmail = (location.state as { email?: string } | null)?.email ?? '';
  const [email, setEmail] = useState(prefilledEmail);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!email || !code) {
      setError('Введите email и код');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await authApi.confirmEmail({ email, code });
      setSession(response);
      navigate('/', { replace: true });
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  const resend = async () => {
    setError('');
    setMessage('');
    if (!email) {
      setError('Введите email');
      return;
    }

    try {
      await authApi.resendConfirmationCode(email);
      setMessage('Код отправлен повторно');
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <p className="eyebrow">System Atlas</p>
        <h1>Confirm email</h1>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="field">
          <span>Code</span>
          <input value={code} onChange={(event) => setCode(event.target.value)} />
        </label>
        <StatusMessage message={error} tone="error" />
        <StatusMessage message={message} tone="success" />
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          <MailCheck size={18} />
          {isSubmitting ? 'Confirming...' : 'Confirm email'}
        </button>
        <button className="link-button" type="button" onClick={resend}>
          Resend code
        </button>
        <p className="auth-switch">
          Back to <Link to="/login">login</Link>
        </p>
      </form>
    </main>
  );
}
