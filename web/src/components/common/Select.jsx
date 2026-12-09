import { useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { usePopover } from './usePopover';

/**
 * App-styled replacement for <select>.
 * options: [{ value, label, icon?: LucideIcon, disabled?: boolean }]
 * size: 'md' (form field), 'sm' (inside the date picker), 'compact' (header pill)
 */
export default function Select({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ariaLabel,
  id,
  size = 'md',
  align = 'start',
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrapRef = useRef(null);
  const popRef = useRef(null);
  const listId = useId();
  const up = usePopover(open, setOpen, wrapRef, popRef);

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = options[selectedIndex];
  const SelectedIcon = selected?.icon;

  const openMenu = () => {
    setActive(selectedIndex >= 0 ? selectedIndex : options.findIndex((o) => !o.disabled));
    setOpen(true);
  };

  const choose = (index) => {
    const option = options[index];
    if (!option || option.disabled) return;
    if (option.value !== value) onChange(option.value);
    setOpen(false);
  };

  const move = (from, step) => {
    for (let i = 1; i <= options.length; i++) {
      const next = (from + step * i + options.length * i) % options.length;
      if (!options[next].disabled) return next;
    }
    return from;
  };

  const onKeyDown = (e) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((a) => move(a, 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((a) => move(a, -1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(move(-1, 1));
        break;
      case 'End':
        e.preventDefault();
        setActive(move(options.length, -1));
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        break;
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        // Type a letter to jump to the next option starting with it.
        if (e.key.length === 1 && /\S/.test(e.key)) {
          const letter = e.key.toLowerCase();
          for (let i = 1; i <= options.length; i++) {
            const next = (active + i) % options.length;
            if (!options[next].disabled && String(options[next].label).toLowerCase().startsWith(letter)) {
              setActive(next);
              break;
            }
          }
        }
    }
  };

  return (
    <div ref={wrapRef} className={`select select-${size} ${className}`}>
      <button
        type="button"
        id={id}
        className="select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        {SelectedIcon && size === 'md' && <SelectedIcon size={18} className="select-lead" aria-hidden="true" />}
        <span className={`select-value ${selected ? '' : 'select-placeholder'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={size === 'md' ? 16 : 14} className="select-chevron" aria-hidden="true" />
      </button>

      {open && (
        <ul
          ref={popRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className={`select-menu ${up ? 'up' : ''} ${align === 'end' ? 'end' : ''}`}
        >
          {options.map((o, i) => {
            const Icon = o.icon;
            const isSelected = o.value === value;
            return (
              <li
                key={o.value}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isSelected}
                aria-disabled={o.disabled || undefined}
                className={`select-option ${i === active ? 'active' : ''} ${isSelected ? 'selected' : ''} ${o.disabled ? 'disabled' : ''}`}
                onMouseEnter={() => !o.disabled && setActive(i)}
                // mousedown keeps focus on the trigger, so keys keep working
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                {Icon && (
                  <span className="select-option-icon" aria-hidden="true">
                    <Icon size={16} />
                  </span>
                )}
                <span className="select-option-label">{o.label}</span>
                {isSelected && <Check size={18} className="select-check" aria-hidden="true" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
