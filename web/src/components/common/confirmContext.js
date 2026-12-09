import { createContext, useContext } from 'react';

export const ConfirmContext = createContext(null);

/**
 * Returns confirm(options), which opens the app's confirmation dialog and
 * resolves to true (confirmed) or false (cancelled).
 *   if (!(await confirm({ title: 'Delete expense?', confirmLabel: 'Delete', danger: true }))) return;
 */
export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ctx.confirm;
}
