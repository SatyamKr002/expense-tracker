import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Header from './Header';
import { GROUP, renderWithApp } from '../../test/renderWithApp';

describe('Header', () => {
  it('greets you by first name with the tab title', () => {
    renderWithApp(<Header />, { currentUser: { id: 'u', name: 'Satyam Kumar', email: 'a@b.c' }, activeTab: 'friends' });
    expect(screen.getByText('Hi, Satyam')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Balances' })).toBeInTheDocument();
  });

  it('hides the user and sign out until the session has a token', () => {
    renderWithApp(<Header />, { token: null, restoringSession: true });

    expect(screen.queryByText(/^Hi,/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Currency' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
  });

  it('shows a back button inside a group', async () => {
    const { user, ctx } = renderWithApp(<Header />, { selectedGroupId: GROUP.id });

    await user.click(screen.getByRole('button', { name: 'Back to groups' }));

    expect(ctx.setSelectedGroupId).toHaveBeenCalledWith(null);
  });

  it('changes the currency', async () => {
    const { user, ctx } = renderWithApp(<Header />);

    await user.click(screen.getByRole('button', { name: 'Currency' }));
    await user.click(screen.getByRole('option', { name: '$' }));

    expect(ctx.setCurrency).toHaveBeenCalledWith('$');
  });

  it('toggles the theme and the layout', async () => {
    const { user, ctx } = renderWithApp(<Header />, { theme: 'dark', isMobileFrame: true });

    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    await user.click(screen.getByRole('button', { name: 'Expand layout' }));

    expect(ctx.toggleTheme).toHaveBeenCalled();
    expect(ctx.setIsMobileFrame).toHaveBeenCalledWith(false);
  });

  it('signs out only after confirming', async () => {
    const { user, ctx } = renderWithApp(<Header />);

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(ctx.logoutUser).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await user.click(screen.getAllByRole('button', { name: 'Sign out' }).at(-1));
    expect(ctx.logoutUser).toHaveBeenCalled();
  });

  it('hides account controls when signed out', () => {
    renderWithApp(<Header />, { currentUser: null });
    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Currency' })).not.toBeInTheDocument();
  });
});
