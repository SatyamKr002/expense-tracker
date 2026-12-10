import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExpenseContext } from './useExpense';
import {
  AUTH_EXPIRED_EVENT,
  addGroupMemberApi,
  createExpenseApi,
  createGroupApi,
  createPersonalExpenseApi,
  createSettlementApi,
  deleteExpenseApi,
  deletePersonalExpenseApi,
  fetchGroupBalancesApi,
  fetchGroupDetailsApi,
  fetchGroupExpensesApi,
  fetchGroupSettlementsApi,
  fetchMyGroupsApi,
  fetchPersonalExpensesApi,
  getStoredToken,
  loginApi,
  logoutApi,
  lookupUserApi,
  registerApi,
  removeGroupMemberApi,
  setStoredToken,
  updateExpenseApi,
  updatePersonalExpenseApi,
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

// Older versions kept personal expenses in this browser only, under these
// keys. They are moved to the server once (see uploadLegacyPersonalExpenses).
const legacyPersonalKey = (userId) => `personal_expenses_${userId}`;
const unsyncedPersonalKey = (userId) => `personal_expenses_unsynced_${userId}`;

// Newest date first; same day: newest entry first.
const sortPersonal = (list) =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));

// One upload per user per page load, even though StrictMode runs effects twice.
const legacyUploads = new Map();

/**
 * Moves expenses saved in this browser by older versions to the server.
 * Each entry is removed locally once the server has it. Entries the server
 * rejects (400) are kept under a separate key, never deleted. A network or
 * server error stops the upload; the rest are retried next time.
 * Returns how many entries could not be moved.
 */
function uploadLegacyPersonalExpenses(userId) {
  if (!legacyUploads.has(userId)) {
    const run = (async () => {
      const key = legacyPersonalKey(userId);
      const pending = readJson(key, []);
      if (!Array.isArray(pending) || pending.length === 0) {
        localStorage.removeItem(key);
        return readJson(unsyncedPersonalKey(userId), []).length;
      }

      const rejected = readJson(unsyncedPersonalKey(userId), []);
      const left = [...pending];
      while (left.length > 0) {
        const item = left[0];
        try {
          await createPersonalExpenseApi({
            description: item.description,
            amount: Number(item.amount),
            category: item.category || 'Other',
            notes: item.notes || null,
            date: item.date || null,
          });
        } catch (err) {
          if (err.status !== 400) break; // offline or server trouble: retry later
          rejected.push(item);
        }
        left.shift();
        localStorage.setItem(key, JSON.stringify(left));
      }

      if (left.length === 0) localStorage.removeItem(key);
      if (rejected.length > 0) localStorage.setItem(unsyncedPersonalKey(userId), JSON.stringify(rejected));
      return rejected.length;
    })().finally(() => legacyUploads.delete(userId));

    legacyUploads.set(userId, run);
  }
  return legacyUploads.get(userId);
}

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

  const [individualExpenses, setIndividualExpenses] = useState([]);
  // Old browser-only entries the server refused (kept locally, not lost).
  const [unsyncedPersonalCount, setUnsyncedPersonalCount] = useState(0);

  const [activeTab, setActiveTab] = useState('groups');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [isMobileFrame, setIsMobileFrame] = useState(true);
  const [activeModal, setActiveModal] = useState(null);
  const [modalData, setModalData] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [currency, setCurrency] = useState(() => localStorage.getItem('currency') || '₹');

  const currentUserId = currentUser?.id ?? null;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('currency', currency);
  }, [currency]);

  // ---------- Session ----------

  const startSession = useCallback((result) => {
    const user = { id: result.userId, name: result.name, email: result.email };
    setStoredToken(result.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setToken(result.accessToken);
    setCurrentUser(user);
    setIndividualExpenses([]);
  }, []);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setCurrentUser(null);
    setGroups([]);
    setGroupData({});
    setIndividualExpenses([]);
    setUnsyncedPersonalCount(0);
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
      const userId = readJson(USER_KEY, null)?.id;
      if (userId) setUnsyncedPersonalCount(await uploadLegacyPersonalExpenses(userId));

      const [list, personal] = await Promise.all([fetchMyGroupsApi(), fetchPersonalExpensesApi()]);
      setGroups(list);
      setIndividualExpenses(sortPersonal(personal));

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

  const updateExpense = async (groupId, expenseId, payload) => {
    await updateExpenseApi(expenseId, payload);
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

  /** payload: { description, amount, category, notes, date } */
  const addIndividualExpense = async (payload) => {
    const created = await createPersonalExpenseApi(payload);
    setIndividualExpenses((prev) => sortPersonal([created, ...prev]));
  };

  const updateIndividualExpense = async (id, payload) => {
    const updated = await updatePersonalExpenseApi(id, payload);
    setIndividualExpenses((prev) => sortPersonal(prev.map((e) => (e.id === id ? updated : e))));
  };

  const deleteIndividualExpense = async (id) => {
    await deletePersonalExpenseApi(id);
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
    updateExpense,
    deleteExpense,
    addSettlement,

    // personal
    individualExpenses,
    addIndividualExpense,
    updateIndividualExpense,
    deleteIndividualExpense,
    unsyncedPersonalCount,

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
