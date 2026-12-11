import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import confetti from 'canvas-confetti';
import SettleUpModal from './SettleUpModal';
import { GROUP, ME, PRIYA, ROHAN, renderWithApp } from '../../test/renderWithApp';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

const OTHER = { ...GROUP, id: 'g-flat', name: 'Flat', members: GROUP.members.slice(0, 2) };

const balancesByGroup = {
  [GROUP.id]: { [ME.id]: -500, [ROHAN.id]: 300, [PRIYA.id]: 200 },
  [OTHER.id]: { [ME.id]: 0, [ROHAN.id]: 0 },
};

const debtsByGroup = {
  [GROUP.id]: [
    { from: ME.id, to: ROHAN.id, amount: 300, groupId: GROUP.id },
    { from: ME.id, to: PRIYA.id, amount: 200, groupId: GROUP.id },
  ],
  [OTHER.id]: [],
};

const open = (overrides = {}) =>
  renderWithApp(<SettleUpModal />, {
    groups: [GROUP, OTHER],
    modalData: { groupId: GROUP.id },
    getGroupBalances: (id) => balancesByGroup[id] ?? {},
    getGroupDebts: (id) => debtsByGroup[id] ?? [],
    ...overrides,
  });

const amountInput = () => screen.getByPlaceholderText('0.00');
const payer = () => document.getElementById('settle-from');
const receiver = () => document.getElementById('settle-to');

describe('SettleUpModal', () => {
  it('suggests the first transfer that involves you', () => {
    open();
    expect(payer()).toHaveTextContent('Satyam (You) — owes ₹500');
    expect(receiver()).toHaveTextContent('Rohan — is owed ₹300');
    expect(amountInput()).toHaveValue(300);
    expect(screen.getByText(/Up to ₹300/)).toBeInTheDocument();
  });

  it('uses the transfer it was opened for', () => {
    open({ modalData: { groupId: GROUP.id, paidByUserId: ME.id, paidToUserId: PRIYA.id, amount: 200 } });
    expect(receiver()).toHaveTextContent('Priya — is owed ₹200');
    expect(amountInput()).toHaveValue(200);
  });

  it('only offers people who owe as payers and people owed as receivers', async () => {
    const { user } = open();

    await user.click(payer());
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Satyam (You) — owes ₹500']);
    await user.click(payer());

    await user.click(receiver());
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Rohan — is owed ₹300', 'Priya — is owed ₹200']);
  });

  it('records the payment, celebrates and offers Undo', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Record payment/ }));

    expect(ctx.addSettlement).toHaveBeenCalledWith(GROUP.id, { paidByUserId: ME.id, paidToUserId: ROHAN.id, amount: 300 });
    expect(confetti).toHaveBeenCalled();
    expect(ctx.closeModal).toHaveBeenCalled();
    expect(ctx.showToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Payment of ₹300 recorded', actionLabel: 'Undo' }),
    );
  });

  it('Undo deletes the payment it just recorded', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Record payment/ }));
    await ctx.showToast.mock.calls[0][0].onAction();

    expect(ctx.deleteSettlement).toHaveBeenCalledWith(GROUP.id, 's-new');
    expect(ctx.showToast).toHaveBeenLastCalledWith({ message: 'Payment removed', duration: 3000 });
  });

  it('says so when Undo fails', async () => {
    const { user, ctx } = open({ deleteSettlement: vi.fn().mockRejectedValue(new Error('Not found')) });

    await user.click(screen.getByRole('button', { name: /Record payment/ }));
    await ctx.showToast.mock.calls[0][0].onAction();

    expect(ctx.showToast).toHaveBeenLastCalledWith({ message: "Couldn't undo: Not found", duration: 5000 });
  });

  it('fills the full amount on request', async () => {
    const { user } = open();

    await user.clear(amountInput());
    await user.type(amountInput(), '50');
    await user.click(screen.getByRole('button', { name: 'use full amount' }));

    expect(amountInput()).toHaveValue(300);
  });

  it('shows the server error and stays open', async () => {
    const { user, ctx } = open({ addSettlement: vi.fn().mockRejectedValue(new Error('Amount is more than what is owed.')) });

    await user.click(screen.getByRole('button', { name: /Record payment/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Amount is more than what is owed.');
    expect(ctx.closeModal).not.toHaveBeenCalled();
    expect(ctx.showToast).not.toHaveBeenCalled();
  });

  it('says when a group is already settled', async () => {
    const { user } = open();

    await user.click(document.getElementById('settle-group'));
    await user.click(screen.getByRole('option', { name: 'Flat' }));

    expect(screen.getByText(/Everyone in this group is settled up/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Record payment/ })).not.toBeInTheDocument();
  });

  it('explains when you have no groups', () => {
    open({ groups: [], modalData: null });
    expect(screen.getByText('You are not in any groups yet.')).toBeInTheDocument();
  });
});
