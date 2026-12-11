import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import IndividualExpenses from './IndividualExpenses';
import { renderWithApp } from '../../test/renderWithApp';
import { fetchPersonalExpensesApi, fetchPersonalSummaryApi } from '../../services/api';

vi.mock('../../services/api', () => ({
  fetchPersonalExpensesApi: vi.fn(),
  fetchPersonalSummaryApi: vi.fn(),
  parseExpenseTextApi: vi.fn(),
}));

const item = (id, description, amount, category, date, notes = null) => ({
  id,
  description,
  amount,
  category,
  date,
  notes,
  createdAt: `${date}T09:00:00Z`,
});

const DECEMBER = [
  item('p1', 'Morning coffee', 180, 'Food', '2026-12-09', 'Blue Tokai'),
  item('p2', 'Metro card recharge', 500, 'Transport', '2026-12-08'),
];

const TOTALS = { '2026-07': 900, '2026-08': 1300, '2026-09': 0, '2026-10': 2100, '2026-11': 2500, '2026-12': 3893.5 };

function summaryFor(month, months = 6) {
  const [y, m] = month.split('-').map(Number);
  const monthly = Array.from({ length: months }, (_, i) => {
    const d = new Date(y, m - months + i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return { month: key, total: TOTALS[key] ?? 0 };
  });
  const prev = monthly.at(-2)?.total ?? 0;
  const total = TOTALS[month] ?? 0;
  return {
    month,
    total,
    count: month === '2026-12' ? 14 : total > 0 ? 3 : 0,
    previousMonthTotal: prev,
    byCategory:
      month === '2026-12'
        ? [
            { category: 'Shopping', total: 1845.5, count: 3 },
            { category: 'Transport', total: 1200, count: 4 },
            { category: 'Food', total: 848, count: 7 },
          ]
        : [],
    monthly,
    allTimeTotal: 10693.5,
    allTimeCount: 40,
  };
}

const page = (items, totalCount = items.length) => ({ items, page: 1, pageSize: 20, totalCount, hasMore: items.length < totalCount });

const lastListCall = () => fetchPersonalExpensesApi.mock.calls.at(-1)[0];
const cardLabel = () => document.querySelector('.month-card .summary-label');
const bars = () => screen.getAllByRole('button', { name: /^\w+ \d{4}: / });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12, 0));
  fetchPersonalSummaryApi.mockImplementation(async (month, months) => summaryFor(month, months));
  fetchPersonalExpensesApi.mockImplementation(async ({ month }) => page(month === '2026-12' ? DECEMBER : [], month === '2026-12' ? 2 : 0));
});

afterEach(() => {
  vi.useRealTimers();
});

async function open(overrides) {
  const view = renderWithApp(<IndividualExpenses />, overrides);
  await screen.findByText('Morning coffee');
  return view;
}

