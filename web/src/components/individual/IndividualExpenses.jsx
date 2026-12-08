import { useState } from 'react';
import { useExpense } from '../../context/useExpense';
import { Plus, Wallet, Trash2, PieChart } from 'lucide-react';
import { formatMoney, parseMoney } from '../../utils/money';
import SmartExpenseInput from '../common/SmartExpenseInput';
import ErrorBanner from '../common/ErrorBanner';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function IndividualExpenses() {
  const {
    individualExpenses,
    addIndividualExpense,
    deleteIndividualExpense,
    unsyncedPersonalCount,
    currency,
  } = useExpense();

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(todayLocal);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const categories = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Other'];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const value = parseMoney(amount);
    if (!description.trim()) return setError('Please enter a description.');
    if (value === null) return setError('Enter a positive amount with at most 2 decimal places.');

    setSaving(true);
    try {
      await addIndividualExpense({
        description: description.trim(),
        amount: value,
        category,
        notes: notes.trim() || null,
        date: date || todayLocal(),
      });
      setDescription('');
      setAmount('');
      setNotes('');
      setDate(todayLocal());
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setError('');
    setDeletingId(id);
    try {
      await deleteIndividualExpense(id);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  // Fill the form from what the user said or typed; returns false if nothing useful came back.
  const applyParsed = (result) => {
    if (result.description) setDescription(result.description);
    if (result.amount) setAmount(String(result.amount));
    if (result.category && categories.includes(result.category)) setCategory(result.category);
    if (result.merchant && result.merchant !== result.description) setNotes(result.merchant);
    if (result.date) setDate(result.date);
    return Boolean(result.amount || result.description);
  };

  const filteredExpenses =
    selectedCategoryFilter === 'All'
      ? individualExpenses
      : individualExpenses.filter((e) => e.category === selectedCategoryFilter);

  const totalIndividualSpend = individualExpenses.reduce((sum, e) => sum + e.amount, 0);

  // Calculate category breakdowns
  const categoryTotals = categories.reduce((acc, cat) => {
    acc[cat] = individualExpenses
      .filter((e) => e.category === cat)
      .reduce((sum, e) => sum + e.amount, 0);
    return acc;
  }, {});

  return (
    <div className="individual-expenses-container">
      {/* Monthly Budget Summary Banner */}
      <div className="balance-summary-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Wallet size={24} color="var(--text-secondary)" />
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700 }}>Personal Expenses</h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Saved to your account, on every device</p>
          </div>
        </div>

        <div style={{ marginTop: '16px' }}>
          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Total spent</span>
          <div style={{ fontSize: '28px', fontWeight: 700, marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
            {formatMoney(currency, totalIndividualSpend)}
          </div>
        </div>
      </div>

      {/* Quick Add Form */}
      <div className="group-card" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Plus size={16} color="var(--primary)" /> Record Personal Expense
        </h3>

        <div style={{ marginTop: '12px' }}>
          <SmartExpenseInput onParsed={applyParsed} />
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '8px', marginBottom: '8px' }}>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Morning Coffee"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
            <input
              type="number"
              step="any"
              className="form-input"
              placeholder={`Amount (${currency})`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
            <select
              className="form-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <input
              type="text"
              className="form-input"
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <input
            type="date"
            className="form-input"
            aria-label="Date"
            value={date}
            max={todayLocal()}
            onChange={(e) => setDate(e.target.value)}
            style={{ marginBottom: '10px' }}
          />

          <ErrorBanner message={error} />

          <button type="submit" className="btn btn-primary btn-block" disabled={saving}>
            {saving ? 'Saving…' : 'Save Personal Expense'}
          </button>
        </form>

        {unsyncedPersonalCount > 0 && (
          <p role="status" style={{ fontSize: '12px', color: 'var(--warning)', marginTop: '10px' }}>
            {unsyncedPersonalCount} older {unsyncedPersonalCount === 1 ? 'entry' : 'entries'} saved in this browser
            could not be moved to your account (invalid data). They are kept in this browser.
          </p>
        )}
      </div>

      {/* Category Breakdown Chips */}
      <h3 style={{ fontSize: '14px', fontWeight: 700, margin: '20px 0 10px 0' }}>
        Spending Categories
      </h3>
      <div className="category-pills">
        <button
          className={`category-pill ${selectedCategoryFilter === 'All' ? 'active' : ''}`}
          onClick={() => setSelectedCategoryFilter('All')}
        >
          All ({individualExpenses.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            className={`category-pill ${selectedCategoryFilter === cat ? 'active' : ''}`}
            onClick={() => setSelectedCategoryFilter(cat)}
          >
            {cat}: {formatMoney(currency, categoryTotals[cat])}
          </button>
        ))}
      </div>

      {/* Expense Log List */}
      <div style={{ marginTop: '16px' }}>
        {filteredExpenses.length === 0 ? (
          <div className="empty-state">
            <PieChart size={40} />
            <h4>No personal expenses found</h4>
            <p style={{ fontSize: '12px', marginTop: '4px' }}>
              Add a personal expense above to track your individual budget.
            </p>
          </div>
        ) : (
          filteredExpenses.map((exp) => (
            <div key={exp.id} className="group-card" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="group-icon" style={{ width: '40px', height: '40px', fontSize: '16px' }}>
                  {exp.category === 'Food'
                    ? '🍔'
                    : exp.category === 'Transport'
                    ? '🚗'
                    : exp.category === 'Shopping'
                    ? '🛍️'
                    : exp.category === 'Bills'
                    ? '⚡'
                    : '🧾'}
                </div>
                <div>
                  <div className="group-name" style={{ fontSize: '14px' }}>{exp.description}</div>
                  <div className="group-meta">
                    {exp.category} • {exp.date} {exp.notes ? `(${exp.notes})` : ''}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {formatMoney(currency, exp.amount)}
                </span>
                <button
                  className="icon-btn"
                  style={{ width: '28px', height: '28px' }}
                  onClick={() => handleDelete(exp.id)}
                  disabled={deletingId === exp.id}
                  title="Delete Expense"
                >
                  <Trash2 size={14} color="var(--text-secondary)" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
