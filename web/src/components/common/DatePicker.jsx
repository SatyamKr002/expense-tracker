import { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import Select from './Select';
import { usePopover } from './usePopover';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

// Dates are local calendar days written as yyyy-MM-dd; never go through UTC.
const parse = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toYmd = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
const todayYmd = () => toYmd(new Date());
const label = (ymd) =>
  parse(ymd).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** App-styled date field with a month calendar. value and max are yyyy-MM-dd. */
export default function DatePicker({ value, onChange, max, ariaLabel = 'Date', yearsBack = 10 }) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => parse(value)); // any day in the month on screen
  const [focus, setFocus] = useState(value); // day that has keyboard focus
  const wrapRef = useRef(null);
  const popRef = useRef(null);
  const gridRef = useRef(null);
  const triggerRef = useRef(null);
  const up = usePopover(open, setOpen, wrapRef, popRef);

  const today = todayYmd();
  const maxDate = max ? parse(max) : null;
  const isDisabled = (ymd) => Boolean(max) && ymd > max;

  const openPicker = () => {
    setView(parse(value));
    setFocus(value);
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  const pick = (ymd) => {
    if (isDisabled(ymd)) return;
    onChange(ymd);
    close();
  };

  // Move keyboard focus to the focused day whenever it changes.
  useEffect(() => {
    if (!open) return;
    gridRef.current?.querySelector(`[data-day="${focus}"]`)?.focus();
  }, [open, focus, view]);

  const year = view.getFullYear();
  const month = view.getMonth();
  const first = new Date(year, month, 1);
  const start = addDays(first, -first.getDay());
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((first.getDay() + daysInMonth) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  const atMaxMonth = maxDate && year === maxDate.getFullYear() && month === maxDate.getMonth();
  const maxYear = maxDate ? maxDate.getFullYear() : new Date().getFullYear() + 1;
  const years = Array.from({ length: yearsBack + 1 }, (_, i) => maxYear - yearsBack + i);

  const showMonth = (y, m) => {
    let next = new Date(y, m, 1);
    if (maxDate && next > maxDate) next = new Date(maxDate.getFullYear(), maxDate.getMonth(), 1);
    setView(next);
    // Keep focus on the same day number where possible, but never past max.
    const day = Math.min(parse(focus).getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate());
    let f = toYmd(new Date(next.getFullYear(), next.getMonth(), day));
    if (max && f > max) f = max;
    setFocus(f);
  };

  const moveFocus = (n) => {
    let next = toYmd(addDays(parse(focus), n));
    if (max && next > max) next = max;
    const d = parse(next);
    if (d.getMonth() !== month || d.getFullYear() !== year) setView(new Date(d.getFullYear(), d.getMonth(), 1));
    setFocus(next);
  };

  const onGridKey = (e) => {
    const keys = {
      ArrowLeft: () => moveFocus(-1),
      ArrowRight: () => moveFocus(1),
      ArrowUp: () => moveFocus(-7),
      ArrowDown: () => moveFocus(7),
      PageUp: () => showMonth(year, month - 1),
      PageDown: () => showMonth(year, month + 1),
      Enter: () => pick(focus),
      ' ': () => pick(focus),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    }
  };

  const onPopKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  return (
    <div ref={wrapRef} className="select select-md datepicker">
      <button
        ref={triggerRef}
        type="button"
        className="select-trigger"
        aria-label={`${ariaLabel}: ${label(value)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close(false) : openPicker())}
      >
        <Calendar size={18} className="select-lead" aria-hidden="true" />
        <span className="select-value">{label(value)}</span>
        <ChevronDown size={16} className="select-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div
          ref={popRef}
          role="dialog"
          aria-label="Choose date"
          className={`select-menu datepicker-pop ${up ? 'up' : ''}`}
          onKeyDown={onPopKey}
        >
          <div className="dp-head">
            <button
              type="button"
              className="dp-nav"
              aria-label="Previous month"
              onClick={() => showMonth(year, month - 1)}
              disabled={year === years[0] && month === 0}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="dp-selects">
              <Select
                size="sm"
                ariaLabel="Month"
                value={month}
                onChange={(m) => showMonth(year, m)}
                options={MONTHS.map((name, i) => ({
                  value: i,
                  label: name,
                  disabled: Boolean(maxDate) && year === maxDate.getFullYear() && i > maxDate.getMonth(),
                }))}
              />
              <Select
                size="sm"
                ariaLabel="Year"
                value={year}
                onChange={(y) => showMonth(y, month)}
                options={years.map((y) => ({ value: y, label: String(y) }))}
              />
            </div>
            <button
              type="button"
              className="dp-nav"
              aria-label="Next month"
              onClick={() => showMonth(year, month + 1)}
              disabled={Boolean(atMaxMonth)}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="dp-week" aria-hidden="true">
            {WEEKDAYS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="dp-grid" ref={gridRef} role="grid" onKeyDown={onGridKey}>
            {days.map((d) => {
              const ymd = toYmd(d);
              const outside = d.getMonth() !== month;
              const disabled = isDisabled(ymd);
              const cls = [
                'dp-day',
                outside && 'outside',
                disabled && 'disabled',
                ymd === today && 'today',
                ymd === value && 'selected',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={ymd}
                  type="button"
                  role="gridcell"
                  data-day={ymd}
                  className={cls}
                  tabIndex={ymd === focus ? 0 : -1}
                  aria-selected={ymd === value}
                  aria-current={ymd === today ? 'date' : undefined}
                  aria-disabled={disabled || undefined}
                  aria-label={label(ymd)}
                  onClick={() => pick(ymd)}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          <div className="dp-foot">
            <button type="button" className="dp-link" onClick={() => pick(toYmd(addDays(parse(today), -1)))}>
              Yesterday
            </button>
            <button type="button" className="dp-link" onClick={() => pick(today)} disabled={isDisabled(today)}>
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
