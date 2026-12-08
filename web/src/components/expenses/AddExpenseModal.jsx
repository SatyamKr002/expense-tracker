import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney, parseMoney, roundCents } from '../../utils/money';
import ErrorBanner from '../common/ErrorBanner';
import SmartExpenseInput from '../common/SmartExpenseInput';

const SPLIT_TYPES = ['Equal', 'Exact', 'Percentage', 'Shares'];
const MAX_SHARES = 1000;

/** Mirrors the server's equal split so the preview matches what gets saved. */
function previewEqualShares(amount, count) {
  if (!amount || !count) return [];
  const cents = Math.round(amount * 100);
  const base = Math.floor(cents / count);
  const leftover = cents - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i < leftover ? 1 : 0)) / 100);
}

/**
 * Mirrors the server's shares split (largest remainder): everyone gets their
 * amount rounded down to the cent, spare cents go to the largest fractions.
 */
function previewShareAmounts(amount, weights) {
  const total = weights.reduce((sum, w) => sum + w, 0);
  if (!amount || !total || weights.some((w) => !(w > 0))) return weights.map(() => null);
  const cents = Math.round(amount * 100);
  const parts = weights.map((w, index) => {
    const exact = (cents * w) / total;
    const floor = Math.floor(exact + 1e-9);
    return { index, floor, remainder: exact - floor };
  });
  let leftover = cents - parts.reduce((sum, p) => sum + p.floor, 0);
  [...parts]
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .forEach((p) => {
      if (leftover > 0) {
        p.floor += 1;
        leftover -= 1;
      }
    });
  return parts.map((p) => p.floor / 100);
}

