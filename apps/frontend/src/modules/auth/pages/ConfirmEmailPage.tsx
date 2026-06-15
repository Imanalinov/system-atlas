// Отвечает за экран подтверждения email кодом.

import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { authApi } from '../api';
import { useAuth } from '../authContext';
import { AuthShell } from '../components/AuthShell';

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
    <AuthShell
      title="Confirm email"
      description="Введите код, который мы отправили на ваш email."
      footer={
        <>
          Back to{' '}
          <Link to="/auth/login" className="text-foreground font-medium hover:underline">
            login
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="code">Code</Label>
          <Input
            id="code"
            inputMode="numeric"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
        </div>

        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        <StatusMessage message={message} tone="success" />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          <MailCheck />
          {isSubmitting ? 'Confirming...' : 'Confirm email'}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={resend}>
          Resend code
        </Button>
      </form>
    </AuthShell>
  );
}
