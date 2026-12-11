import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { ExpenseContext } from '../context/useExpense';
import { ConfirmDialogHost, ConfirmProvider } from '../components/common/ConfirmDialog';

export const ME = { id: 'u-me', name: 'Satyam', email: 'satyam@example.com' };
export const ROHAN = { id: 'u-rohan', name: 'Rohan', email: 'rohan@example.com' };
export const PRIYA = { id: 'u-priya', name: 'Priya', email: 'priya@example.com' };

export const member = (user, joinedAt = '2026-12-01T10:00:00Z') => ({
  userId: user.id,
  name: user.name,
  email: user.email,
  joinedAt,
});

export const GROUP = {
  id: 'g-goa',
  name: 'Goa Trip',
  createdByUserId: ME.id,
  createdAt: '2026-12-01T10:00:00Z',
  memberCount: 3,
  members: [member(ME), member(ROHAN), member(PRIYA)],
  expenseCount: 0,
  totalSpent: 0,
};

const users = { [ME.id]: ME, [ROHAN.id]: ROHAN, [PRIYA.id]: PRIYA };

export function makeContext(overrides = {}) {
  const groups = overrides.groups ?? [GROUP];
  return {
    token: 'token',
    currentUser: ME,
    currentUserId: ME.id,
    currency: '₹',
    groups,
    loading: false,
    loadError: '',
    selectedGroupId: null,
    setSelectedGroupId: vi.fn(),
    activeTab: 'groups',
    setActiveTab: vi.fn(),
    modalData: null,
    activeModal: null,
    openModal: vi.fn(),
    closeModal: vi.fn(),
    getUserById: (id) => users[id] ?? { id, name: 'Former member', email: '' },
    getGroupById: (id) => groups.find((g) => g.id === id) ?? null,
    getGroupBalances: () => ({}),
    getGroupDebts: () => [],
    getGroupExpenses: () => [],
    getGroupExpensesTotal: () => 0,
    getGroupSettlements: () => [],
    allExpenses: [],
    allSettlements: [],
    loadMoreGroupExpenses: vi.fn().mockResolvedValue(),
    loginUser: vi.fn().mockResolvedValue(),
    registerUser: vi.fn().mockResolvedValue(),
    logoutUser: vi.fn(),
    refreshAll: vi.fn(),
    findUserByEmail: vi.fn(),
    createGroup: vi.fn().mockResolvedValue({ group: { id: 'g-new' }, failures: [] }),
    addMemberByEmail: vi.fn().mockResolvedValue(),
    removeMember: vi.fn().mockResolvedValue(),
    addExpense: vi.fn().mockResolvedValue(),
    updateExpense: vi.fn().mockResolvedValue(),
    deleteExpense: vi.fn().mockResolvedValue(),
    addSettlement: vi.fn().mockResolvedValue({ id: 's-new' }),
    deleteSettlement: vi.fn().mockResolvedValue(),
    renameGroup: vi.fn().mockResolvedValue(),
    deleteGroup: vi.fn().mockResolvedValue(),
    personalVersion: 0,
    addIndividualExpense: vi.fn().mockResolvedValue({}),
    updateIndividualExpense: vi.fn().mockResolvedValue({}),
    deleteIndividualExpense: vi.fn().mockResolvedValue(),
    unsyncedPersonalCount: 0,
    toast: null,
    showToast: vi.fn(),
    dismissToast: vi.fn(),
    theme: 'light',
    toggleTheme: vi.fn(),
    setCurrency: vi.fn(),
    isMobileFrame: true,
    setIsMobileFrame: vi.fn(),
    ...overrides,
  };
}

export function renderWithApp(ui, overrides = {}) {
  const ctx = makeContext(overrides);
  const user = userEvent.setup();
  const view = render(
    <ExpenseContext.Provider value={ctx}>
      <ConfirmProvider>
        {ui}
        <ConfirmDialogHost />
      </ConfirmProvider>
    </ExpenseContext.Provider>,
  );
  return { ...view, ctx, user };
}
