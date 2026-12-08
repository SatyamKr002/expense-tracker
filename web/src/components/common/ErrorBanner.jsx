import { AlertCircle } from 'lucide-react';

export default function ErrorBanner({ message }) {
  if (!message) return null;

  return (
    <div
      role="alert"
      style={{
        padding: '10px 14px',
        backgroundColor: 'var(--danger-light)',
        color: 'var(--danger)',
        borderRadius: 'var(--radius-md)',
        fontSize: '13px',
        marginBottom: '16px',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      <AlertCircle size={16} style={{ flexShrink: 0 }} /> {message}
    </div>
  );
}
