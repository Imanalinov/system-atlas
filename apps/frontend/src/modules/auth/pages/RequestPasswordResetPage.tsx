// Отвечает за экран запроса кода сброса пароля.

import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { authApi } from '../api';
import { AuthShell } from '../components/AuthShell';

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
      navigate('/auth/reset-password', { state: { email } });
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset password"
      description="Укажите email — отправим код для сброса пароля."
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

        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          <KeyRound />
          {isSubmitting ? 'Sending...' : 'Send reset code'}
        </Button>
        <Button asChild type="button" variant="ghost" className="w-full">
          <Link to="/auth/reset-password">Already have a code?</Link>
        </Button>
      </form>
    </AuthShell>
  );
}
