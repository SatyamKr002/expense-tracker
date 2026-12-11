import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExpenseProvider } from './ExpenseContext';
import { useExpense } from './useExpense';
import * as api from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  const names = [
    'loginApi',
    'registerApi',
    'logoutApi',
    'refreshAccessToken',
    'lookupUserApi',
    'fetchMyGroupsApi',
    'fetchGroupDetailsApi',
    'fetchGroupExpensesApi',
    'fetchGroupSettlementsApi',
    'fetchGroupBalancesApi',
    'createGroupApi',
    'addGroupMemberApi',
    'removeGroupMemberApi',
    'renameGroupApi',
    'deleteGroupApi',
    'createExpenseApi',
    'updateExpenseApi',
    'deleteExpenseApi',
    'createSettlementApi',
    'deleteSettlementApi',
    'createPersonalExpenseApi',
    'updatePersonalExpenseApi',
    'deletePersonalExpenseApi',
  ];
  return { ...actual, ...Object.fromEntries(names.map((n) => [n, vi.fn()])) };
});

let nextUser = 0;
const newUser = () => {
  nextUser += 1;
  return { userId: `u-${nextUser}`, name: 'Satyam Kumar', email: `s${nextUser}@example.com`, accessToken: `token-${nextUser}` };
};

const GOA = { id: 'g-goa', name: 'Goa Trip', createdByUserId: 'u-x', memberCount: 2 };
const expenseItems = (from, count) =>
  Array.from({ length: count }, (_, i) => ({ id: `e${from + i}`, groupId: GOA.id, amount: 100, splits: [] }));

function signIn(user = newUser()) {
  api.refreshAccessToken.mockResolvedValue(user.accessToken);
  localStorage.setItem('currentUser', JSON.stringify({ id: user.userId, name: user.name, email: user.email }));
  return user;
}

const renderContext = () => renderHook(() => useExpense(), { wrapper: ExpenseProvider });

async function renderLoaded() {
  const view = renderContext();
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  await waitFor(() => expect(view.result.current.getGroupById(GOA.id)?.members).toHaveLength(2));
  return view;
}

beforeEach(() => {
  api.setAccessToken(null);
  api.refreshAccessToken.mockResolvedValue(null);
  api.fetchMyGroupsApi.mockResolvedValue([GOA]);
  api.fetchGroupDetailsApi.mockResolvedValue({
    ...GOA,
    totalSpent: 2500,
    expenseCount: 25,
    members: [
      { userId: 'u-x', name: 'Rohan', email: 'r@x.com' },
      { userId: 'u-y', name: 'Priya', email: 'p@x.com' },
    ],
  });
  api.fetchGroupExpensesApi.mockImplementation(async (groupId, { page, pageSize }) => ({
    items: expenseItems((page - 1) * pageSize, Math.max(0, Math.min(pageSize, 25 - (page - 1) * pageSize))),
    page,
    pageSize,
    totalCount: 25,
  }));
  api.fetchGroupSettlementsApi.mockResolvedValue([]);
  api.fetchGroupBalancesApi.mockResolvedValue({
    balances: [
      { userId: 'u-x', balance: 50 },
      { userId: 'u-y', balance: -50 },
    ],
    debts: [{ fromUserId: 'u-y', toUserId: 'u-x', amount: 50 }],
  });
  api.logoutApi.mockResolvedValue(null);
});

