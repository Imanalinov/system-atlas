// Отвечает за экран подтверждения email кодом.

import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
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
  const { t } = useTranslation(['auth', 'common']);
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
      setError(t('confirm.required'));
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
      setError(t('confirm.emailRequired'));
      return;
    }

    try {
      await authApi.resendConfirmationCode(email);
      setMessage(t('confirm.resent'));
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    }
  };

  return (
    <AuthShell
      title={t('confirm.title')}
      description={t('confirm.description')}
      footer={
        <>
          {t('backTo')}{' '}
          <Link to="/auth/login" className="text-foreground font-medium hover:underline">
            {t('loginLink')}
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={submit}>
        <div className="grid gap-2">
          <Label htmlFor="email">{t('common:field.email')}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="code">{t('common:field.code')}</Label>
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
          {isSubmitting ? t('confirm.submitting') : t('confirm.submit')}
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={resend}>
          {t('confirm.resend')}
        </Button>
      </form>
    </AuthShell>
  );
}
