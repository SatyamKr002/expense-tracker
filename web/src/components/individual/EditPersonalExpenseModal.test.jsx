import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import EditPersonalExpenseModal from './EditPersonalExpenseModal';
import { renderWithApp } from '../../test/renderWithApp';

const EXPENSE = {
  id: 'p1',
  description: 'Morning coffee',
  amount: 180,
  category: 'Food',
  notes: 'Blue Tokai',
  date: '2026-12-09',
  createdAt: '2026-12-09T08:00:00Z',
};

const open = (overrides = {}) => renderWithApp(<EditPersonalExpenseModal />, { modalData: { expense: EXPENSE }, ...overrides });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('EditPersonalExpenseModal', () => {
  it('fills the form from the expense', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Edit expense' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Amount/)).toHaveValue(180);
    expect(screen.getByLabelText('Description')).toHaveValue('Morning coffee');
    expect(screen.getByRole('button', { name: 'Category' })).toHaveTextContent('Food');
    expect(screen.getByLabelText('Notes')).toHaveValue('Blue Tokai');
  });

  it('saves the changes', async () => {
    const { user, ctx } = open();

    await user.clear(screen.getByLabelText(/Amount/));
    await user.type(screen.getByLabelText(/Amount/), '220.50');
    await user.clear(screen.getByLabelText('Notes'));
    await user.click(screen.getByRole('button', { name: 'Category' }));
    await user.click(screen.getByRole('option', { name: 'Shopping' }));
    await user.click(screen.getByRole('button', { name: /Save changes/ }));

    expect(ctx.updateIndividualExpense).toHaveBeenCalledWith('p1', {
      description: 'Morning coffee',
      amount: 220.5,
      category: 'Shopping',
      notes: null,
      date: '2026-12-09',
    });
    expect(ctx.closeModal).toHaveBeenCalled();
  });

  it('lets the browser block amounts with more than 2 decimals', async () => {
    const { user, ctx } = open();

    await user.clear(screen.getByLabelText(/Amount/));
    await user.type(screen.getByLabelText(/Amount/), '1.234');
    await user.click(screen.getByRole('button', { name: /Save changes/ }));

    expect(screen.getByLabelText(/Amount/)).toBeInvalid();
    expect(ctx.updateIndividualExpense).not.toHaveBeenCalled();
  });

  it('rejects more than 2 decimals even if the form is submitted anyway', async () => {
    const { user, ctx } = open();

    await user.clear(screen.getByLabelText(/Amount/));
    await user.type(screen.getByLabelText(/Amount/), '1.234');
    fireEvent.submit(screen.getByLabelText(/Amount/).closest('form'));

    expect(screen.getByRole('alert')).toHaveTextContent('Enter a positive amount with at most 2 decimal places.');
    expect(ctx.updateIndividualExpense).not.toHaveBeenCalled();
  });

  it('rejects a blank description', async () => {
    const { user, ctx } = open();

    await user.clear(screen.getByLabelText('Description'));
    await user.type(screen.getByLabelText('Description'), '  ');
    await user.click(screen.getByRole('button', { name: /Save changes/ }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a description.');
    expect(ctx.updateIndividualExpense).not.toHaveBeenCalled();
  });

  it('deletes after confirming', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Delete expense/ }));
    expect(screen.getByRole('alertdialog', { name: 'Delete expense?' })).toHaveTextContent('"Morning coffee" will be removed');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(ctx.deleteIndividualExpense).toHaveBeenCalledWith('p1');
    expect(ctx.closeModal).toHaveBeenCalled();
  });

  it('keeps the expense when delete is cancelled', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Delete expense/ }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(ctx.deleteIndividualExpense).not.toHaveBeenCalled();
    expect(ctx.closeModal).not.toHaveBeenCalled();
  });

  it('shows the server error when saving fails', async () => {
    const { user } = open({ updateIndividualExpense: vi.fn().mockRejectedValue(new Error('Date cannot be in the future.')) });

    await user.click(screen.getByRole('button', { name: /Save changes/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(screen.getByRole('button', { name: /Save changes/ })).toBeEnabled();
  });
});
