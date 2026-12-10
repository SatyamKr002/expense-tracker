import { useState } from 'react';
import { X, Check } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useExpense } from '../../context/useExpense';
import { formatMoney, parseMoney } from '../../utils/money';
import ErrorBanner from '../common/ErrorBanner';
import Select from '../common/Select';

export default function SettleUpModal() {
  const {
    groups,
    selectedGroupId,
    currentUserId,
    currency,
    addSettlement,
    deleteSettlement,
    showToast,
    closeModal,
    modalData,
    getGroupById,
    getGroupBalances,
    getGroupDebts,
    getUserById,
  } = useExpense();

  const initialGroupId = modalData?.groupId || selectedGroupId || groups[0]?.id || '';

  // Default to the first suggested transfer that involves the current user.
  const suggest = (groupId) => {
    const debts = groupId ? getGroupDebts(groupId) : [];
    return debts.find((d) => d.from === currentUserId || d.to === currentUserId) || debts[0] || null;
  };

  const initial = modalData?.paidByUserId
    ? { from: modalData.paidByUserId, to: modalData.paidToUserId, amount: modalData.amount }
    : suggest(initialGroupId);

  const [groupId, setGroupId] = useState(initialGroupId);
  const [paidByUserId, setPaidByUserId] = useState(initial?.from || '');
  const [paidToUserId, setPaidToUserId] = useState(initial?.to || '');
  const [amountText, setAmountText] = useState(initial?.amount ? String(initial.amount) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const group = groupId ? getGroupById(groupId) : null;
  const members = group?.members ?? [];
  const balances = groupId ? getGroupBalances(groupId) : {};

  // Only people who owe money can pay, and only people who are owed can receive.
  const debtors = members.filter((m) => (balances[m.userId] || 0) < 0);
  const creditors = members.filter((m) => (balances[m.userId] || 0) > 0);

  const maxAmount =
    paidByUserId && paidToUserId
      ? Math.min(-(balances[paidByUserId] || 0), balances[paidToUserId] || 0)
      : 0;

  const changeGroup = (id) => {
    const s = suggest(id);
    setGroupId(id);
    setPaidByUserId(s?.from || '');
    setPaidToUserId(s?.to || '');
    setAmountText(s?.amount ? String(s.amount) : '');
  };

  const label = (userId) => {
    const u = getUserById(userId);
    return `${u.name}${userId === currentUserId ? ' (You)' : ''}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!paidByUserId || !paidToUserId) {
      setError('Choose who paid and who received the money.');
      return;
    }

    const amount = parseMoney(amountText);
    if (amount === null) {
      setError('Enter a positive amount with at most 2 decimal places.');
      return;
    }

    setBusy(true);
    try {
      const created = await addSettlement(groupId, { paidByUserId, paidToUserId, amount });
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
      closeModal();
      showToast({
        message: `Payment of ${formatMoney(currency, amount)} recorded`,
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await deleteSettlement(groupId, created.id);
            showToast({ message: 'Payment removed', duration: 3000 });
          } catch (err) {
            showToast({ message: `Couldn't undo: ${err.message}`, duration: 5000 });
          }
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="bottom-sheet">
        <div className="sheet-header">
          <div className="sheet-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            Settle up
          </div>
          <button className="icon-btn" onClick={closeModal} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <ErrorBanner message={error} />

        {groups.length === 0 ? (
          <div className="empty-state">You are not in any groups yet.</div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="settle-group">Group</label>
              <Select
                id="settle-group"
                value={groupId}
                onChange={changeGroup}
                options={groups.map((g) => ({ value: g.id, label: g.name }))}
              />
            </div>

            {debtors.length === 0 ? (
              <div className="empty-state">Everyone in this group is settled up. 🎉</div>
            ) : (
              <>
                <div className="form-group">
                  <label className="form-label" htmlFor="settle-from">Who paid?</label>
                  <Select
                    id="settle-from"
                    placeholder="Select payer"
                    value={paidByUserId}
                    onChange={setPaidByUserId}
                    options={debtors.map((m) => ({
                      value: m.userId,
                      label: `${label(m.userId)} — owes ${formatMoney(currency, balances[m.userId])}`,
                    }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="settle-to">Who received the money?</label>
                  <Select
                    id="settle-to"
                    placeholder="Select receiver"
                    value={paidToUserId}
                    onChange={setPaidToUserId}
                    options={creditors.map((m) => ({
                      value: m.userId,
                      label: `${label(m.userId)} — is owed ${formatMoney(currency, balances[m.userId])}`,
                    }))}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Amount ({currency})</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    inputMode="decimal"
                    className="form-input"
                    style={{ fontSize: '22px', fontWeight: 700 }}
                    placeholder="0.00"
                    value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    required
                  />
                  {maxAmount > 0 && (
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                      Up to {formatMoney(currency, maxAmount)}{' '}
                      <button
                        type="button"
                        onClick={() => setAmountText(String(maxAmount))}
                        style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '11px' }}
                      >
                        use full amount
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary btn-block"
                  style={{ marginTop: '20px', padding: '12px' }}
                  disabled={busy}
                >
                  <Check size={18} /> {busy ? 'Saving…' : 'Record payment'}
                </button>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
