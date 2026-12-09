import { useState } from 'react';
import { useExpense } from '../../context/useExpense';
import { Trash2, PieChart, Utensils, Bus, ShoppingBag, ReceiptText, Tv, Tag } from 'lucide-react';
import { formatMoney, parseMoney } from '../../utils/money';
import SmartExpenseInput from '../common/SmartExpenseInput';
import ErrorBanner from '../common/ErrorBanner';
import { useConfirm } from '../common/confirmContext';

const CATEGORY_ICONS = {
  Food: Utensils,
  Transport: Bus,
  Shopping: ShoppingBag,
  Bills: ReceiptText,
  Entertainment: Tv,
  Other: Tag,
};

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
  const confirm = useConfirm();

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

  const handleDelete = async (exp) => {
    const ok = await confirm({
      title: 'Delete expense?',
      message: `"${exp.description}" will be removed from your personal expenses.`,
      confirmLabel: 'Delete',
      danger: true,
      icon: Trash2,
    });
    if (!ok) return;
    const id = exp.id;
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

  // This month vs last month (dates are local "YYYY-MM-DD" strings)
  const now = new Date();
  const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const thisKey = monthKey(now);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastKey = monthKey(lastMonthDate);
  const monthName = (d) => d.toLocaleString(undefined, { month: 'long' });

  const inMonth = (key) => individualExpenses.filter((e) => String(e.date).slice(0, 7) === key);
  const thisMonth = inMonth(thisKey);
  const thisMonthTotal = thisMonth.reduce((sum, e) => sum + e.amount, 0);
  const lastMonthTotal = inMonth(lastKey).reduce((sum, e) => sum + e.amount, 0);
  const difference = thisMonthTotal - lastMonthTotal;

  let comparison = null;
  if (lastMonthTotal > 0) {
    comparison =
      Math.abs(difference) < 0.005
        ? `Same as ${monthName(lastMonthDate)}`
        : `${formatMoney(currency, Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than ${monthName(lastMonthDate)}`;
  }

  const monthByCategory = categories
    .map((cat) => ({
      cat,
      total: thisMonth.filter((e) => e.category === cat).reduce((sum, e) => sum + e.amount, 0),
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
  const shade = (i) => `var(--shade-${Math.min(i, 5) + 1})`;

  return (
    <div className="individual-expenses-container">
      {/* This month at a glance */}
      <div className="balance-summary-card">
        <div className="summary-label">Spent in {monthName(now)}</div>
        <div className="summary-amount" style={{ margin: '4px 0 2px' }}>
          {formatMoney(currency, thisMonthTotal)}
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', minHeight: '16px' }}>
          {comparison ?? (thisMonth.length === 0 ? 'Nothing recorded this month yet' : '')}
        </div>

        {monthByCategory.length > 0 && (
          <div style={{ marginTop: '14px' }}>
            <div className="category-bar" role="img" aria-label="Spending by category this month">
              {monthByCategory.map((c, i) => (
                <span
                  key={c.cat}
                  style={{ flexGrow: c.total, background: shade(i) }}
                  title={`${c.cat}: ${formatMoney(currency, c.total)}`}
                />
              ))}
            </div>
            <div className="category-legend">
              {monthByCategory.slice(0, 3).map((c, i) => (
                <span key={c.cat}>
                  <i style={{ background: shade(i) }} />
                  {c.cat} {formatMoney(currency, c.total)}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="summary-grid" style={{ marginTop: '14px' }}>
          <div className="summary-grid-item">
            <span>Entries this month</span>
            <strong>{thisMonth.length}</strong>
          </div>
          <div className="summary-grid-item">
            <span>All time</span>
            <strong>{formatMoney(currency, totalIndividualSpend)}</strong>
          </div>
        </div>
      </div>

      {/* Quick Add Form */}
      <div className="group-card" style={{ flexDirection: 'column', alignItems: 'stretch', padding: '18px', borderRadius: 'var(--radius-xl)' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 800, marginBottom: '12px' }}>Add an expense</h2>

        <div>
          <SmartExpenseInput onParsed={applyParsed} />
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '3fr 2fr', gap: '8px', marginBottom: '8px' }}>
            <input
              type="text"
              className="form-input"
              placeholder="What was it?"
              aria-label="Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
            <input
              type="number"
              step="any"
              className="form-input"
              placeholder={`${currency} Amount`}
              aria-label="Amount"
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
            {saving ? 'Saving…' : 'Save expense'}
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
      <div className="section-head" style={{ marginTop: '22px' }}>
        <h2>Your expenses</h2>
      </div>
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
            {cat} · {formatMoney(currency, categoryTotals[cat])}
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
            <ExpenseRow
              key={exp.id}
              exp={exp}
              currency={currency}
              deleting={deletingId === exp.id}
              onDelete={() => handleDelete(exp)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function ExpenseRow({ exp, currency, deleting, onDelete }) {
  const Icon = CATEGORY_ICONS[exp.category] ?? Tag;
  const when = new Date(`${exp.date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <div className="group-card">
      <div className="group-icon">
        <Icon size={20} />
      </div>
      <div className="group-info">
        <div className="group-name">{exp.description}</div>
        <div className="group-meta">
          {exp.category} · {when}
          {exp.notes ? ` · ${exp.notes}` : ''}
        </div>
      </div>
      <span style={{ fontSize: '15px', fontWeight: 800, whiteSpace: 'nowrap' }}>{formatMoney(currency, exp.amount)}</span>
      <button
        className="icon-btn sm"
        onClick={onDelete}
        disabled={deleting}
        title="Delete expense"
        aria-label={`Delete ${exp.description}`}
      >
        <Trash2 size={14} color="var(--text-secondary)" />
      </button>
    </div>
  );
}
