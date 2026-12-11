import { act, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import GroupDetail from './GroupDetail';
import { GROUP, ME, PRIYA, ROHAN, renderWithApp } from '../../test/renderWithApp';

const expense = (id, paidBy, description, amount, splits) => ({
  id,
  groupId: GROUP.id,
  paidByUserId: paidBy,
  description,
  amount,
  splitType: 'Equal',
  createdAt: '2026-12-06T10:00:00Z',
  splits: splits.map(([userId, share]) => ({ userId, amount: share })),
});

const SCUBA = expense('e1', ROHAN.id, 'Scuba diving', 2400, [[ME.id, 800], [ROHAN.id, 800], [PRIYA.id, 800]]);
const DINNER = expense('e2', ME.id, 'Beach dinner', 300, [[ME.id, 150], [ROHAN.id, 150]]);
const TAXI = expense('e3', ROHAN.id, 'Taxi', 200, [[ROHAN.id, 100], [PRIYA.id, 100]]);

const PAYMENT_TO_ME = { id: 's1', groupId: GROUP.id, paidByUserId: PRIYA.id, paidToUserId: ME.id, amount: 900, createdAt: '2026-12-10T10:42:00Z' };
const PAYMENT_OTHERS = { id: 's2', groupId: GROUP.id, paidByUserId: ROHAN.id, paidToUserId: PRIYA.id, amount: 300, createdAt: '2026-12-07T13:05:00Z' };

const DEBTS = [{ from: ME.id, to: ROHAN.id, amount: 650, groupId: GROUP.id }];

function open(overrides = {}, group = {}) {
  const g = { ...GROUP, totalSpent: 12450, expenseCount: 37, ...group };
  return renderWithApp(<GroupDetail />, {
    groups: [g],
    selectedGroupId: g.id,
    getGroupExpenses: () => [SCUBA, DINNER, TAXI],
    getGroupExpensesTotal: () => 3,
    getGroupBalances: () => ({ [ME.id]: -650, [ROHAN.id]: 650, [PRIYA.id]: 0 }),
    getGroupDebts: () => DEBTS,
    getGroupSettlements: () => [PAYMENT_TO_ME, PAYMENT_OTHERS],
    ...overrides,
  });
}

const asRohan = { currentUser: ROHAN, currentUserId: ROHAN.id };

describe('GroupDetail: summary', () => {
  it('shows the group, the total from the server and your balance', () => {
    open();
    expect(screen.getByRole('heading', { name: 'Goa Trip' })).toBeInTheDocument();
    expect(screen.getByText(/3 people · ₹12,450 spent/)).toBeInTheDocument();
    expect(screen.getByText('You owe')).toBeInTheDocument();
    expect(screen.getByText('₹650')).toHaveClass('owe');
  });

  it('says when you are settled up and disables Settle up', () => {
    open({ getGroupBalances: () => ({}), getGroupDebts: () => [] });
    expect(screen.getByText("You're settled up")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settle up' })).toBeDisabled();
  });

  it('opens Add expense and Settle up for this group', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Add expense/ }));
    expect(ctx.openModal).toHaveBeenCalledWith('addExpense', { groupId: GROUP.id });

    await user.click(screen.getByRole('button', { name: 'Settle up' }));
    expect(ctx.openModal).toHaveBeenCalledWith('settleUp', { groupId: GROUP.id });
  });

  it('shows a loading message when the group is not loaded', () => {
    renderWithApp(<GroupDetail />, { selectedGroupId: 'missing' });
    expect(screen.getByText('Loading group…')).toBeInTheDocument();
  });
});

