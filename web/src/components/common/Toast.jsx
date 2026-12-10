import { Check, X } from 'lucide-react';
import { useExpense } from '../../context/useExpense';

export default function ToastHost() {
  const { toast, dismissToast } = useExpense();
  if (!toast) return null;

  const act = async () => {
    dismissToast();
    await toast.onAction?.();
  };

  return (
    <div key={toast.id} className="toast" role="status" aria-live="polite">
      <Check size={18} className="toast-icon" aria-hidden="true" />
      <div className="toast-text">{toast.message}</div>
      {toast.actionLabel ? (
        <button type="button" className="toast-action" onClick={act}>
          {toast.actionLabel}
        </button>
      ) : (
        <button type="button" className="toast-close" onClick={dismissToast} aria-label="Dismiss">
          <X size={16} />
        </button>
      )}
    </div>
  );
}
