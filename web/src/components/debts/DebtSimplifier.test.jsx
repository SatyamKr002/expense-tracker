import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DebtSimplifier from './DebtSimplifier';
import { GROUP, ME, PRIYA, ROHAN, renderWithApp } from '../../test/renderWithApp';

const FLAT = { ...GROUP, id: 'g-flat', name: 'Flat' };

const debts = {
  [GROUP.id]: [
    { from: ME.id, to: ROHAN.id, amount: 300, groupId: GROUP.id },
    { from: PRIYA.id, to: ROHAN.id, amount: 120, groupId: GROUP.id },
  ],
  [FLAT.id]: [{ from: PRIYA.id, to: ME.id, amount: 500, groupId: FLAT.id }],
};
const balances = { [GROUP.id]: { [ME.id]: -300 }, [FLAT.id]: { [ME.id]: 500 } };

const open = (overrides = {}) =>
  renderWithApp(<DebtSimplifier />, {
    groups: [GROUP, FLAT],
    getGroupDebts: (id) => debts[id] ?? [],
    getGroupBalances: (id) => balances[id] ?? {},
    ...overrides,
  });

describe('DebtSimplifier', () => {
  it('shows your net across all groups', () => {
    open();
    expect(screen.getByText("Across all groups, you're owed")).toBeInTheDocument();
    expect(screen.getByText('₹200')).toBeInTheDocument();
  });

  it('separates your payments from payments between others', () => {
    open();
    const mine = screen.getByRole('heading', { name: 'Your payments' });
    const others = screen.getByRole('heading', { name: 'Between others' });
    expect(mine).toBeInTheDocument();
    expect(others).toBeInTheDocument();

    expect(screen.getByText('You pay Rohan').closest('.group-card')).toHaveTextContent('Goa Trip−₹300');
    expect(screen.getByText('Priya pays you').closest('.group-card')).toHaveTextContent('Flat+₹500');
    expect(screen.getByText('Priya pays Rohan').closest('.group-card')).toHaveTextContent('₹120');
  });

  it('opens Settle up for that payment', async () => {
    const { user, ctx } = open();

    const row = screen.getByText('You pay Rohan').closest('.group-card');
    await user.click(row.querySelector('button'));

    expect(ctx.openModal).toHaveBeenCalledWith('settleUp', {
      groupId: GROUP.id,
      paidByUserId: ME.id,
      paidToUserId: ROHAN.id,
      amount: 300,
    });
  });

  it('says when nothing is owed anywhere', () => {
    open({ getGroupDebts: () => [], getGroupBalances: () => ({}) });
    expect(screen.getByRole('heading', { name: 'All debts are settled!' })).toBeInTheDocument();
    expect(screen.getByText("You're all settled up")).toBeInTheDocument();
  });

  it('says when only others owe each other', () => {
    open({ getGroupDebts: (id) => (id === GROUP.id ? [debts[GROUP.id][1]] : []), getGroupBalances: () => ({}) });
    expect(screen.getByText('Nothing for you to pay or collect.')).toBeInTheDocument();
  });
});
