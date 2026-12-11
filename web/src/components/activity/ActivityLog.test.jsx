import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import ActivityLog from './ActivityLog';
import { GROUP, ME, PRIYA, ROHAN, renderWithApp } from '../../test/renderWithApp';

const expense = (id, paidBy, description, amount, createdAt) => ({ id, groupId: GROUP.id, paidByUserId: paidBy, description, amount, createdAt, splits: [] });
const payment = (id, from, to, amount, createdAt) => ({ id, groupId: GROUP.id, paidByUserId: from, paidToUserId: to, amount, createdAt });

describe('ActivityLog', () => {
  it('lists expenses and payments together, newest first', () => {
    renderWithApp(<ActivityLog />, {
      allExpenses: [
        expense('e1', ROHAN.id, 'Scuba diving', 2400, '2026-12-06T10:00:00Z'),
        expense('e2', ME.id, 'Dinner', 300, '2026-12-08T10:00:00Z'),
      ],
      allSettlements: [payment('s1', PRIYA.id, ME.id, 900, '2026-12-07T10:00:00Z')],
    });

    const rows = document.querySelectorAll('.group-card');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('You added "Dinner"');
    expect(rows[0]).toHaveTextContent('₹300');
    expect(rows[1]).toHaveTextContent('Priya paid You');
    expect(rows[1]).toHaveTextContent('₹900');
    expect(rows[2]).toHaveTextContent('Rohan added "Scuba diving"');
    expect(rows[2]).toHaveTextContent('In Goa Trip ·');
  });

  it('shows an empty state', () => {
    renderWithApp(<ActivityLog />);
    expect(screen.getByRole('heading', { name: 'No recent activity' })).toBeInTheDocument();
  });

  it('names a group it no longer knows as Group', () => {
    renderWithApp(<ActivityLog />, {
      allExpenses: [{ ...expense('e1', ME.id, 'Old', 50, '2026-12-01T10:00:00Z'), groupId: 'gone' }],
    });
    expect(screen.getByText(/In Group ·/)).toBeInTheDocument();
  });
});
