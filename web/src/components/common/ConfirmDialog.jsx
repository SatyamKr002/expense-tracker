import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmContext } from './confirmContext';

/** Holds the open confirmation request; wrap the app in it. */
export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const requestRef = useRef(null);

  const settle = useCallback((result) => {
    requestRef.current?.resolve(result);
    requestRef.current = null;
    setRequest(null);
  }, []);

  const confirm = useCallback((options) => {
    // A new request cancels one that is still open.
    requestRef.current?.resolve(false);
    return new Promise((resolve) => {
      requestRef.current = { ...options, resolve };
      setRequest(requestRef.current);
    });
  }, []);

  const value = useMemo(() => ({ confirm, request, settle }), [confirm, request, settle]);

  return <ConfirmContext.Provider value={value}>{children}</ConfirmContext.Provider>;
}

/** Draws the dialog; render it inside the app frame so it covers only the app. */
export function ConfirmDialogHost() {
  const { request, settle } = useContext(ConfirmContext);
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!request) return undefined;
    // Focus Cancel, so pressing Enter by accident never confirms.
    cancelRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') settle(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, settle]);

  if (!request) return null;

  const {
    title,
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    danger = false,
    icon: Icon,
  } = request;

  return (
    <div
      className="modal-overlay confirm-overlay"
      onClick={(e) => e.target === e.currentTarget && settle(false)}
    >
      <div
        className="confirm-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={message ? 'confirm-message' : undefined}
      >
        {Icon && (
          <div className={`confirm-icon ${danger ? 'danger' : ''}`} aria-hidden="true">
            <Icon size={22} />
          </div>
        )}
        <h2 id="confirm-title" className="confirm-title">{title}</h2>
        {message && <p id="confirm-message" className="confirm-message">{message}</p>}
        <div className="confirm-actions">
          <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => settle(false)}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => settle(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
