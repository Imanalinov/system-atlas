// Отвечает за принятие workspace invitation по token.

import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getFriendlyErrorMessage } from '../../../shared/api/errors';
import { StatusMessage } from '../../../shared/ui/StatusMessage';
import { MainLayout } from '../MainLayout';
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
      <section className="content-header">
        <div>
          <p className="eyebrow">Invitation</p>
          <h1>Accept workspace invite</h1>
        </div>
      </section>

      <form className="create-panel create-panel--narrow" onSubmit={submit}>
        <label className="field">
          <span>Invite token</span>
          <textarea value={inviteToken} onChange={(event) => setInviteToken(event.target.value)} />
        </label>
        <StatusMessage message={error} tone="error" />
        <button className="primary-button" type="submit" disabled={isSubmitting}>
          <CheckCircle2 size={18} />
          {isSubmitting ? 'Accepting...' : 'Accept invitation'}
        </button>
      </form>
    </MainLayout>
  );
}