describe('session', () => {
  it('starts signed out and loads nothing', () => {
    const { result } = renderContext();
    expect(result.current.token).toBeNull();
    expect(result.current.currentUser).toBeNull();
    expect(result.current.restoringSession).toBe(false);
    expect(api.refreshAccessToken).not.toHaveBeenCalled();
    expect(api.fetchMyGroupsApi).not.toHaveBeenCalled();
  });

  it('restores a saved session from the refresh cookie', async () => {
    const user = signIn();
    const { result } = renderContext();

    expect(result.current.restoringSession).toBe(true);
    expect(result.current.token).toBeNull();

    await waitFor(() => expect(result.current.restoringSession).toBe(false));
    expect(api.refreshAccessToken).toHaveBeenCalledWith(null);
    expect(result.current.token).toBe(user.accessToken);
    expect(result.current.currentUserId).toBe(user.userId);
    await waitFor(() => expect(result.current.groups).toEqual([GOA]));
  });

  it('signs out when a saved session cannot be renewed', async () => {
    signIn();
    api.refreshAccessToken.mockResolvedValue(null);
    const { result } = renderContext();

    await waitFor(() => expect(result.current.restoringSession).toBe(false));
    expect(result.current.token).toBeNull();
    expect(result.current.currentUser).toBeNull();
    expect(localStorage.getItem('currentUser')).toBeNull();
    expect(api.fetchMyGroupsApi).not.toHaveBeenCalled();
  });

  it('signs in, remembers the session and loads groups', async () => {
    const user = newUser();
    api.loginApi.mockResolvedValue(user);
    const { result } = renderContext();

    await act(() => result.current.loginUser('a@b.com', 'secret123'));

    expect(api.loginApi).toHaveBeenCalledWith('a@b.com', 'secret123');
    expect(result.current.currentUser).toEqual({ id: user.userId, name: user.name, email: user.email });
    expect(api.getAccessToken()).toBe(user.accessToken);
    expect(localStorage.getItem('token')).toBeNull();
    expect(JSON.parse(localStorage.getItem('currentUser')).id).toBe(user.userId);
    await waitFor(() => expect(result.current.groups).toEqual([GOA]));
  });

  it('registers and starts a session', async () => {
    const user = newUser();
    api.registerApi.mockResolvedValue(user);
    const { result } = renderContext();

    await act(() => result.current.registerUser('Satyam', 'a@b.com', 'secret123'));

    expect(api.registerApi).toHaveBeenCalledWith('Satyam', 'a@b.com', 'secret123');
    expect(result.current.currentUserId).toBe(user.userId);
  });

  it('signs out locally even when the server cannot be reached', async () => {
    signIn();
    api.logoutApi.mockRejectedValue(new Error('offline'));
    const { result } = await renderLoaded();

    await act(() => result.current.logoutUser());

    expect(result.current.token).toBeNull();
    expect(result.current.groups).toEqual([]);
    expect(api.getAccessToken()).toBeNull();
    expect(localStorage.getItem('currentUser')).toBeNull();
  });

  it('signs out when the session expires', async () => {
    signIn();
    const { result } = await renderLoaded();
    act(() => result.current.setSelectedGroupId(GOA.id));

    act(() => {
      window.dispatchEvent(new Event(api.AUTH_EXPIRED_EVENT));
    });

    expect(result.current.currentUser).toBeNull();
    expect(result.current.selectedGroupId).toBeNull();
    expect(result.current.activeTab).toBe('groups');
  });
});

describe('loading groups', () => {
  it('loads each group with its first page of expenses, balances and debts', async () => {
    signIn();
    const { result } = await renderLoaded();

    expect(api.fetchGroupExpensesApi).toHaveBeenCalledWith(GOA.id, { page: 1, pageSize: 20 });
    expect(result.current.getGroupExpenses(GOA.id)).toHaveLength(20);
    expect(result.current.getGroupExpensesTotal(GOA.id)).toBe(25);
    expect(result.current.getGroupById(GOA.id)).toMatchObject({ name: 'Goa Trip', totalSpent: 2500 });
    expect(result.current.getGroupBalances(GOA.id)).toEqual({ 'u-x': 50, 'u-y': -50 });
    expect(result.current.getGroupDebts(GOA.id)).toEqual([{ from: 'u-y', to: 'u-x', amount: 50, groupId: GOA.id }]);
    expect(result.current.allExpenses).toHaveLength(20);
  });

  it('knows members by id and falls back for people who left', async () => {
    signIn();
    const { result } = await renderLoaded();

    expect(result.current.getUserById('u-x').name).toBe('Rohan');
    expect(result.current.getUserById('u-gone')).toEqual({ id: 'u-gone', name: 'Former member', email: '' });
  });

  it('shows a load error', async () => {
    signIn();
    api.fetchMyGroupsApi.mockRejectedValue(Object.assign(new Error('Cannot reach the server.'), { status: undefined }));
    const { result } = renderContext();

    await waitFor(() => expect(result.current.loadError).toBe('Cannot reach the server.'));
    expect(result.current.loading).toBe(false);
  });

  it('does not show an error for 401, sign-out handles it', async () => {
    signIn();
    api.fetchMyGroupsApi.mockRejectedValue(Object.assign(new Error('Unauthorized'), { status: 401 }));
    const { result } = renderContext();

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.loadError).toBe('');
  });

  it('loads the next page of expenses and adds it to the list', async () => {
    signIn();
    const { result } = await renderLoaded();

    await act(() => result.current.loadMoreGroupExpenses(GOA.id));

    expect(api.fetchGroupExpensesApi).toHaveBeenLastCalledWith(GOA.id, { page: 2, pageSize: 20 });
    expect(result.current.getGroupExpenses(GOA.id)).toHaveLength(25);
    expect(new Set(result.current.getGroupExpenses(GOA.id).map((e) => e.id)).size).toBe(25);
  });

  it('keeps the loaded expenses after a change reloads the group', async () => {
    signIn();
    const { result } = await renderLoaded();
    await act(() => result.current.loadMoreGroupExpenses(GOA.id));

    await act(() => result.current.addExpense(GOA.id, { description: 'Taxi' }));

    expect(api.createExpenseApi).toHaveBeenCalledWith(GOA.id, { description: 'Taxi' });
    expect(api.fetchGroupExpensesApi).toHaveBeenLastCalledWith(GOA.id, { page: 1, pageSize: 40 });
    expect(result.current.getGroupExpenses(GOA.id)).toHaveLength(25);
  });
});

