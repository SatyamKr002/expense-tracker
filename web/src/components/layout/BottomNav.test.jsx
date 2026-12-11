import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import BottomNav from './BottomNav';
import { renderWithApp } from '../../test/renderWithApp';

describe('BottomNav', () => {
  it('marks the active tab', () => {
    renderWithApp(<BottomNav />, { activeTab: 'individual' });
    expect(screen.getByRole('button', { name: 'Personal' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Groups' })).not.toHaveAttribute('aria-current');
  });

  it('keeps Groups active while a group is open', () => {
    renderWithApp(<BottomNav />, { activeTab: 'activity', selectedGroupId: 'g-goa' });
    expect(screen.getByRole('button', { name: 'Groups' })).toHaveAttribute('aria-current', 'page');
  });

  it('closes the open group when switching tabs', async () => {
    const { user, ctx } = renderWithApp(<BottomNav />, { selectedGroupId: 'g-goa' });

    await user.click(screen.getByRole('button', { name: 'Activity' }));

    expect(ctx.setSelectedGroupId).toHaveBeenCalledWith(null);
    expect(ctx.setActiveTab).toHaveBeenCalledWith('activity');
  });
});