export default function AddExpenseModal() {
  const {
    groups,
    selectedGroupId,
    currentUserId,
    currency,
    addExpense,
    closeModal,
    modalData,
    getGroupById,
  } = useExpense();

  const [groupId, setGroupId] = useState(modalData?.groupId || selectedGroupId || groups[0]?.id || '');
  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [paidByUserId, setPaidByUserId] = useState(currentUserId);
  const [splitType, setSplitType] = useState('Equal');
  const [excluded, setExcluded] = useState({}); // userId -> true when left out of the split
  const [values, setValues] = useState({}); // userId -> text (amount or percentage)
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const group = groupId ? getGroupById(groupId) : null;
  const members = group?.members ?? [];
  const participants = members.filter((m) => !excluded[m.userId]);
  const amount = parseMoney(amountText);

  const equalShares = previewEqualShares(amount, participants.length);
  const enteredTotal = roundCents(
    participants.reduce((sum, m) => sum + (Number(values[m.userId]) || 0), 0)
  );
  const shareAmounts =
    splitType === 'Shares'
      ? previewShareAmounts(amount, participants.map((m) => Number(values[m.userId])))
      : [];

  const chooseSplitType = (type) => {
    setSplitType(type);
    // Shares start at 1 each, which is an equal split until someone changes it.
    setValues(type === 'Shares' ? Object.fromEntries(members.map((m) => [m.userId, '1'])) : {});
  };

  const changeGroup = (id) => {
    setGroupId(id);
    setExcluded({});
    setValues({});
    // Other split types need per-member values for the new group's members.
    setSplitType('Equal');
    setPaidByUserId(currentUserId);
  };

  // Fill the form from what the user said or typed; returns false if nothing useful came back.
  const applyParsed = (result) => {
    if (result.description) {
      const withMerchant =
        result.merchant && !result.description.toLowerCase().includes(result.merchant.toLowerCase())
          ? `${result.description} at ${result.merchant}`
          : result.description;
      setDescription(withMerchant.slice(0, 250));
    }
    if (result.amount) setAmountText(String(result.amount));

    const memberIds = new Set(members.map((m) => m.userId));
    if (result.paidByUserId && memberIds.has(result.paidByUserId)) setPaidByUserId(result.paidByUserId);

    const splitWith = (result.splitWithUserIds || []).filter((id) => memberIds.has(id));
    if (splitWith.length > 0) {
      setExcluded(Object.fromEntries(members.map((m) => [m.userId, !splitWith.includes(m.userId)])));
      setValues(splitType === 'Shares' ? Object.fromEntries(members.map((m) => [m.userId, '1'])) : {});
    }

    return Boolean(result.amount || result.description);
  };

  const buildPayload = () => {
    if (!description.trim()) throw new Error('Please enter a description.');
    if (amount === null) throw new Error('Enter a positive amount with at most 2 decimal places.');
    if (participants.length === 0) throw new Error('Select at least one person to split with.');

    if (splitType === 'Equal') {
      return participants.map((m) => ({ userId: m.userId }));
    }

    const parsed = participants.map((m) => {
      const text = String(values[m.userId] ?? '').trim();
      const value = text === '' ? NaN : Number(text);
      if (Number.isNaN(value) || value < 0) {
        const what = { Exact: 'amount', Percentage: 'percentage', Shares: 'number of shares' }[splitType];
        throw new Error(`Enter a valid ${what} for ${m.name}.`);
      }
      return { userId: m.userId, value };
    });

    if (splitType === 'Exact') {
      if (parsed.some((p) => roundCents(p.value) !== p.value)) {
        throw new Error('Split amounts can have at most 2 decimal places.');
      }
      if (enteredTotal !== amount) {
        throw new Error(
          `Split amounts add up to ${formatMoney(currency, enteredTotal)}, but the expense is ${formatMoney(currency, amount)}.`
        );
      }
    } else if (splitType === 'Shares') {
      const bad = parsed.find((p) => p.value <= 0 || p.value > MAX_SHARES || roundCents(p.value) !== p.value);
      if (bad) {
        const name = participants.find((m) => m.userId === bad.userId)?.name;
        throw new Error(`Shares for ${name} must be more than 0 and at most ${MAX_SHARES}, with up to 2 decimals.`);
      }
    } else if (Math.abs(enteredTotal - 100) > 0.0001) {
      throw new Error(`Percentages add up to ${enteredTotal}%, they must total 100%.`);
    }

    return parsed;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    let participantsPayload;
    try {
      participantsPayload = buildPayload();
    } catch (err) {
      setError(err.message);
      return;
    }

    setBusy(true);
    try {
      await addExpense(groupId, {
        paidByUserId,
        description: description.trim(),
        amount,
        splitType,
        participants: participantsPayload,
      });
      closeModal();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (groups.length === 0) {
    return (
      <div className="modal-overlay">
        <div className="bottom-sheet">
          <div className="sheet-header">
            <div className="sheet-title">Add Group Expense</div>
            <button className="icon-btn" onClick={closeModal}>
              <X size={18} />
            </button>
          </div>
          <div className="empty-state">Create a group first, then add expenses to it.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="bottom-sheet">
        <div className="sheet-header">
          <div className="sheet-title">Add Group Expense</div>
          <button className="icon-btn" onClick={closeModal}>
            <X size={18} />
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Group</label>
            <select className="form-select" value={groupId} onChange={(e) => changeGroup(e.target.value)} required>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          {groupId && (
            <SmartExpenseInput
              key={groupId}
              groupId={groupId}
              onParsed={applyParsed}
              placeholder="e.g. Bob paid 1200 for dinner, split with Carol"
            />
          )}

          <div className="form-group">
            <label className="form-label">Description</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Dinner, Rent, Flight tickets"
              value={description}
              maxLength={250}
              onChange={(e) => setDescription(e.target.value)}
              required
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
              style={{ fontSize: '20px', fontWeight: 700 }}
              placeholder="0.00"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Paid by</label>
            <select className="form-select" value={paidByUserId} onChange={(e) => setPaidByUserId(e.target.value)}>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name} {m.userId === currentUserId ? '(You)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Split</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              {SPLIT_TYPES.map((type) => (
                <button
                  type="button"
                  key={type}
                  className={`category-pill ${splitType === type ? 'active' : ''}`}
                  onClick={() => chooseSplitType(type)}
                  style={{ flex: 1, textAlign: 'center', padding: '6px 4px' }}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div
            className="form-group"
            style={{ backgroundColor: 'var(--bg-app)', padding: '12px', borderRadius: 'var(--radius-md)' }}
          >
            <label className="form-label" style={{ marginBottom: '10px' }}>
              Who is this for?
            </label>
            {members.map((m) => {
              const included = !excluded[m.userId];
              const equalIndex = participants.findIndex((p) => p.userId === m.userId);

              return (
                <div
                  key={m.userId}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={() => setExcluded((prev) => ({ ...prev, [m.userId]: included }))}
                    />
                    {m.name}
                  </label>

                  {!included ? (
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>not included</span>
                  ) : splitType === 'Equal' ? (
                    <span style={{ fontSize: '13px', fontWeight: 700 }}>
                      {formatMoney(currency, equalShares[equalIndex] ?? 0)}
                    </span>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      {splitType === 'Exact' && <span style={{ fontSize: '13px' }}>{currency}</span>}
                      <input
                        type="number"
                        step={splitType === 'Exact' ? '0.01' : 'any'}
                        min="0"
                        inputMode="decimal"
                        className="form-input"
                        style={{ width: '90px', padding: '4px 8px', fontSize: '13px', textAlign: 'right' }}
                        value={values[m.userId] ?? ''}
                        onChange={(e) => setValues((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                      />
                      {splitType === 'Percentage' && <span style={{ fontSize: '13px', fontWeight: 700 }}>%</span>}
                      {splitType === 'Shares' && (
                        <span style={{ fontSize: '12px', minWidth: '64px', textAlign: 'right', fontWeight: 700 }}>
                          {shareAmounts[equalIndex] == null ? '—' : formatMoney(currency, shareAmounts[equalIndex])}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {splitType !== 'Equal' && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'right' }}>
                {splitType === 'Exact'
                  ? `Entered ${formatMoney(currency, enteredTotal)} of ${formatMoney(currency, amount || 0)}`
                  : splitType === 'Shares'
                    ? `${enteredTotal} shares in total`
                    : `Total ${enteredTotal}% of 100%`}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: '20px' }} disabled={busy}>
            <Check size={18} /> {busy ? 'Saving…' : 'Save Expense'}
          </button>
        </form>
      </div>
    </div>
  );
}
