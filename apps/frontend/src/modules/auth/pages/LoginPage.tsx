// Отвечает за экран входа пользователя.

import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { useAuth } from '../authContext';
import { isAuthSuccess } from '../types';
import { AuthShell } from '../components/AuthShell';

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Введите email и пароль');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await login({ email, password });
      if (isAuthSuccess(response)) {
        navigate('/', { replace: true });
      } else {
        navigate('/auth/confirm-email', { state: { email } });
      }
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Sign in"
      description="Войдите в аккаунт, чтобы продолжить работу со схемами."
      footer={
        <>
          No account?{' '}
          <Link to="/auth/register" className="text-foreground font-medium hover:underline">
            Register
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              to="/auth/request-password-reset"
              className="text-muted-foreground text-xs hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
          <ArrowRight />
        </Button>
      </form>
    </AuthShell>
  );
}
