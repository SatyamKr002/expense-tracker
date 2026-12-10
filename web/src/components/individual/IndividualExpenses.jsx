import { useEffect, useRef, useState } from 'react';
import { useExpense } from '../../context/useExpense';
import { PieChart, ChevronRight, ChevronLeft, Search } from 'lucide-react';
import { formatMoney, formatMoneyCompact, parseMoney } from '../../utils/money';
import { CATEGORIES, CATEGORY_OPTIONS, categoryIcon, todayLocal } from '../../utils/categories';
import { MIN_MONTH, addMonths, currentMonth, monthLong, monthName, monthShort } from '../../utils/months';
import { fetchPersonalExpensesApi, fetchPersonalSummaryApi } from '../../services/api';
import SmartExpenseInput from '../common/SmartExpenseInput';
import ErrorBanner from '../common/ErrorBanner';
import Select from '../common/Select';
import DatePicker from '../common/DatePicker';
import InfiniteScroll from '../common/InfiniteScroll';

const PAGE_SIZE = 20;
const CHART_MONTHS = 6;

export default function IndividualExpenses() {
  const { addIndividualExpense, unsyncedPersonalCount, currency, openModal, personalVersion } = useExpense();

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(todayLocal);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [month, setMonth] = useState(currentMonth);
  const [chartEnd, setChartEnd] = useState(currentMonth);
  const [summary, setSummary] = useState(null);
  const [chart, setChart] = useState(null);

  const [filterCategory, setFilterCategory] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [list, setList] = useState({ items: [], totalCount: 0, loading: true });
  const [listError, setListError] = useState('');
  const listRequest = useRef(0);

  const categories = CATEGORIES;

  const selectMonth = (next) => {
    const latest = currentMonth();
    const m = next > latest ? latest : next < MIN_MONTH ? MIN_MONTH : next;
    setMonth(m);
    if (m > chartEnd || m <= addMonths(chartEnd, -CHART_MONTHS)) setChartEnd(m);
  };

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(t);
  }, [searchText]);

  useEffect(() => {
    let stale = false;
    Promise.all([
      fetchPersonalSummaryApi(month, CHART_MONTHS),
      chartEnd === month ? null : fetchPersonalSummaryApi(chartEnd, CHART_MONTHS),
    ])
      .then(([forMonth, forChart]) => {
        if (stale) return;
        setSummary(forMonth);
        setChart((forChart ?? forMonth).monthly);
      })
      .catch((err) => !stale && setListError(err.message));
    return () => {
      stale = true;
    };
  }, [month, chartEnd, personalVersion]);

  useEffect(() => {
    const id = ++listRequest.current;
    setList((prev) => ({ ...prev, loading: true }));
    setListError('');
    fetchPersonalExpensesApi({
      page: 1,
      pageSize: PAGE_SIZE,
      month,
      category: filterCategory === 'All' ? undefined : filterCategory,
      search: search || undefined,
    })
      .then((res) => id === listRequest.current && setList({ items: res.items, totalCount: res.totalCount, loading: false }))
      .catch((err) => {
        if (id !== listRequest.current) return;
        setListError(err.message);
        setList((prev) => ({ ...prev, loading: false }));
      });
  }, [month, filterCategory, search, personalVersion]);

  const loadMore = async () => {
    const id = listRequest.current;
    const res = await fetchPersonalExpensesApi({
      page: Math.floor(list.items.length / PAGE_SIZE) + 1,
      pageSize: PAGE_SIZE,
      month,
      category: filterCategory === 'All' ? undefined : filterCategory,
      search: search || undefined,
    });
    if (id !== listRequest.current) return;
    setList((prev) => {
      const seen = new Set(prev.items.map((e) => e.id));
      return {
        items: [...prev.items, ...res.items.filter((e) => !seen.has(e.id))],
        totalCount: res.totalCount,
        loading: false,
      };
    });
  };

  const pills = [...(summary?.byCategory ?? [])];
  if (filterCategory !== 'All' && !pills.some((c) => c.category === filterCategory)) {
    pills.push({ category: filterCategory, total: 0 });
  }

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
      selectMonth(String(date || todayLocal()).slice(0, 7));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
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

  return (
    <div className="individual-expenses-container">
      <MonthSummary
        month={month}
        onMonth={selectMonth}
        summary={summary}
        chart={chart}
        currency={currency}
      />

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
            <Select
              ariaLabel="Category"
              value={category}
              onChange={setCategory}
              options={CATEGORY_OPTIONS}
            />
            <input
              type="text"
              className="form-input"
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ marginBottom: '10px' }}>
            <DatePicker ariaLabel="Date" value={date} max={todayLocal()} onChange={setDate} />
          </div>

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

      <div className="section-head" style={{ marginTop: '22px', alignItems: 'baseline' }}>
        <h2>{monthName(month)} expenses</h2>
        <span className="muted-small">
          {list.totalCount} {list.totalCount === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      <div className="search-field">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          className="form-input"
          placeholder="Search description or notes"
          aria-label="Search expenses"
          value={searchText}
          maxLength={100}
          onChange={(e) => setSearchText(e.target.value)}
        />
      </div>

      <div className="category-pills" style={{ marginTop: '10px' }} role="group" aria-label="Filter by category">
        <button
          className={`category-pill ${filterCategory === 'All' ? 'active' : ''}`}
          aria-pressed={filterCategory === 'All'}
          onClick={() => setFilterCategory('All')}
        >
          All · {summary?.count ?? 0}
        </button>
        {pills.map((c) => (
          <button
            key={c.category}
            className={`category-pill ${filterCategory === c.category ? 'active' : ''}`}
            aria-pressed={filterCategory === c.category}
            onClick={() => setFilterCategory(c.category)}
          >
            {c.category} · {formatMoney(currency, c.total)}
          </button>
        ))}
      </div>

      <ErrorBanner message={listError} />

      <div style={{ marginTop: '12px' }} aria-busy={list.loading}>
        {list.items.length === 0 && !list.loading ? (
          <div className="empty-state">
            <PieChart size={40} />
            <h4>{search || filterCategory !== 'All' ? 'No matching expenses' : `Nothing recorded in ${monthName(month)}`}</h4>
            <p style={{ fontSize: '12px', marginTop: '4px' }}>
              {search || filterCategory !== 'All'
                ? 'Try another search or category.'
                : 'Add a personal expense above to track your own spending.'}
            </p>
          </div>
        ) : (
          list.items.map((exp) => (
            <ExpenseRow
              key={exp.id}
              exp={exp}
              currency={currency}
              onOpen={() => openModal('editPersonal', { expense: exp })}
            />
          ))
        )}
      </div>

      {list.items.length > 0 && !list.loading && (
        <InfiniteScroll shown={list.items.length} total={list.totalCount} onLoadMore={loadMore} />
      )}
    </div>
  );
}

