import { useState } from 'react';
import { X, Check, Trash2 } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { formatMoney, parseMoney, roundCents } from '../../utils/money';
import Select from '../common/Select';
import ErrorBanner from '../common/ErrorBanner';
import SmartExpenseInput from '../common/SmartExpenseInput';
import { useConfirm } from '../common/confirmContext';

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

/**
 * Form state for an existing expense. The server keeps only each person's
 * amount, not the percentages or shares typed in, so those open as Exact.
 */
function initialFromExpense(expense, members) {
  const inSplit = new Set(expense.splits.map((s) => s.userId));
  return {
    description: expense.description,
    amountText: String(expense.amount),
    paidByUserId: expense.paidByUserId,
    splitType: expense.splitType === 'Equal' ? 'Equal' : 'Exact',
    excluded: Object.fromEntries(members.map((m) => [m.userId, !inSplit.has(m.userId)])),
    values:
      expense.splitType === 'Equal'
        ? {}
        : Object.fromEntries(expense.splits.map((s) => [s.userId, String(s.amount)])),
  };
}

/** Adds an expense, or edits one when modalData.expense is given. */
export default function AddExpenseModal() {
  const {
    groups,
    selectedGroupId,
    currentUserId,
    currency,
    addExpense,
    updateExpense,
    deleteExpense,
    closeModal,
    modalData,
    getGroupById,
  } = useExpense();
  const confirm = useConfirm();

  const editing = modalData?.expense ?? null;
  const [groupId, setGroupId] = useState(
    editing?.groupId || modalData?.groupId || selectedGroupId || groups[0]?.id || ''
  );
  const [initial] = useState(() =>
    editing
      ? initialFromExpense(editing, getGroupById(groupId)?.members ?? [])
      : { description: '', amountText: '', paidByUserId: currentUserId, splitType: 'Equal', excluded: {}, values: {} }
  );
  const [description, setDescription] = useState(initial.description);
  const [amountText, setAmountText] = useState(initial.amountText);
  const [paidByUserId, setPaidByUserId] = useState(initial.paidByUserId);
  const [splitType, setSplitType] = useState(initial.splitType);
  const [excluded, setExcluded] = useState(initial.excluded); // userId -> true when left out of the split
  const [values, setValues] = useState(initial.values); // userId -> text (amount or percentage)
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const group = groupId ? getGroupById(groupId) : null;
  const members = group?.members ?? [];
  const memberIds = new Set(members.map((m) => m.userId));
  // People in the original split who have since left the group.
  const formerMembers = editing ? editing.splits.filter((s) => !memberIds.has(s.userId)).length : 0;
  const payerLeft = editing && !memberIds.has(paidByUserId);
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

    if (payerLeft) {
      setError('The person who paid has left the group. Choose who paid.');
      return;
    }

    const payload = {
      paidByUserId,
      description: description.trim(),
      amount,
      splitType,
      participants: participantsPayload,
    };

    setBusy(true);
    try {
      if (editing) await updateExpense(groupId, editing.id, payload);
      else await addExpense(groupId, payload);
      closeModal();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Delete expense?',
      message: `"${editing.description}" will be deleted for everyone in this group, and balances will be recalculated.`,
      confirmLabel: 'Delete',
      danger: true,
      icon: Trash2,
    });
    if (!ok) return;

    setError('');
    setBusy(true);
    try {
      await deleteExpense(groupId, editing.id);
      closeModal();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const closeButton = (
    <button className="icon-btn" onClick={closeModal} aria-label="Close" title="Close">
      <X size={18} />
    </button>
  );

  if (groups.length === 0) {
    return (
      <div className="modal-overlay">
        <div className="bottom-sheet">
          <div className="sheet-header">
            <div className="sheet-title">Add expense</div>
            {closeButton}
          </div>
          <div className="empty-state">Create a group first, then add expenses to it.</div>
        </div>
      </div>
    );
  }

  const SPLIT_LABELS = { Equal: 'Equal', Exact: 'Exact', Percentage: 'Percent', Shares: 'Shares' };

  const title = editing ? 'Edit expense' : 'Add expense';
  const addedOn = editing
    ? new Date(editing.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
    : null;

  return (
    <div className="modal-overlay">
      <div className="bottom-sheet" role="dialog" aria-label={title}>
        <div className="sheet-header">
          <div style={{ minWidth: 0 }}>
            <div className="sheet-title">{title}</div>
            {group && (
              <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                {group.name}
                {addedOn && ` · added ${addedOn}`}
              </div>
            )}
          </div>
          {closeButton}
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          {/* Opened from a group, or editing: the group is fixed. Otherwise let the user pick one. */}
          {!editing && !modalData?.groupId && groups.length > 1 && (
            <div className="form-group">
              <label className="form-label" htmlFor="expense-group">
                Group
              </label>
              <Select
                id="expense-group"
                value={groupId}
                onChange={changeGroup}
                options={groups.map((g) => ({ value: g.id, label: g.name }))}
              />
            </div>
          )}

          {groupId && !editing && (
            <SmartExpenseInput
              key={groupId}
              groupId={groupId}
              onParsed={applyParsed}
              placeholder="Rohan paid 1200 for dinner, split with me"
            />
          )}

          <div className="form-group" style={{ textAlign: 'center' }}>
            <label className="form-label" htmlFor="expense-amount" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              Amount ({currency})
            </label>
            <input
              id="expense-amount"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              className="amount-input"
              placeholder="0.00"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="expense-description">
              Description
            </label>
            <input
              id="expense-description"
              type="text"
              className="form-input"
              placeholder="Dinner, rent, flight tickets…"
              value={description}
              maxLength={250}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <div className="form-label" id="paid-by-label">
              Paid by
            </div>
            <div className="category-pills" role="radiogroup" aria-labelledby="paid-by-label">
              {members.map((m) => (
                <button
                  type="button"
                  key={m.userId}
                  role="radio"
                  aria-checked={paidByUserId === m.userId}
                  className={`category-pill ${paidByUserId === m.userId ? 'active' : ''}`}
                  onClick={() => setPaidByUserId(m.userId)}
                >
                  {m.userId === currentUserId ? 'You' : m.name}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <div className="form-label">Split</div>
            <div className="seg" style={{ marginBottom: '10px' }}>
              {SPLIT_TYPES.map((type) => (
                <button
                  type="button"
                  key={type}
                  aria-pressed={splitType === type}
                  className={splitType === type ? 'active' : ''}
                  onClick={() => chooseSplitType(type)}
                >
                  {SPLIT_LABELS[type]}
                </button>
              ))}
            </div>

            {editing && splitType === 'Exact' && (editing.splitType === 'Percentage' || editing.splitType === 'Shares') && (
              <p className="form-note">
                This was split by {editing.splitType === 'Percentage' ? 'percent' : 'shares'}. It opens as exact
                amounts, so you can see what everyone was charged. Pick{' '}
                {editing.splitType === 'Percentage' ? 'Percent' : 'Shares'} again to re-enter them.
              </p>
            )}
            {formerMembers > 0 && (
              <p className="form-note">
                {formerMembers === 1 ? 'One person' : `${formerMembers} people`} in this expense left the group, so
                they'll be taken out of the split when you save.
              </p>
            )}

            <div className="split-rows">
              {members.map((m) => {
                const included = !excluded[m.userId];
                const equalIndex = participants.findIndex((p) => p.userId === m.userId);

                return (
                  <div key={m.userId} className="split-row">
                    <label>
                      <input
                        type="checkbox"
                        checked={included}
                        onChange={() => setExcluded((prev) => ({ ...prev, [m.userId]: included }))}
                      />
                      {m.userId === currentUserId ? 'You' : m.name}
                    </label>

                    {!included ? (
                      <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>not included</span>
                    ) : splitType === 'Equal' ? (
                      <span style={{ fontSize: '14px', fontWeight: 800 }}>
                        {formatMoney(currency, equalShares[equalIndex] ?? 0)}
                      </span>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {splitType === 'Exact' && <span style={{ fontSize: '13px' }}>{currency}</span>}
                        <input
                          type="number"
                          step={splitType === 'Exact' ? '0.01' : 'any'}
                          min="0"
                          inputMode="decimal"
                          className="form-input"
                          aria-label={`${m.name} ${splitType === 'Exact' ? 'amount' : splitType === 'Shares' ? 'shares' : 'percent'}`}
                          value={values[m.userId] ?? ''}
                          onChange={(e) => setValues((prev) => ({ ...prev, [m.userId]: e.target.value }))}
                        />
                        {splitType === 'Percentage' && <span style={{ fontSize: '13px', fontWeight: 700 }}>%</span>}
                        {splitType === 'Shares' && (
                          <span style={{ fontSize: '13px', minWidth: '64px', textAlign: 'right', fontWeight: 800 }}>
                            {shareAmounts[equalIndex] == null ? '—' : formatMoney(currency, shareAmounts[equalIndex])}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {splitType !== 'Equal' && (
              <div className="form-hint" style={{ textAlign: 'right' }}>
                {splitType === 'Exact'
                  ? `Entered ${formatMoney(currency, enteredTotal)} of ${formatMoney(currency, amount || 0)}`
                  : splitType === 'Shares'
                    ? `${enteredTotal} shares in total`
                    : `Total ${enteredTotal}% of 100%`}
              </div>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ height: '52px' }} disabled={busy}>
            <Check size={18} /> {busy ? 'Saving…' : editing ? 'Save changes' : 'Save expense'}
          </button>
          {editing && (
            <button type="button" className="btn-link-danger" onClick={handleDelete} disabled={busy}>
              <Trash2 size={15} /> Delete expense
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