describe('IndividualExpenses: month card', () => {
  it('shows this month with its total and the change from last month', async () => {
    await open();

    expect(cardLabel()).toHaveTextContent(/December 2026/);
    expect(screen.getByText('₹3,893.50')).toBeInTheDocument();
    expect(screen.getByText(/₹1,393.50 more than November/)).toBeInTheDocument();
    expect(fetchPersonalSummaryApi).toHaveBeenCalledWith('2026-12', 6);
  });

  it('draws one bar per month and labels only the chosen one', async () => {
    await open();

    expect(bars()).toHaveLength(6);
    expect(bars().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'false', 'false', 'true']);
    expect(document.querySelectorAll('.month-bar-label')).toHaveLength(1);
    expect(document.querySelector('.month-bar.on .month-bar-label')).toHaveTextContent('₹3.9k');
  });

  it('scales bars against the biggest month', async () => {
    await open();

    const heights = [...document.querySelectorAll('.month-bar i')].map((i) => i.style.height);
    expect(heights.at(-1)).toBe('72px');
    expect(heights[2]).toBe('0px');
  });

  it('shows the exact total on hover', async () => {
    const { user } = await open();

    await user.hover(bars()[4]);

    expect(screen.getByRole('tooltip')).toHaveTextContent('₹2,500');
  });

  it('splits the month by category, biggest first', async () => {
    await open();

    expect(screen.getByRole('img', { name: /Spending by category in December/ })).toBeInTheDocument();
    const legend = document.querySelector('.category-legend');
    expect(legend).toHaveTextContent('Shopping ₹1,845.50');
    expect(legend.children[0]).toHaveTextContent('Shopping');
  });

  it('does not go past the current month', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  it('goes back a month and keeps the chart in place', async () => {
    const { user } = await open();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await waitFor(() => expect(cardLabel()).toHaveTextContent(/November 2026/));
    expect(lastListCall()).toMatchObject({ month: '2026-11', page: 1 });
    expect(fetchPersonalSummaryApi).toHaveBeenCalledWith('2026-11', 6);
    expect(fetchPersonalSummaryApi).toHaveBeenCalledWith('2026-12', 6);
    expect(bars().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'false', 'false', 'true', 'false']);
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();
  });

  it('opens a month when its bar is tapped', async () => {
    const { user } = await open();

    await user.click(bars()[3]);

    await waitFor(() => expect(cardLabel()).toHaveTextContent(/October 2026/));
    expect(lastListCall()).toMatchObject({ month: '2026-10' });
    expect(screen.getByRole('heading', { name: 'October expenses' })).toBeInTheDocument();
  });

  it('moves the chart when you go before its first month', async () => {
    const { user } = await open();

    await user.click(bars()[0]);
    await waitFor(() => expect(cardLabel()).toHaveTextContent(/July 2026/));
    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await waitFor(() => expect(cardLabel()).toHaveTextContent(/June 2026/));
    expect(bars().at(-1)).toHaveAccessibleName(/^June 2026/);
  });

  it('says when nothing was spent this month', async () => {
    fetchPersonalSummaryApi.mockImplementation(async (month) => ({ ...summaryFor(month), total: 0, count: 0, previousMonthTotal: 0, byCategory: [] }));
    fetchPersonalExpensesApi.mockResolvedValue(page([]));

    renderWithApp(<IndividualExpenses />);

    expect(await screen.findByText('Nothing recorded this month yet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nothing recorded in December' })).toBeInTheDocument();
  });
});