describe('group actions', () => {
  it('records a payment and returns it so it can be undone', async () => {
    signIn();
    api.createSettlementApi.mockResolvedValue({ id: 's1' });
    const { result } = await renderLoaded();

    let created;
    await act(async () => {
      created = await result.current.addSettlement(GOA.id, { amount: 50 });
    });
    await act(() => result.current.deleteSettlement(GOA.id, created.id));

    expect(created).toEqual({ id: 's1' });
    expect(api.deleteSettlementApi).toHaveBeenCalledWith('s1');
    expect(api.fetchGroupBalancesApi).toHaveBeenCalledTimes(3);
  });

  it('renames a group and reloads the list', async () => {
    signIn();
    const { result } = await renderLoaded();
    api.fetchMyGroupsApi.mockResolvedValue([{ ...GOA, name: 'Goa 2026' }]);

    await act(() => result.current.renameGroup(GOA.id, '  Goa 2026 '));

    expect(api.renameGroupApi).toHaveBeenCalledWith(GOA.id, 'Goa 2026');
    expect(result.current.groups[0].name).toBe('Goa 2026');
  });

  it('deletes a group and leaves it', async () => {
    signIn();
    const { result } = await renderLoaded();
    act(() => result.current.setSelectedGroupId(GOA.id));

    await act(() => result.current.deleteGroup(GOA.id));

    expect(api.deleteGroupApi).toHaveBeenCalledWith(GOA.id);
    expect(result.current.selectedGroupId).toBeNull();
    expect(result.current.groups).toEqual([]);
    expect(result.current.getGroupById(GOA.id)).toBeNull();
  });

  it('leaves the group view when you leave the group', async () => {
    const me = signIn();
    const { result } = await renderLoaded();
    act(() => result.current.setSelectedGroupId(GOA.id));
    api.fetchMyGroupsApi.mockResolvedValue([]);

    await act(() => result.current.removeMember(GOA.id, me.userId));

    expect(api.removeGroupMemberApi).toHaveBeenCalledWith(GOA.id, me.userId);
    expect(result.current.selectedGroupId).toBeNull();
    await waitFor(() => expect(result.current.groups).toEqual([]));
  });

  it('creates a group and reports members it could not add', async () => {
    signIn();
    api.createGroupApi.mockResolvedValue({ id: 'g-new' });
    api.addGroupMemberApi.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('Already a member'));
    const { result } = await renderLoaded();

    let outcome;
    await act(async () => {
      outcome = await result.current.createGroup(' Flat ', [
        { id: 'u-x', email: 'r@x.com' },
        { id: 'u-y', email: 'p@x.com' },
      ]);
    });

    expect(api.createGroupApi).toHaveBeenCalledWith('Flat');
    expect(outcome).toEqual({ group: { id: 'g-new' }, failures: ['p@x.com: Already a member'] });
  });
});

