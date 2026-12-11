import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CreateGroupModal from './CreateGroupModal';
import { ROHAN, renderWithApp } from '../../test/renderWithApp';

const nameInput = () => screen.getByPlaceholderText('e.g. Summer Goa Trip, Roommates');
const emailInput = () => screen.getByPlaceholderText('friend@example.com');

describe('CreateGroupModal', () => {
  it('creates a group and opens it', async () => {
    const { user, ctx } = renderWithApp(<CreateGroupModal />);

    await user.type(nameInput(), 'Goa Trip');
    await user.click(screen.getByRole('button', { name: /Create group/ }));

    expect(ctx.createGroup).toHaveBeenCalledWith('Goa Trip', []);
    expect(ctx.closeModal).toHaveBeenCalled();
    expect(ctx.setSelectedGroupId).toHaveBeenCalledWith('g-new');
  });

  it('adds members by email before creating', async () => {
    const findUserByEmail = vi.fn().mockResolvedValue(ROHAN);
    const { user, ctx } = renderWithApp(<CreateGroupModal />, { findUserByEmail });

    await user.type(nameInput(), 'Goa Trip');
    await user.type(emailInput(), '  Rohan@Example.com {Enter}');

    expect(findUserByEmail).toHaveBeenCalledWith('rohan@example.com');
    expect(screen.getByText('rohan@example.com')).toBeInTheDocument();
    expect(emailInput()).toHaveValue('');

    await user.click(screen.getByRole('button', { name: /Create group/ }));
    expect(ctx.createGroup).toHaveBeenCalledWith('Goa Trip', [ROHAN]);
  });

  it('does not add yourself', async () => {
    const { user, ctx } = renderWithApp(<CreateGroupModal />);

    await user.type(emailInput(), 'satyam@example.com{Enter}');

    expect(screen.getByRole('alert')).toHaveTextContent('You are added to the group automatically.');
    expect(ctx.findUserByEmail).not.toHaveBeenCalled();
  });

  it('does not add the same person twice', async () => {
    const findUserByEmail = vi.fn().mockResolvedValue(ROHAN);
    const { user } = renderWithApp(<CreateGroupModal />, { findUserByEmail });

    await user.type(emailInput(), 'rohan@example.com{Enter}');
    await user.type(emailInput(), 'rohan@example.com{Enter}');

    expect(findUserByEmail).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent('That person is already in the list.');
  });

  it('shows an error for an unknown email', async () => {
    const findUserByEmail = vi.fn().mockRejectedValue(new Error('No user with that email.'));
    const { user } = renderWithApp(<CreateGroupModal />, { findUserByEmail });

    await user.type(emailInput(), 'nobody@example.com{Enter}');

    expect(await screen.findByRole('alert')).toHaveTextContent('No user with that email.');
    expect(emailInput()).toHaveValue('nobody@example.com');
  });

  it('removes a member from the list', async () => {
    const findUserByEmail = vi.fn().mockResolvedValue(ROHAN);
    const { user } = renderWithApp(<CreateGroupModal />, { findUserByEmail });

    await user.type(emailInput(), 'rohan@example.com{Enter}');
    await user.click(screen.getByRole('button', { name: 'Remove' }));

    expect(screen.queryByText('rohan@example.com')).not.toBeInTheDocument();
  });

  it('keeps the sheet open when some members could not be added', async () => {
    const createGroup = vi.fn().mockResolvedValue({ group: { id: 'g-new' }, failures: ['rohan@example.com: Already a member'] });
    const { user, ctx } = renderWithApp(<CreateGroupModal />, { createGroup });

    await user.type(nameInput(), 'Goa Trip');
    await user.click(screen.getByRole('button', { name: /Create group/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Group created, but some members could not be added: rohan@example.com: Already a member');
    expect(ctx.closeModal).not.toHaveBeenCalled();
  });
});
