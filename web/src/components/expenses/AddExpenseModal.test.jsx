import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AddExpenseModal from './AddExpenseModal';
import { GROUP, ME, PRIYA, ROHAN, renderWithApp } from '../../test/renderWithApp';

vi.mock('../../services/api', () => ({ parseExpenseTextApi: vi.fn() }));

const OTHER = { ...GROUP, id: 'g-flat', name: 'Flat', members: GROUP.members.slice(0, 2) };

const open = (overrides = {}) => renderWithApp(<AddExpenseModal />, { modalData: { groupId: GROUP.id }, ...overrides });

const amount = () => screen.getByLabelText(/^Amount/);
const description = () => screen.getByLabelText('Description');
const save = () => screen.getByRole('button', { name: /Save expense|Save changes/ });
const splitRow = (name) => screen.getByRole('checkbox', { name }).closest('.split-row');

async function fill(user, value, text = 'Dinner') {
  await user.type(amount(), value);
  await user.type(description(), text);
}

describe('AddExpenseModal: adding', () => {
  it('splits equally between everyone by default, paid by you', async () => {
    const { user, ctx } = open();

    await fill(user, '300');
    expect(screen.getByRole('radio', { name: 'You' })).toBeChecked();
    for (const name of ['You', 'Rohan', 'Priya']) expect(splitRow(name)).toHaveTextContent('₹100');

    await user.click(save());

    expect(ctx.addExpense).toHaveBeenCalledWith(GROUP.id, {
      paidByUserId: ME.id,
      description: 'Dinner',
      amount: 300,
      splitType: 'Equal',
      participants: [{ userId: ME.id }, { userId: ROHAN.id }, { userId: PRIYA.id }],
    });
    expect(ctx.closeModal).toHaveBeenCalled();
  });

  it('previews the extra cent going to the first person, like the server', async () => {
    const { user } = open();

    await fill(user, '100');

    expect(splitRow('You')).toHaveTextContent('₹33.34');
    expect(splitRow('Rohan')).toHaveTextContent('₹33.33');
    expect(splitRow('Priya')).toHaveTextContent('₹33.33');
  });

  it('leaves out unticked people and lets someone else pay', async () => {
    const { user, ctx } = open();

    await fill(user, '300');
    await user.click(screen.getByRole('checkbox', { name: 'Priya' }));
    await user.click(screen.getByRole('radio', { name: 'Rohan' }));
    expect(splitRow('Priya')).toHaveTextContent('not included');
    expect(splitRow('Rohan')).toHaveTextContent('₹150');

    await user.click(save());

    expect(ctx.addExpense).toHaveBeenCalledWith(
      GROUP.id,
      expect.objectContaining({ paidByUserId: ROHAN.id, participants: [{ userId: ME.id }, { userId: ROHAN.id }] }),
    );
  });

  it('needs at least one person in the split', async () => {
    const { user, ctx } = open();

    await fill(user, '300');
    for (const name of ['You', 'Rohan', 'Priya']) await user.click(screen.getByRole('checkbox', { name }));
    await user.click(save());

    expect(screen.getByRole('alert')).toHaveTextContent('Select at least one person to split with.');
    expect(ctx.addExpense).not.toHaveBeenCalled();
  });

  it('rejects a blank description', async () => {
    const { user, ctx } = open();

    await fill(user, '300', '   ');
    await user.click(save());

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a description.');
    expect(ctx.addExpense).not.toHaveBeenCalled();
  });

  it('checks that exact amounts add up to the total', async () => {
    const { user, ctx } = open();

    await fill(user, '300');
    await user.click(screen.getByRole('button', { name: 'Exact' }));
    await user.type(screen.getByLabelText('Satyam amount'), '100');
    await user.type(screen.getByLabelText('Rohan amount'), '100');
    await user.type(screen.getByLabelText('Priya amount'), '50');
    expect(screen.getByText('Entered ₹250 of ₹300')).toBeInTheDocument();

    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent('Split amounts add up to ₹250, but the expense is ₹300.');
    expect(ctx.addExpense).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText('Priya amount'));
    await user.type(screen.getByLabelText('Priya amount'), '100');
    await user.click(save());

    expect(ctx.addExpense).toHaveBeenCalledWith(
      GROUP.id,
      expect.objectContaining({
        splitType: 'Exact',
        participants: [
          { userId: ME.id, value: 100 },
          { userId: ROHAN.id, value: 100 },
          { userId: PRIYA.id, value: 100 },
        ],
      }),
    );
  });

  it('asks for a value for everyone in an exact split', async () => {
    const { user } = open();

    await fill(user, '300');
    await user.click(screen.getByRole('button', { name: 'Exact' }));
    await user.type(screen.getByLabelText('Satyam amount'), '300');
    await user.click(save());

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid amount for Rohan.');
  });

  it('checks that percentages total 100', async () => {
    const { user, ctx } = open();

    await fill(user, '300');
    await user.click(screen.getByRole('button', { name: 'Percent' }));
    await user.type(screen.getByLabelText('Satyam percent'), '50');
    await user.type(screen.getByLabelText('Rohan percent'), '30');
    await user.type(screen.getByLabelText('Priya percent'), '10');
    expect(screen.getByText('Total 90% of 100%')).toBeInTheDocument();

    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent('Percentages add up to 90%, they must total 100%.');

    await user.clear(screen.getByLabelText('Priya percent'));
    await user.type(screen.getByLabelText('Priya percent'), '20');
    await user.click(save());

    expect(ctx.addExpense).toHaveBeenCalledWith(GROUP.id, expect.objectContaining({ splitType: 'Percentage' }));
  });

  it('starts shares at 1 each and previews each amount', async () => {
    const { user, ctx } = open();

    await fill(user, '400');
    await user.click(screen.getByRole('button', { name: 'Shares' }));
    expect(screen.getByLabelText('Satyam shares')).toHaveValue(1);

    await user.clear(screen.getByLabelText('Satyam shares'));
    await user.type(screen.getByLabelText('Satyam shares'), '2');
    expect(splitRow('You')).toHaveTextContent('₹200');
    expect(splitRow('Rohan')).toHaveTextContent('₹100');
    expect(screen.getByText('4 shares in total')).toBeInTheDocument();

    await user.click(save());

    expect(ctx.addExpense).toHaveBeenCalledWith(
      GROUP.id,
      expect.objectContaining({
        splitType: 'Shares',
        participants: [
          { userId: ME.id, value: 2 },
          { userId: ROHAN.id, value: 1 },
          { userId: PRIYA.id, value: 1 },
        ],
      }),
    );
  });

  it('previews uneven shares the way the server rounds them', async () => {
    const { user } = open();

    await fill(user, '100');
    await user.click(screen.getByRole('button', { name: 'Shares' }));

    expect(splitRow('You')).toHaveTextContent('₹33.34');
    expect(splitRow('Priya')).toHaveTextContent('₹33.33');
  });

  it('rejects zero shares', async () => {
    const { user, ctx } = open();

    await fill(user, '300');
    await user.click(screen.getByRole('button', { name: 'Shares' }));
    await user.clear(screen.getByLabelText('Rohan shares'));
    await user.type(screen.getByLabelText('Rohan shares'), '0');
    fireEvent.submit(save().closest('form'));

    expect(screen.getByRole('alert')).toHaveTextContent('Shares for Rohan must be more than 0 and at most 1000, with up to 2 decimals.');
    expect(ctx.addExpense).not.toHaveBeenCalled();
  });

  it('shows the server error and stays open', async () => {
    const { user, ctx } = open({ addExpense: vi.fn().mockRejectedValue(new Error('Group not found.')) });

    await fill(user, '300');
    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent('Group not found.');
    expect(ctx.closeModal).not.toHaveBeenCalled();
  });

  it('lets you pick the group when opened from outside a group', async () => {
    const { user, ctx } = open({ groups: [GROUP, OTHER], modalData: null });

    await user.click(document.getElementById('expense-group'));
    await user.click(screen.getByRole('option', { name: 'Flat' }));
    expect(screen.queryByRole('checkbox', { name: 'Priya' })).not.toBeInTheDocument();

    await fill(user, '200');
    await user.click(save());

    expect(ctx.addExpense).toHaveBeenCalledWith(OTHER.id, expect.objectContaining({ participants: [{ userId: ME.id }, { userId: ROHAN.id }] }));
  });

  it('asks you to create a group first', () => {
    open({ groups: [], modalData: null });
    expect(screen.getByText('Create a group first, then add expenses to it.')).toBeInTheDocument();
  });
});

