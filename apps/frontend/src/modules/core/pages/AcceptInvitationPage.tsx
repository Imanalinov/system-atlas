// Отвечает за принятие workspace invitation по token.

import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '@/shared/api/errors';
import { Button } from '@/shared/ui/button';
import { Card, CardContent } from '@/shared/ui/card';
import { Label } from '@/shared/ui/label';
import { StatusMessage } from '@/shared/ui/StatusMessage';
import { Textarea } from '@/shared/ui/textarea';
import { MainLayout } from '../MainLayout';
import { PageHeader } from '../components/PageHeader';
import { mainApi } from '../api';

export function AcceptInvitationPage() {
  const navigate = useNavigate();
  const [inviteToken, setInviteToken] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    const token = inviteToken.trim();
    if (!token) {
      setError('Вставьте invite token');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await mainApi.acceptInvitation(token);
      navigate(`/workspaces/${response.workspace.id}/projects`, { replace: true });
    } catch (caught) {
      setError(getFriendlyErrorMessage(caught));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <PageHeader eyebrow="Invitation" title="Accept workspace invite" />

      <Card className="max-w-xl">
        <CardContent>
          <form className="grid gap-4" onSubmit={submit}>
            <div className="grid gap-2">
              <Label htmlFor="invite-token">Invite token</Label>
              <Textarea
                id="invite-token"
                value={inviteToken}
                onChange={(event) => setInviteToken(event.target.value)}
              />
            </div>
            <StatusMessage message={error} tone="error" />
            <Button type="submit" disabled={isSubmitting} className="justify-self-start">
              <CheckCircle2 />
              {isSubmitting ? 'Accepting...' : 'Accept invitation'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </MainLayout>
  );
}