function MonthSummary({ month, onMonth, summary, chart, currency }) {
  const latest = currentMonth();
  const prevMonth = addMonths(month, -1);
  const total = summary?.total ?? 0;
  const prevTotal = summary?.previousMonthTotal ?? 0;
  const diff = total - prevTotal;

  let comparison = '';
  if (summary) {
    if (prevTotal > 0) {
      comparison =
        Math.abs(diff) < 0.005
          ? `Same as ${monthName(prevMonth)}`
          : `${formatMoney(currency, Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than ${monthName(prevMonth)}`;
    } else if (summary.count === 0) {
      comparison = month === latest ? 'Nothing recorded this month yet' : `Nothing recorded in ${monthName(month)}`;
    }
  }

  const byCategory = summary?.byCategory ?? [];
  const shade = (i) => `var(--shade-${Math.min(i, 5) + 1})`;

  return (
    <div className="balance-summary-card month-card">
      <div className="month-head">
        <button
          type="button"
          className="month-nav"
          aria-label="Previous month"
          disabled={month <= MIN_MONTH}
          onClick={() => onMonth(prevMonth)}
        >
          <ChevronLeft size={16} />
        </button>
        <div style={{ textAlign: 'center', minWidth: 0 }}>
          <div className="summary-label" aria-live="polite">Spent in {monthLong(month)}</div>
          <div className="summary-amount" style={{ margin: '2px 0' }}>{formatMoney(currency, total)}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', minHeight: '16px' }}>{comparison}</div>
        </div>
        <button
          type="button"
          className="month-nav"
          aria-label="Next month"
          disabled={month >= latest}
          onClick={() => onMonth(addMonths(month, 1))}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {chart && <MonthChart bars={chart} selected={month} onSelect={onMonth} currency={currency} />}

      {byCategory.length > 0 && (
        <div style={{ marginTop: '14px' }}>
          <div className="category-bar" role="img" aria-label={`Spending by category in ${monthName(month)}`}>
            {byCategory.map((c, i) => (
              <span
                key={c.category}
                style={{ flexGrow: c.total, background: shade(i) }}
                title={`${c.category}: ${formatMoney(currency, c.total)}`}
              />
            ))}
          </div>
          <div className="category-legend">
            {byCategory.slice(0, 3).map((c, i) => (
              <span key={c.category}>
                <i style={{ background: shade(i) }} />
                {c.category} {formatMoney(currency, c.total)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function MonthChart({ bars, selected, onSelect, currency }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...bars.map((b) => b.total), 0);
  const MAX_H = 72;
  const latest = currentMonth();

  return (
    <div className="month-chart" onMouseLeave={() => setHover(null)}>
      <div className="month-bars">
        {bars.map((b, i) => {
          const on = b.month === selected;
          const h = max > 0 ? Math.max(b.total > 0 ? 3 : 0, Math.round((b.total / max) * MAX_H)) : 0;
          const future = b.month > latest;
          return (
            <button
              key={b.month}
              type="button"
              className={`month-bar ${on ? 'on' : ''}`}
              aria-label={`${monthLong(b.month)}: ${formatMoney(currency, b.total)}`}
              aria-pressed={on}
              disabled={future}
              onClick={() => onSelect(b.month)}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
            >
              {on && <b className="month-bar-label">{formatMoneyCompact(currency, b.total)}</b>}
              <i style={{ height: `${h}px` }} />
            </button>
          );
        })}
        {hover !== null && bars[hover] && bars[hover].month !== selected && (
          <div
            className="chart-tip"
            role="tooltip"
            style={{ left: `${((hover + 0.5) / bars.length) * 100}%` }}
          >
            <span>{monthLong(bars[hover].month)}</span>
            <strong>{formatMoney(currency, bars[hover].total)}</strong>
          </div>
        )}
      </div>
      <div className="month-labels" aria-hidden="true">
        {bars.map((b) => (
          <span key={b.month} className={b.month === selected ? 'on' : ''}>
            {monthShort(b.month)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** The whole row is a button that opens the edit sheet (delete lives there too). */
function ExpenseRow({ exp, currency, onOpen }) {
  const Icon = categoryIcon(exp.category);
  const when = new Date(`${exp.date}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  return (
    <button type="button" className="group-card clickable row-btn" onClick={onOpen} aria-label={`Edit ${exp.description}, ${formatMoney(currency, exp.amount)}`}>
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
      <ChevronRight size={18} className="row-chevron" aria-hidden="true" />
    </button>
  );
}