const EXPENSE = {
  id: 'e1',
  groupId: GROUP.id,
  paidByUserId: ROHAN.id,
  description: 'Scuba diving',
  amount: 2400,
  splitType: 'Percentage',
  createdAt: '2026-12-06T10:00:00Z',
  splits: [
    { userId: ME.id, amount: 600 },
    { userId: ROHAN.id, amount: 1200 },
    { userId: PRIYA.id, amount: 600 },
  ],
};

describe('AddExpenseModal: editing', () => {
  const edit = (expense = EXPENSE, overrides = {}) =>
    open({ modalData: { groupId: GROUP.id, expense }, ...overrides });

  it('fills the form and opens a percent split as exact amounts', () => {
    edit();

    expect(screen.getByRole('dialog', { name: 'Edit expense' })).toBeInTheDocument();
    expect(amount()).toHaveValue(2400);
    expect(description()).toHaveValue('Scuba diving');
    expect(screen.getByRole('radio', { name: 'Rohan' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Exact' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/This was split by percent/)).toBeInTheDocument();
    expect(screen.getByLabelText('Rohan amount')).toHaveValue(1200);
    expect(screen.queryByLabelText('Describe the expense')).not.toBeInTheDocument();
  });

  it('keeps an equal split equal', () => {
    edit({ ...EXPENSE, splitType: 'Equal', amount: 300, splits: EXPENSE.splits.map((s) => ({ ...s, amount: 100 })) });
    expect(screen.getByRole('button', { name: 'Equal' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByText(/This was split by/)).not.toBeInTheDocument();
  });

  it('saves the changes', async () => {
    const { user, ctx } = edit();

    await user.clear(description());
    await user.type(description(), 'Scuba + photos');
    await user.click(save());

    expect(ctx.updateExpense).toHaveBeenCalledWith(GROUP.id, 'e1', expect.objectContaining({
      description: 'Scuba + photos',
      splitType: 'Exact',
      paidByUserId: ROHAN.id,
    }));
    expect(ctx.addExpense).not.toHaveBeenCalled();
  });

  it('deletes after confirming', async () => {
    const { user, ctx } = edit();

    await user.click(screen.getByRole('button', { name: /Delete expense/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete expense?' });
    expect(dialog).toHaveTextContent('"Scuba diving" will be deleted for everyone in this group');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(ctx.deleteExpense).toHaveBeenCalledWith(GROUP.id, 'e1');
    expect(ctx.closeModal).toHaveBeenCalled();
  });

  it('warns about people who left and asks for a new payer if the payer left', async () => {
    const gone = { id: 'u-gone' };
    const { user, ctx } = edit({
      ...EXPENSE,
      splitType: 'Equal',
      amount: 300,
      paidByUserId: gone.id,
      splits: [{ userId: ME.id, amount: 150 }, { userId: gone.id, amount: 150 }],
    });

    expect(screen.getByText(/One person in this expense left the group/)).toBeInTheDocument();
    await user.click(save());
    expect(screen.getByRole('alert')).toHaveTextContent('The person who paid has left the group. Choose who paid.');
    expect(ctx.updateExpense).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'You' }));
    await user.click(save());
    expect(ctx.updateExpense).toHaveBeenCalledWith(GROUP.id, 'e1', expect.objectContaining({ participants: [{ userId: ME.id }] }));
  });
});