describe('personal expenses', () => {
  it('bumps personalVersion so the Personal tab reloads', async () => {
    signIn();
    api.createPersonalExpenseApi.mockResolvedValue({ id: 'p1' });
    api.updatePersonalExpenseApi.mockResolvedValue({ id: 'p1' });
    const { result } = await renderLoaded();
    const start = result.current.personalVersion;

    await act(() => result.current.addIndividualExpense({ description: 'Coffee' }));
    await act(() => result.current.updateIndividualExpense('p1', { description: 'Tea' }));
    await act(() => result.current.deleteIndividualExpense('p1'));

    expect(result.current.personalVersion).toBe(start + 3);
    expect(api.deletePersonalExpenseApi).toHaveBeenCalledWith('p1');
  });

  it('moves expenses saved in the browser by old versions to the server', async () => {
    const me = signIn();
    localStorage.setItem(
      `personal_expenses_${me.userId}`,
      JSON.stringify([
        { description: 'Coffee', amount: '180', category: 'Food', date: '2026-01-02' },
        { description: '', amount: '-1' },
      ]),
    );
    api.createPersonalExpenseApi
      .mockResolvedValueOnce({ id: 'p1' })
      .mockRejectedValueOnce(Object.assign(new Error('Invalid'), { status: 400 }));

    const { result } = await renderLoaded();

    expect(api.createPersonalExpenseApi).toHaveBeenCalledWith({
      description: 'Coffee',
      amount: 180,
      category: 'Food',
      notes: null,
      date: '2026-01-02',
    });
    expect(localStorage.getItem(`personal_expenses_${me.userId}`)).toBeNull();
    expect(JSON.parse(localStorage.getItem(`personal_expenses_unsynced_${me.userId}`))).toHaveLength(1);
    expect(result.current.unsyncedPersonalCount).toBe(1);
  });

  it('keeps old entries for later when the server cannot be reached', async () => {
    const me = signIn();
    const key = `personal_expenses_${me.userId}`;
    localStorage.setItem(key, JSON.stringify([{ description: 'Coffee', amount: 180 }]));
    api.createPersonalExpenseApi.mockRejectedValue(new Error('offline'));

    await renderLoaded();

    expect(JSON.parse(localStorage.getItem(key))).toHaveLength(1);
  });
});

describe('ui state', () => {
  it('opens and closes modals with their data', () => {
    const { result } = renderContext();

    act(() => result.current.openModal('settleUp', { groupId: GOA.id }));
    expect(result.current.activeModal).toBe('settleUp');
    expect(result.current.modalData).toEqual({ groupId: GOA.id });

    act(() => result.current.closeModal());
    expect(result.current.activeModal).toBeNull();
    expect(result.current.modalData).toBeNull();
  });

  it('remembers the theme and currency', () => {
    const { result } = renderContext();

    act(() => result.current.toggleTheme());
    act(() => result.current.setCurrency('$'));

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(localStorage.getItem('currency')).toBe('$');
  });

  it('hides a toast after six seconds', () => {
    vi.useFakeTimers();
    const { result } = renderContext();

    act(() => result.current.showToast({ message: 'Payment recorded', actionLabel: 'Undo' }));
    expect(result.current.toast).toMatchObject({ message: 'Payment recorded', actionLabel: 'Undo' });

    act(() => vi.advanceTimersByTime(5999));
    expect(result.current.toast).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.toast).toBeNull();
  });

  it('uses a custom duration and a new toast replaces the old one', () => {
    vi.useFakeTimers();
    const { result } = renderContext();

    act(() => result.current.showToast({ message: 'First' }));
    act(() => vi.advanceTimersByTime(5000));
    act(() => result.current.showToast({ message: 'Second', duration: 3000 }));
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.toast.message).toBe('Second');
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current.toast).toBeNull();
  });

  it('dismisses a toast right away', () => {
    const { result } = renderContext();

    act(() => result.current.showToast({ message: 'Hi' }));
    act(() => result.current.dismissToast());

    expect(result.current.toast).toBeNull();
  });
});

describe('useExpense', () => {
  it('throws outside the provider', () => {
    const quiet = console.error;
    console.error = () => {};
    expect(() => renderHook(() => useExpense())).toThrow('useExpense must be used within an ExpenseProvider');
    console.error = quiet;
  });
});