describe('GroupDetail: expenses', () => {
  it('shows what you lent or owe on each expense', () => {
    open();
    expect(screen.getByRole('button', { name: /Edit Scuba diving/ })).toHaveTextContent('−₹800you owe');
    expect(screen.getByRole('button', { name: /Edit Beach dinner/ })).toHaveTextContent('+₹150you lent');
    expect(screen.getByRole('button', { name: /Edit Taxi/ })).toHaveTextContent('not involved');
  });

  it('opens the edit sheet when a row is tapped', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Edit Scuba diving/ }));

    expect(ctx.openModal).toHaveBeenCalledWith('addExpense', { groupId: GROUP.id, expense: SCUBA });
  });

  it('lets other members edit only what they paid', () => {
    open(asRohan, { createdByUserId: ME.id });
    expect(screen.getByRole('button', { name: /Edit Scuba diving/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit Beach dinner/ })).not.toBeInTheDocument();
    expect(screen.getByText('Beach dinner')).toBeInTheDocument();
  });

  it('loads more expenses when the end of the list is reached', async () => {
    const { ctx } = open({ getGroupExpensesTotal: () => 25 });

    expect(screen.getByText('Loading more…')).toBeInTheDocument();
    await act(async () => IntersectionObserver.instances.at(-1).trigger(true));

    expect(ctx.loadMoreGroupExpenses).toHaveBeenCalledWith(GROUP.id);
  });

  it('shows no loader once everything is loaded', () => {
    open();
    expect(screen.queryByText('Loading more…')).not.toBeInTheDocument();
  });

  it('has an empty state', () => {
    open({ getGroupExpenses: () => [], getGroupExpensesTotal: () => 0 });
    expect(screen.getByRole('heading', { name: 'No expenses recorded yet' })).toBeInTheDocument();
  });
});

