import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import GroupList from './GroupList';
import { GROUP, ME, renderWithApp } from '../../test/renderWithApp';

const FLAT = { ...GROUP, id: 'g-flat', name: 'Flat', memberCount: 2 };
const DINNER = { ...GROUP, id: 'g-dinner', name: 'Dinner club', memberCount: 1 };

const balances = { [GROUP.id]: { [ME.id]: 1200 }, [FLAT.id]: { [ME.id]: -450.5 }, [DINNER.id]: {} };

const open = (overrides = {}) =>
  renderWithApp(<GroupList />, {
    groups: [GROUP, FLAT, DINNER],
    getGroupBalances: (id) => balances[id] ?? {},
    ...overrides,
  });

describe('GroupList', () => {
  it('adds up what you are owed and what you owe', () => {
    open();
    expect(screen.getByText("Overall, you're owed")).toBeInTheDocument();
    expect(screen.getByText('₹749.50')).toBeInTheDocument();
    expect(screen.getByText('Owed to you').nextSibling).toHaveTextContent('₹1,200');
    expect(screen.getByText('You owe').nextSibling).toHaveTextContent('₹450.50');
    expect(screen.getByRole('heading', { name: '3 groups' })).toBeInTheDocument();
  });

  it('shows each group with your balance in it', () => {
    open();
    expect(screen.getByRole('button', { name: /Goa Trip/ })).toHaveTextContent("+₹1,200you're owed");
    expect(screen.getByRole('button', { name: /Flat/ })).toHaveTextContent('−₹450.50you owe');
    expect(screen.getByRole('button', { name: /Dinner club/ })).toHaveTextContent('settled');
    expect(screen.getByRole('button', { name: /Dinner club/ })).toHaveTextContent('1 person');
  });

  it('says when you owe overall', () => {
    open({ getGroupBalances: (id) => (id === FLAT.id ? { [ME.id]: -100 } : {}) });
    expect(screen.getByText('Overall, you owe')).toBeInTheDocument();
  });

  it('opens a group', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /Flat/ }));

    expect(ctx.setSelectedGroupId).toHaveBeenCalledWith(FLAT.id);
  });

  it('opens the new group sheet', async () => {
    const { user, ctx } = open();

    await user.click(screen.getByRole('button', { name: /New group/ }));

    expect(ctx.openModal).toHaveBeenCalledWith('createGroup');
  });

  it('invites you to create the first group', async () => {
    const { user, ctx } = open({ groups: [] });

    expect(screen.getByRole('heading', { name: 'No groups yet' })).toBeInTheDocument();
    expect(screen.getByText("You're all settled up")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Create a group/ }));

    expect(ctx.openModal).toHaveBeenCalledWith('createGroup');
  });

  it('shows a loading message before groups arrive', () => {
    open({ groups: [], loading: true });
    expect(screen.getByText('Loading your groups…')).toBeInTheDocument();
  });
});
