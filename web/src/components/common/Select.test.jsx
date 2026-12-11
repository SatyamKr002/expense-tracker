import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Select from './Select';

const OPTIONS = [
  { value: 'food', label: 'Food' },
  { value: 'bills', label: 'Bills' },
  { value: 'travel', label: 'Travel', disabled: true },
  { value: 'other', label: 'Other' },
];

function Controlled({ initial = 'food', onChange = () => {}, ...props }) {
  const [value, setValue] = useState(initial);
  return (
    <Select
      ariaLabel="Category"
      value={value}
      options={OPTIONS}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
      {...props}
    />
  );
}

const trigger = () => screen.getByRole('button', { name: 'Category' });

describe('Select', () => {
  it('shows the selected label', () => {
    render(<Controlled initial="bills" />);
    expect(trigger()).toHaveTextContent('Bills');
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows the placeholder when nothing is selected', () => {
    render(<Select ariaLabel="Category" value="" options={OPTIONS} onChange={() => {}} placeholder="Pick one" />);
    expect(trigger()).toHaveTextContent('Pick one');
  });

  it('opens a listbox and picks an option with the mouse', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Food' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('option', { name: 'Other' }));

    expect(onChange).toHaveBeenCalledWith('other');
    expect(trigger()).toHaveTextContent('Other');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('does not call onChange for the option already chosen', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    await user.click(screen.getByRole('option', { name: 'Food' }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('ignores disabled options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    await user.click(screen.getByRole('option', { name: 'Travel' }));

    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('listbox')).toBeInTheDocument();
  });

  it('works with the keyboard and skips disabled options', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled initial="bills" onChange={onChange} />);

    trigger().focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith('other');
  });

  it('jumps to Home and End', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled initial="bills" onChange={onChange} />);

    trigger().focus();
    await user.keyboard('{Enter}{End}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('other');

    await user.keyboard('{Enter}{Home}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('food');
  });

  it('jumps to an option by its first letter', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    trigger().focus();
    await user.keyboard('{Enter}o{Enter}');

    expect(onChange).toHaveBeenCalledWith('other');
  });

  it('closes on Escape without changing the value', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    await user.click(trigger());
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('closes when clicking outside', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <Controlled />
        <p>Outside</p>
      </div>,
    );

    await user.click(trigger());
    await user.click(screen.getByText('Outside'));

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
