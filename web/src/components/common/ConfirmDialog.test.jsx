import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Trash2 } from 'lucide-react';
import { ConfirmDialogHost, ConfirmProvider } from './ConfirmDialog';
import { useConfirm } from './confirmContext';

function Asker({ options, onResult }) {
  const confirm = useConfirm();
  return (
    <button type="button" onClick={async () => onResult(await confirm(options))}>
      Ask
    </button>
  );
}

function setup(options = { title: 'Delete expense?', message: 'This cannot be undone.', confirmLabel: 'Delete' }) {
  const results = [];
  const user = userEvent.setup();
  render(
    <ConfirmProvider>
      <Asker options={options} onResult={(r) => results.push(r)} />
      <ConfirmDialogHost />
    </ConfirmProvider>,
  );
  return { user, results };
}

describe('confirm dialog', () => {
  it('shows the title, message and button labels', async () => {
    const { user } = setup({ title: 'Remove Rohan?', message: 'Rohan will be removed.', confirmLabel: 'Remove', danger: true, icon: Trash2 });

    await user.click(screen.getByRole('button', { name: 'Ask' }));

    const dialog = screen.getByRole('alertdialog', { name: 'Remove Rohan?' });
    expect(dialog).toHaveAccessibleDescription('Rohan will be removed.');
    expect(screen.getByRole('button', { name: 'Remove' })).toHaveClass('btn-danger');
  });

  it('resolves true when confirmed', async () => {
    const { user, results } = setup();

    await user.click(screen.getByRole('button', { name: 'Ask' }));
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(results).toEqual([true]);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('resolves false when cancelled', async () => {
    const { user, results } = setup();

    await user.click(screen.getByRole('button', { name: 'Ask' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(results).toEqual([false]);
  });

  it('focuses Cancel so Enter never confirms by accident', async () => {
    const { user, results } = setup();

    await user.click(screen.getByRole('button', { name: 'Ask' }));
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(results).toEqual([false]);
  });

  it('closes on Escape', async () => {
    const { user, results } = setup();

    await user.click(screen.getByRole('button', { name: 'Ask' }));
    await user.keyboard('{Escape}');

    expect(results).toEqual([false]);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('closes when the backdrop is clicked', async () => {
    const { user, results } = setup();

    await user.click(screen.getByRole('button', { name: 'Ask' }));
    await user.click(document.querySelector('.confirm-overlay'));

    expect(results).toEqual([false]);
  });

  it('uses default labels', async () => {
    const { user } = setup({ title: 'Sure?' });

    await user.click(screen.getByRole('button', { name: 'Ask' }));

    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveClass('btn-primary');
  });

  it('throws a helpful error outside the provider', () => {
    const quiet = console.error;
    console.error = () => {};
    expect(() => render(<Asker options={{}} onResult={() => {}} />)).toThrow('useConfirm must be used inside <ConfirmProvider>');
    console.error = quiet;
  });
});
