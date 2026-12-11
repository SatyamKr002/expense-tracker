import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import SmartExpenseInput from './SmartExpenseInput';
import { parseExpenseTextApi } from '../../services/api';

vi.mock('../../services/api', () => ({ parseExpenseTextApi: vi.fn() }));

const setup = (onParsed = vi.fn(() => true), groupId = 'g1') => {
  const user = userEvent.setup();
  render(<SmartExpenseInput groupId={groupId} onParsed={onParsed} />);
  return { user, onParsed, input: screen.getByLabelText('Describe the expense') };
};

describe('SmartExpenseInput', () => {
  it('disables Fill until something is typed', async () => {
    const { user, input } = setup();

    expect(screen.getByRole('button', { name: 'Fill' })).toBeDisabled();
    await user.type(input, 'pizza 450');
    expect(screen.getByRole('button', { name: 'Fill' })).toBeEnabled();
  });

  it('sends the text and hands the result to the form', async () => {
    const result = { amount: 450, description: 'Pizza', source: 'ai' };
    parseExpenseTextApi.mockResolvedValueOnce(result);
    const { user, input, onParsed } = setup();

    await user.type(input, '  pizza 450 at dominos {Enter}');

    expect(parseExpenseTextApi).toHaveBeenCalledWith('pizza 450 at dominos', 'g1');
    expect(onParsed).toHaveBeenCalledWith(result);
    expect(screen.getByRole('status')).toHaveTextContent('Filled by AI. Check the details, then save.');
  });

  it('says when the basic parser filled the form', async () => {
    parseExpenseTextApi.mockResolvedValueOnce({ amount: 500, source: 'rules' });
    const { user, input } = setup();

    await user.type(input, '500 petrol');
    await user.click(screen.getByRole('button', { name: 'Fill' }));

    expect(screen.getByRole('status')).toHaveTextContent('Filled by the basic parser');
  });

  it('warns when nothing useful came back', async () => {
    parseExpenseTextApi.mockResolvedValueOnce({ source: 'rules' });
    const { user, input } = setup(vi.fn(() => false));

    await user.type(input, 'hello{Enter}');

    expect(screen.getByRole('status')).toHaveTextContent("Couldn't find an amount or description. Try rephrasing.");
  });

  it('shows the error when the request fails', async () => {
    parseExpenseTextApi.mockRejectedValueOnce(new Error('AI is busy, try again.'));
    const { user, input, onParsed } = setup();

    await user.type(input, 'pizza 450{Enter}');

    expect(screen.getByRole('status')).toHaveTextContent('AI is busy, try again.');
    expect(onParsed).not.toHaveBeenCalled();
  });

  it('ignores blank text', async () => {
    const { user, input } = setup();

    await user.type(input, '   {Enter}');

    expect(parseExpenseTextApi).not.toHaveBeenCalled();
  });

  it('hides the mic when the browser has no speech recognition', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Speak' })).not.toBeInTheDocument();
  });
});
