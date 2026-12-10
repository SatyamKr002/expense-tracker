import { useState } from 'react';
import { X, Check, Trash2 } from 'lucide-react';
import { useExpense } from '../../context/useExpense';
import { parseMoney } from '../../utils/money';
import { CATEGORY_OPTIONS, todayLocal } from '../../utils/categories';
import ErrorBanner from '../common/ErrorBanner';
import Select from '../common/Select';
import DatePicker from '../common/DatePicker';
import { useConfirm } from '../common/confirmContext';

/** Bottom sheet to change or delete one personal expense (modalData.expense). */
export default function EditPersonalExpenseModal() {
  const { modalData, closeModal, currency, updateIndividualExpense, deleteIndividualExpense } = useExpense();
  const confirm = useConfirm();
  const expense = modalData.expense;

  const [description, setDescription] = useState(expense.description);
  const [amountText, setAmountText] = useState(String(expense.amount));
  const [category, setCategory] = useState(expense.category);
  const [notes, setNotes] = useState(expense.notes ?? '');
  const [date, setDate] = useState(String(expense.date).slice(0, 10));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const added = new Date(expense.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amount = parseMoney(amountText);
    if (!description.trim()) return setError('Please enter a description.');
    if (amount === null) return setError('Enter a positive amount with at most 2 decimal places.');

    setBusy(true);
    try {
      await updateIndividualExpense(expense.id, {
        description: description.trim(),
        amount,
        category,
        notes: notes.trim() || null,
        date,
      });
      closeModal();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    const ok = await confirm({
      title: 'Delete expense?',
      message: `"${expense.description}" will be removed from your personal expenses.`,
      confirmLabel: 'Delete',
      danger: true,
      icon: Trash2,
    });
    if (!ok) return;

    setError('');
    setBusy(true);
    try {
      await deleteIndividualExpense(expense.id);
      closeModal();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="bottom-sheet" role="dialog" aria-label="Edit expense">
        <div className="sheet-header">
          <div style={{ minWidth: 0 }}>
            <div className="sheet-title">Edit expense</div>
            <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Personal · added {added}</div>
          </div>
          <button className="icon-btn" onClick={closeModal} aria-label="Close" title="Close">
            <X size={18} />
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit}>
          <div className="form-group" style={{ textAlign: 'center' }}>
            <label className="form-label" htmlFor="personal-amount" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              Amount ({currency})
            </label>
            <input
              id="personal-amount"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              className="amount-input"
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="personal-description">
              Description
            </label>
            <input
              id="personal-description"
              type="text"
              className="form-input"
              value={description}
              maxLength={250}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <div className="form-group">
              <label className="form-label" htmlFor="personal-category">
                Category
              </label>
              <Select id="personal-category" value={category} onChange={setCategory} options={CATEGORY_OPTIONS} />
            </div>
            <div className="form-group">
              <div className="form-label">Date</div>
              <DatePicker ariaLabel="Date" value={date} max={todayLocal()} onChange={setDate} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="personal-notes">
              Notes
            </label>
            <input
              id="personal-notes"
              type="text"
              className="form-input"
              placeholder="Optional"
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" style={{ height: '52px' }} disabled={busy}>
            <Check size={18} /> {busy ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" className="btn-link-danger" onClick={handleDelete} disabled={busy}>
            <Trash2 size={15} /> Delete expense
          </button>
        </form>
      </div>
    </div>
  );
}
