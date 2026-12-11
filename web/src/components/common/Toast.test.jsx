import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ToastHost from './Toast';
import { renderWithApp } from '../../test/renderWithApp';

describe('Toast', () => {
  it('renders nothing without a toast', () => {
    renderWithApp(<ToastHost />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('shows the message and runs the action', async () => {
    const onAction = vi.fn();
    const { user, ctx } = renderWithApp(<ToastHost />, {
      toast: { id: 1, message: 'Payment of ₹900 recorded', actionLabel: 'Undo', onAction },
    });

    expect(screen.getByRole('status')).toHaveTextContent('Payment of ₹900 recorded');
    await user.click(screen.getByRole('button', { name: 'Undo' }));

    expect(ctx.dismissToast).toHaveBeenCalled();
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('offers a close button when there is no action', async () => {
    const { user, ctx } = renderWithApp(<ToastHost />, { toast: { id: 2, message: 'Payment removed' } });

    await user.click(screen.getByRole('button', { name: 'Dismiss' }));

    expect(ctx.dismissToast).toHaveBeenCalled();
  });
});
