import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DatePicker from './DatePicker';

const label = (y, m, d) =>
  new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

function Controlled({ initial = '2026-12-10', max, onChange = () => {} }) {
  const [value, setValue] = useState(initial);
  return (
    <DatePicker
      value={value}
      max={max}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

const trigger = () => screen.getByRole('button', { name: /^Date:/ });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10, 12, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DatePicker', () => {
  it('shows the chosen day on the button', () => {
    render(<Controlled />);
    expect(trigger()).toHaveAccessibleName(`Date: ${label(2026, 12, 10)}`);
  });

  it('opens a calendar for the chosen month and picks a day', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    const calendar = screen.getByRole('dialog', { name: 'Choose date' });
    expect(within(calendar).getByRole('gridcell', { name: label(2026, 12, 10) })).toHaveAttribute('aria-selected', 'true');

    await user.click(within(calendar).getByRole('gridcell', { name: label(2026, 12, 3) }));

    expect(onChange).toHaveBeenCalledWith('2026-12-03');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });

  it('marks today', async () => {
    const user = userEvent.setup();
    render(<Controlled initial="2026-12-01" />);

    await user.click(trigger());

    expect(screen.getByRole('gridcell', { name: label(2026, 12, 10) })).toHaveAttribute('aria-current', 'date');
  });

  it('does not allow days after max', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled max="2026-12-10" onChange={onChange} />);

    await user.click(trigger());
    const future = screen.getByRole('gridcell', { name: label(2026, 12, 11) });
    expect(future).toHaveAttribute('aria-disabled', 'true');
    await user.click(future);

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
  });

  it('moves between months', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByRole('button', { name: 'Month' })).toHaveTextContent('Nov');

    await user.click(screen.getByRole('gridcell', { name: label(2026, 11, 20) }));
    expect(onChange).toHaveBeenCalledWith('2026-11-20');
  });

  it('has Today and Yesterday shortcuts', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled initial="2026-11-01" onChange={onChange} />);

    await user.click(trigger());
    await user.click(screen.getByRole('button', { name: 'Yesterday' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-09');

    await user.click(trigger());
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-10');
  });

  it('moves with arrow keys and picks with Enter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    expect(screen.getByRole('gridcell', { name: label(2026, 12, 10) })).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowUp}{Enter}');

    expect(onChange).toHaveBeenCalledWith('2026-12-02');
  });

  it('crosses into the previous month with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled initial="2026-12-01" onChange={onChange} />);

    await user.click(trigger());
    await user.keyboard('{ArrowLeft}{Enter}');

    expect(onChange).toHaveBeenCalledWith('2026-11-30');
  });

  it('closes on Escape', async () => {
    const user = userEvent.setup();
    render(<Controlled />);

    await user.click(trigger());
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger()).toHaveFocus();
  });
});
