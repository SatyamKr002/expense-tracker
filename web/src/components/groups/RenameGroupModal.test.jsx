import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RenameGroupModal from './RenameGroupModal';
import { GROUP, renderWithApp } from '../../test/renderWithApp';

const open = (overrides = {}) => renderWithApp(<RenameGroupModal />, { modalData: { groupId: GROUP.id }, ...overrides });

describe('RenameGroupModal', () => {
  it('starts with the current name and a character count', () => {
    open();
    expect(screen.getByLabelText('Group name')).toHaveValue('Goa Trip');
    expect(screen.getByText('8 / 150')).toBeInTheDocument();
  });

  it('saves the trimmed new name', async () => {
    const { user, ctx } = open();

    await user.clear(screen.getByLabelText('Group name'));
    await user.type(screen.getByLabelText('Group name'), '  Goa Trip 2026  ');
    await user.click(screen.getByRole('button', { name: /Save name/ }));

    expect(ctx.renameGroup).toHaveBeenCalledWith(GROUP.id, 'Goa Trip 2026');
    expect(ctx.closeModal).toHaveBeenCalled();
  });

  it('just closes when the name did not change', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Save name/ }));

    expect(ctx.renameGroup).not.toHaveBeenCalled();
    expect(ctx.closeModal).toHaveBeenCalled();
  });

  it('rejects a blank name', async () => {
    const { user, ctx } = open();

    await user.clear(screen.getByLabelText('Group name'));
    await user.type(screen.getByLabelText('Group name'), '   ');
    await user.click(screen.getByRole('button', { name: /Save name/ }));

    expect(screen.getByRole('alert')).toHaveTextContent('Please enter a group name.');
    expect(ctx.renameGroup).not.toHaveBeenCalled();
  });

  it('limits the name to 150 characters', () => {
    open();
    expect(screen.getByLabelText('Group name')).toHaveAttribute('maxLength', '150');
  });

  it('shows the server error and stays open', async () => {
    const { user, ctx } = open({ renameGroup: vi.fn().mockRejectedValue(new Error('Only the group creator can rename it.')) });

    await user.type(screen.getByLabelText('Group name'), '!');
    await user.click(screen.getByRole('button', { name: /Save name/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only the group creator can rename it.');
    expect(ctx.closeModal).not.toHaveBeenCalled();
  });
});