describe('IndividualExpenses: list', () => {
  it('shows the month heading, entry count and rows', async () => {
    await open();

    expect(screen.getByRole('heading', { name: 'December expenses' })).toBeInTheDocument();
    expect(screen.getByText('2 entries')).toBeInTheDocument();
    const dec9 = new Date(2026, 11, 9).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    expect(screen.getByRole('button', { name: 'Edit Morning coffee, ₹180' })).toHaveTextContent(`Food · ${dec9} · Blue Tokai`);
    expect(lastListCall()).toEqual({ page: 1, pageSize: 20, month: '2026-12', category: undefined, search: undefined });
  });

  it('opens the edit sheet for a row', async () => {
    const { user, ctx } = await open();

    await user.click(screen.getByRole('button', { name: /Edit Metro card recharge/ }));

    expect(ctx.openModal).toHaveBeenCalledWith('editPersonal', { expense: DECEMBER[1] });
  });

  it('searches after you stop typing', async () => {
    const { user } = await open();
    const callsBefore = fetchPersonalExpensesApi.mock.calls.length;

    await user.type(screen.getByLabelText('Search expenses'), 'coffee');

    await waitFor(() => expect(lastListCall()).toMatchObject({ search: 'coffee', page: 1 }));
    expect(fetchPersonalExpensesApi.mock.calls.length - callsBefore).toBe(1);
  });

  it('filters by category with the pills', async () => {
    const { user } = await open();

    const pills = within(screen.getByRole('group', { name: 'Filter by category' }));
    expect(pills.getByRole('button', { name: 'All · 14' })).toHaveAttribute('aria-pressed', 'true');
    expect(pills.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All · 14',
      'Shopping · ₹1,845.50',
      'Transport · ₹1,200',
      'Food · ₹848',
    ]);

    await user.click(pills.getByRole('button', { name: /Transport/ }));

    await waitFor(() => expect(lastListCall()).toMatchObject({ category: 'Transport' }));
    expect(pills.getByRole('button', { name: /Transport/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('keeps the chosen pill when that month has no spending in it', async () => {
    const { user } = await open();

    await user.click(screen.getByRole('button', { name: /^Food ·/ }));
    await user.click(screen.getByRole('button', { name: 'Previous month' }));

    await waitFor(() => expect(lastListCall()).toMatchObject({ month: '2026-11', category: 'Food' }));
    expect(screen.getByRole('button', { name: 'Food · ₹0' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('heading', { name: 'No matching expenses' })).toBeInTheDocument();
  });

  it('loads the next page at the end of the list', async () => {
    const first = Array.from({ length: 20 }, (_, i) => item(`f${i}`, i === 0 ? 'Morning coffee' : `Item ${i}`, 10, 'Food', '2026-12-05'));
    const more = [item('p21', 'Bus ticket', 40, 'Transport', '2026-12-02')];
    fetchPersonalExpensesApi.mockImplementation(async ({ page: p }) =>
      p === 1 ? page(first, 21) : { ...page(more, 21), page: 2 },
    );
    await open();
    await screen.findByText('Loading more…');
    await waitFor(() => expect(IntersectionObserver.instances.length).toBeGreaterThan(0));

    await act(async () => IntersectionObserver.instances.at(-1).trigger(true));

    expect(lastListCall()).toMatchObject({ page: 2, pageSize: 20, month: '2026-12' });
    expect(await screen.findByText('Bus ticket')).toBeInTheDocument();
    expect(screen.queryByText('Loading more…')).not.toBeInTheDocument();
  });

  it('shows an error when the list cannot load', async () => {
    fetchPersonalExpensesApi.mockRejectedValue(new Error('Cannot reach the server.'));

    renderWithApp(<IndividualExpenses />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server.');
  });

  it('reloads when personal expenses change elsewhere', async () => {
    const { rerender, ctx } = await open();
    const before = fetchPersonalExpensesApi.mock.calls.length;

    const { ExpenseContext } = await import('../../context/useExpense');
    const { ConfirmProvider } = await import('../common/ConfirmDialog');
    rerender(
      <ExpenseContext.Provider value={{ ...ctx, personalVersion: 1 }}>
        <ConfirmProvider>
          <IndividualExpenses />
        </ConfirmProvider>
      </ExpenseContext.Provider>,
    );

    await waitFor(() => expect(fetchPersonalExpensesApi.mock.calls.length).toBe(before + 1));
  });
});

describe('IndividualExpenses: add form', () => {
  it('saves a new expense and clears the form', async () => {
    const { user, ctx } = await open();

    await user.type(screen.getByLabelText('Description'), 'Lunch');
    await user.type(screen.getByLabelText('Amount'), '250.5');
    await user.click(screen.getByRole('button', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Bills' }));
    await user.type(screen.getByPlaceholderText('Notes (optional)'), 'Office');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(ctx.addIndividualExpense).toHaveBeenCalledWith({
      description: 'Lunch',
      amount: 250.5,
      category: 'Bills',
      notes: 'Office',
      date: '2026-12-10',
    });
    expect(screen.getByLabelText('Description')).toHaveValue('');
    expect(screen.getByLabelText('Amount')).toHaveValue(null);
  });

  it('jumps to the month of the expense just added', async () => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(cardLabel()).toHaveTextContent(/November/));

    await user.type(screen.getByLabelText('Description'), 'Lunch');
    await user.type(screen.getByLabelText('Amount'), '100');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    await waitFor(() => expect(cardLabel()).toHaveTextContent(/December 2026/));
  });

  it('checks the amount before saving', async () => {
    const { user, ctx } = await open();

    await user.type(screen.getByLabelText('Description'), 'Lunch');
    await user.type(screen.getByLabelText('Amount'), '0');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a positive amount with at most 2 decimal places.');
    expect(ctx.addIndividualExpense).not.toHaveBeenCalled();
  });

  it('shows the server error and keeps what was typed', async () => {
    const { user } = await open({ addIndividualExpense: vi.fn().mockRejectedValue(new Error('Category is not valid.')) });

    await user.type(screen.getByLabelText('Description'), 'Lunch');
    await user.type(screen.getByLabelText('Amount'), '100');
    await user.click(screen.getByRole('button', { name: 'Save expense' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Category is not valid.');
    expect(screen.getByLabelText('Description')).toHaveValue('Lunch');
  });

  it('warns about old entries that could not be moved to the account', async () => {
    await open({ unsyncedPersonalCount: 2 });
    expect(screen.getByText(/2 older entries saved in this browser could not be moved/)).toBeInTheDocument();
  });
});
