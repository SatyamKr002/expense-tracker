import { useEffect, useLayoutEffect, useState } from 'react';

/**
 * Shared behaviour for a field with a pop-up (dropdown, date picker):
 * closes on a click outside `wrapRef`, and opens upward when there is not
 * enough room below the field inside the scrolling area.
 */
export function usePopover(open, setOpen, wrapRef, popRef) {
  const [up, setUp] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open, setOpen, wrapRef]);

  useLayoutEffect(() => {
    if (!open || !wrapRef.current || !popRef.current) return;
    const field = wrapRef.current.getBoundingClientRect();
    const boundary =
      wrapRef.current.closest('.bottom-sheet, .scrollable-content')?.getBoundingClientRect() ??
      { top: 0, bottom: window.innerHeight };
    const need = popRef.current.offsetHeight + 8;
    const below = boundary.bottom - field.bottom;
    const above = field.top - boundary.top;
    setUp(below < need && above > below);
  }, [open, wrapRef, popRef]);

  return up;
}
