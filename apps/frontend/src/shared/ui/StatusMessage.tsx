// Отвечает за компактное отображение статусов и ошибок.

type Props = {
  message?: string;
  tone?: 'neutral' | 'error' | 'success';
};

export function StatusMessage({ message, tone = 'neutral' }: Props) {
  if (!message) return null;

  return <div className={`status-message status-message--${tone}`}>{message}</div>;
}
