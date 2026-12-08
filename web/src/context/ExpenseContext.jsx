import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExpenseContext } from './useExpense';
import {
  AUTH_EXPIRED_EVENT,
  addGroupMemberApi,
  createExpenseApi,
  createGroupApi,
  createSettlementApi,
  deleteExpenseApi,
  fetchGroupBalancesApi,
  fetchGroupDetailsApi,
  fetchGroupExpensesApi,
  fetchGroupSettlementsApi,
  fetchMyGroupsApi,
  getStoredToken,
  loginApi,
  logoutApi,
  lookupUserApi,
  registerApi,
  removeGroupMemberApi,
  setStoredToken,
} from '../services/api';

const USER_KEY = 'currentUser';

const readJson = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

// Personal expenses are local to this browser, but kept per account so two
// people using the same browser don't see each other's entries.
const personalKey = (userId) => `personal_expenses_${userId}`;

async function loadGroupBundle(groupId) {
  const [details, expenses, settlements, balances] = await Promise.all([
    fetchGroupDetailsApi(groupId),
    fetchGroupExpensesApi(groupId),
    fetchGroupSettlementsApi(groupId),
    fetchGroupBalancesApi(groupId),
  ]);
  return { details, expenses, settlements, balances };
}

export function ExpenseProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [currentUser, setCurrentUser] = useState(() => readJson(USER_KEY, null));

  const [groups, setGroups] = useState([]);
  // groupId -> { details, expenses, settlements, balances }
  const [groupData, setGroupData] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [individualExpenses, setIndividualExpenses] = useState(() =>
    currentUser ? readJson(personalKey(currentUser.id), []) : []
  );

  const [activeTab, setActiveTab] = useState('groups');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [isMobileFrame, setIsMobileFrame] = useState(true);
  const [activeModal, setActiveModal] = useState(null);
  const [modalData, setModalData] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const [currency, setCurrency] = useState(() => localStorage.getItem('currency') || '₹');

  const currentUserId = currentUser?.id ?? null;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('currency', currency);
  }, [currency]);

  useEffect(() => {
    if (currentUserId) {
      localStorage.setItem(personalKey(currentUserId), JSON.stringify(individualExpenses));
    }
  }, [individualExpenses, currentUserId]);

  // ---------- Session ----------

  const startSession = useCallback((result) => {
    const user = { id: result.userId, name: result.name, email: result.email };
    setStoredToken(result.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setToken(result.accessToken);
    setCurrentUser(user);
    setIndividualExpenses(readJson(personalKey(user.id), []));
  }, []);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setCurrentUser(null);
    setGroups([]);
    setGroupData({});
    setIndividualExpenses([]);
    setSelectedGroupId(null);
    setActiveModal(null);
    setActiveTab('groups');
  }, []);

  // Sign out button: revoke the refresh token on the server too, so the
  // session can't be renewed later. Local sign-out happens even if the
  // server is unreachable.
  const logoutUser = useCallback(async () => {
    try {
      await logoutApi();
    } catch {
      // Ignore: the refresh token will still expire on its own.
    }
    clearSession();
  }, [clearSession]);

  // The session could not be renewed (refresh token expired or revoked).
  useEffect(() => {
    window.addEventListener(AUTH_EXPIRED_EVENT, clearSession);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, clearSession);
  }, [clearSession]);

  const loginUser = async (email, password) => {
    startSession(await loginApi(email, password));
  };

  const registerUser = async (name, email, password) => {
    startSession(await registerApi(name, email, password));
  };

  // ---------- Loading ----------

  const refreshGroup = useCallback(async (groupId) => {
    const bundle = await loadGroupBundle(groupId);
    setGroupData((prev) => ({ ...prev, [groupId]: bundle }));
    return bundle;
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await fetchMyGroupsApi();
      setGroups(list);

      const entries = await Promise.all(
        list.map(async (g) => [g.id, await loadGroupBundle(g.id)])
      );
      setGroupData(Object.fromEntries(entries));
    } catch (err) {
      if (err.status !== 401) setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) refreshAll();
  }, [token, refreshAll]);

  // ---------- Lookups ----------

  const usersById = useMemo(() => {
    const map = {};
    Object.values(groupData).forEach(({ details }) => {
      details?.members?.forEach((m) => {
        map[m.userId] = { id: m.userId, name: m.name, email: m.email };
      });
    });
    if (currentUser) map[currentUser.id] = currentUser;
    return map;
  }, [groupData, currentUser]);

  const getUserById = useCallback(
    (userId) => usersById[userId] || { id: userId, name: 'Former member', email: '' },
    [usersById]
  );

  const getGroupById = useCallback(
    (groupId) => {
      const summary = groups.find((g) => g.id === groupId);
      const details = groupData[groupId]?.details;
      if (!summary && !details) return null;
      return {
        ...summary,
        ...details,
        members: details?.members ?? [],
      };
    },
    [groups, groupData]
  );

  /** { userId: balance } for one group. */
  const getGroupBalances = useCallback(
    (groupId) => {
      const balances = groupData[groupId]?.balances?.balances ?? [];
      return Object.fromEntries(balances.map((b) => [b.userId, b.balance]));
    },
    [groupData]
  );

  /** Server-computed minimal transfers for one group: [{ from, to, amount, groupId }]. */
  const getGroupDebts = useCallback(
    (groupId) =>
      (groupData[groupId]?.balances?.debts ?? []).map((d) => ({
        from: d.fromUserId,
        to: d.toUserId,
        amount: d.amount,
        groupId,
      })),
    [groupData]
  );

  const allExpenses = useMemo(
    () => Object.values(groupData).flatMap((g) => g.expenses ?? []),
    [groupData]
  );

  const allSettlements = useMemo(
    () => Object.values(groupData).flatMap((g) => g.settlements ?? []),
    [groupData]
  );

  // ---------- Actions ----------

  const openModal = (type, data = null) => {
    setModalData(data);
    setActiveModal(type);
  };

  const closeModal = () => {
    setActiveModal(null);
    setModalData(null);
  };

  const findUserByEmail = (email) => lookupUserApi(email.trim());

  /** Creates a group and adds the given users ({ id }) as members. */
  const createGroup = async (name, members = []) => {
    const group = await createGroupApi(name.trim());

    const failures = [];
    for (const member of members) {
      try {
        await addGroupMemberApi(group.id, member.id);
      } catch (err) {
        failures.push(`${member.email}: ${err.message}`);
      }
    }

    await refreshAll();
    return { group, failures };
  };

  const addMemberByEmail = async (groupId, email) => {
    const user = await lookupUserApi(email.trim());
    await addGroupMemberApi(groupId, user.id);
    await refreshGroup(groupId);
    setGroups(await fetchMyGroupsApi());
    return user;
  };

  const removeMember = async (groupId, userId) => {
    await removeGroupMemberApi(groupId, userId);

    if (userId === currentUserId) {
      // Left the group.
      setSelectedGroupId(null);
      await refreshAll();
    } else {
      await refreshGroup(groupId);
      setGroups(await fetchMyGroupsApi());
    }
  };

  const addExpense = async (groupId, payload) => {
    await createExpenseApi(groupId, payload);
    await refreshGroup(groupId);
  };

  const deleteExpense = async (groupId, expenseId) => {
    await deleteExpenseApi(expenseId);
    await refreshGroup(groupId);
  };

  const addSettlement = async (groupId, payload) => {
    await createSettlementApi(groupId, payload);
    await refreshGroup(groupId);
  };

  const addIndividualExpense = (personalExpense) => {
    const newExpense = {
      id: `ie_${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      ...personalExpense,
    };
    setIndividualExpenses((prev) => [newExpense, ...prev]);
  };

  const deleteIndividualExpense = (id) => {
    setIndividualExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const value = {
    // session
    token,
    currentUser,
    currentUserId,
    loginUser,
    registerUser,
    logoutUser,

    // data
    groups,
    loading,
    loadError,
    refreshAll,
    allExpenses,
    allSettlements,
    getGroupById,
    getUserById,
    getGroupBalances,
    getGroupDebts,
    getGroupExpenses: (groupId) => groupData[groupId]?.expenses ?? [],
    getGroupSettlements: (groupId) => groupData[groupId]?.settlements ?? [],

    // actions
    findUserByEmail,
    createGroup,
    addMemberByEmail,
    removeMember,
    addExpense,
    deleteExpense,
    addSettlement,

    // personal
    individualExpenses,
    addIndividualExpense,
    deleteIndividualExpense,

    // ui
    activeTab,
    setActiveTab,
    selectedGroupId,
    setSelectedGroupId,
    isMobileFrame,
    setIsMobileFrame,
    activeModal,
    modalData,
    openModal,
    closeModal,
    theme,
    toggleTheme,
    currency,
    setCurrency,
  };

  return <ExpenseContext.Provider value={value}>{children}</ExpenseContext.Provider>;
}