describe('GroupDetail: group menu', () => {
  it('is only shown to the group creator', () => {
    open(asRohan);
    expect(screen.queryByRole('button', { name: 'Group options' })).not.toBeInTheDocument();
  });

  it('opens Rename group', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: 'Group options' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename group' }));

    expect(ctx.openModal).toHaveBeenCalledWith('renameGroup', { groupId: GROUP.id });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('blocks deleting while someone still owes money', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: 'Group options' }));
    const del = screen.getByRole('menuitem', { name: /Delete group/ });
    expect(del).toHaveAttribute('aria-disabled', 'true');
    expect(del).toHaveTextContent('Everyone must be settled up first');

    await user.click(del, { pointerEventsCheck: 0 });

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(ctx.deleteGroup).not.toHaveBeenCalled();
  });

  it('deletes a settled group after confirming', async () => {
    const { user, ctx } = open({ getGroupDebts: () => [] });

    await user.click(screen.getByRole('button', { name: 'Group options' }));
    await user.click(screen.getByRole('menuitem', { name: /Delete group/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete "Goa Trip"?' });
    expect(dialog).toHaveTextContent('All 37 expenses and 2 payments will be removed for everyone in the group.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete group' }));

    expect(ctx.deleteGroup).toHaveBeenCalledWith(GROUP.id);
  });

  it('keeps the group when delete is cancelled', async () => {
    const { user, ctx } = open({ getGroupDebts: () => [] });

    await user.click(screen.getByRole('button', { name: 'Group options' }));
    await user.click(screen.getByRole('menuitem', { name: /Delete group/ }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(ctx.deleteGroup).not.toHaveBeenCalled();
  });

  it('closes on Escape', async () => {
    const { user } = open();

    await user.click(screen.getByRole('button', { name: 'Group options' }));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});

describe('GroupDetail: settle plan and payments', () => {
  const openPlan = async (overrides) => {
    const view = open(overrides);
    await view.user.click(screen.getByRole('tab', { name: 'Settle plan' }));
    return view;
  };

  it('lists who pays whom and opens Settle up for it', async () => {
    const { user, ctx } = await openPlan();

    const row = screen.getByText(/You pay/).closest('.group-card');
    expect(row).toHaveTextContent('Rohan');
    expect(row).toHaveTextContent('₹650');
    await user.click(within(row).getByRole('button', { name: 'Settle' }));

    expect(ctx.openModal).toHaveBeenCalledWith('settleUp', {
      groupId: GROUP.id,
      paidByUserId: ME.id,
      paidToUserId: ROHAN.id,
      amount: 650,
    });
  });

  it('shows recorded payments', async () => {
    await openPlan();
    expect(screen.getByRole('heading', { name: 'Payments' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Priya paid you, ₹900. Delete payment' })).toBeInTheDocument();
  });

  it('lets the creator delete any payment', async () => {
    await openPlan();
    expect(screen.getByRole('button', { name: 'Rohan paid Priya, ₹300. Delete payment' })).toBeInTheDocument();
  });

  it('lets other members delete only payments they are part of', async () => {
    await openPlan({ ...asRohan, getGroupDebts: () => [] });
    expect(screen.getByRole('button', { name: 'You paid Priya, ₹300. Delete payment' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Priya paid Satyam/ })).not.toBeInTheDocument();
    expect(screen.getByText('Satyam')).toBeInTheDocument();
  });

  it('deletes a payment after confirming', async () => {
    const { user, ctx } = await openPlan();

    await user.click(screen.getByRole('button', { name: /Priya paid you/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete this payment?' });
    expect(dialog).toHaveTextContent('₹900 from Priya to you will be removed and balances recalculated.');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(ctx.deleteSettlement).toHaveBeenCalledWith(GROUP.id, 's1');
  });

  it('shows the error when deleting a payment fails', async () => {
    const { user } = await openPlan({ deleteSettlement: vi.fn().mockRejectedValue(new Error('Payment not found.')) });

    await user.click(screen.getByRole('button', { name: /Priya paid you/ }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Payment not found.');
  });

  it('celebrates when everyone is settled', async () => {
    await openPlan({ getGroupDebts: () => [], getGroupSettlements: () => [] });
    expect(screen.getByRole('heading', { name: 'Everyone is settled up!' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Payments' })).not.toBeInTheDocument();
  });
});

describe('GroupDetail: balances and members', () => {
  it('shows who gets back and who owes', async () => {
    const { user } = open();

    await user.click(screen.getByRole('tab', { name: 'Balances' }));

    expect(screen.getByText('Rohan').closest('.group-card')).toHaveTextContent('+₹650gets back');
    expect(screen.getByText(/Satyam/).closest('.group-card')).toHaveTextContent('−₹650owes');
    expect(screen.getByText('Priya').closest('.group-card')).toHaveTextContent('Settled up');
  });

  it('adds a member by email', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('tab', { name: 'Members' }));
    await user.type(screen.getByPlaceholderText('Add member by email'), 'neha@example.com');
    await user.click(screen.getByRole('button', { name: 'Add member' }));

    expect(ctx.addMemberByEmail).toHaveBeenCalledWith(GROUP.id, 'neha@example.com');
    expect(screen.getByPlaceholderText('Add member by email')).toHaveValue('');
  });

  it('shows the error when adding a member fails', async () => {
    const { user } = open({ addMemberByEmail: vi.fn().mockRejectedValue(new Error('No user with that email.')) });

    await user.click(screen.getByRole('tab', { name: 'Members' }));
    await user.type(screen.getByPlaceholderText('Add member by email'), 'x@y.com');
    await user.click(screen.getByRole('button', { name: 'Add member' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No user with that email.');
  });

  it('removes a member after confirming', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('tab', { name: 'Members' }));
    await user.click(screen.getByRole('button', { name: 'Remove Rohan' }));
    await user.click(within(screen.getByRole('alertdialog', { name: 'Remove Rohan?' })).getByRole('button', { name: 'Remove' }));

    expect(ctx.removeMember).toHaveBeenCalledWith(GROUP.id, ROHAN.id);
  });

  it('lets a member leave but not add or remove others', async () => {
    const { user, ctx } = open(asRohan);

    await user.click(screen.getByRole('tab', { name: 'Members' }));
    expect(screen.queryByPlaceholderText('Add member by email')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove Priya' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Remove Satyam/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Only the group creator can add or remove other members/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Leave group' }));
    await user.click(within(screen.getByRole('alertdialog', { name: 'Leave group?' })).getByRole('button', { name: 'Leave' }));

    expect(ctx.removeMember).toHaveBeenCalledWith(GROUP.id, ROHAN.id);
  });

  it('marks the creator with a crown', async () => {
    const { user } = open();

    await user.click(screen.getByRole('tab', { name: 'Members' }));

    expect(screen.getByLabelText('Group creator')).toBeInTheDocument();
  });
});
