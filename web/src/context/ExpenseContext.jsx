import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExpenseContext } from './useExpense';
import {
  AUTH_EXPIRED_EVENT,
  addGroupMemberApi,
  createExpenseApi,
  createGroupApi,
  createPersonalExpenseApi,
  createSettlementApi,
  deleteExpenseApi,
  deleteGroupApi,
  deletePersonalExpenseApi,
  deleteSettlementApi,
  fetchGroupBalancesApi,
  fetchGroupDetailsApi,
  fetchGroupExpensesApi,
  fetchGroupSettlementsApi,
  fetchMyGroupsApi,
  loginApi,
  logoutApi,
  lookupUserApi,
  refreshAccessToken,
  registerApi,
  removeGroupMemberApi,
  renameGroupApi,
  setAccessToken,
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

const EXPENSE_PAGE_SIZE = 20;

async function loadGroupBundle(groupId, shown = 0) {
  const pageSize = Math.min(100, Math.max(EXPENSE_PAGE_SIZE, Math.ceil(shown / EXPENSE_PAGE_SIZE) * EXPENSE_PAGE_SIZE));
  const [details, page, settlements, balances] = await Promise.all([
    fetchGroupDetailsApi(groupId),
    fetchGroupExpensesApi(groupId, { page: 1, pageSize }),
    fetchGroupSettlementsApi(groupId),
    fetchGroupBalancesApi(groupId),
  ]);
  return {
    details,
    expenses: page.items,
    expensesTotal: page.totalCount,
    settlements,
    balances,
  };
}

export function ExpenseProvider({ children }) {
  const [token, setToken] = useState(null);
  const [currentUser, setCurrentUser] = useState(() => readJson(USER_KEY, null));
  const [restoringSession, setRestoringSession] = useState(() => Boolean(readJson(USER_KEY, null)));

  const [groups, setGroups] = useState([]);
  const [groupData, setGroupData] = useState({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [personalVersion, setPersonalVersion] = useState(0);
  // Old browser-only entries the server refused (kept locally, not lost).
  const [unsyncedPersonalCount, setUnsyncedPersonalCount] = useState(0);

  const [activeTab, setActiveTab] = useState('groups');
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [isMobileFrame, setIsMobileFrame] = useState(true);
  const [activeModal, setActiveModal] = useState(null);
  const [modalData, setModalData] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [currency, setCurrency] = useState(() => localStorage.getItem('currency') || '₹');
  const [toast, setToast] = useState(null);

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
    setAccessToken(result.accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    setToken(result.accessToken);
    setCurrentUser(user);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setCurrentUser(null);
    setGroups([]);
    setGroupData({});
    setUnsyncedPersonalCount(0);
    setToast(null);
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

  useEffect(() => {
    if (!restoringSession) return undefined;
    let active = true;
    refreshAccessToken(null).then((restored) => {
      if (!active) return;
      if (restored) setToken(restored);
      else clearSession();
      setRestoringSession(false);
    });
    return () => {
      active = false;
    };
  }, [restoringSession, clearSession]);

  const loginUser = async (email, password) => {
    startSession(await loginApi(email, password));
  };

  const registerUser = async (name, email, password) => {
    startSession(await registerApi(name, email, password));
  };

  // ---------- Loading ----------

  const groupDataRef = useRef(groupData);
  useEffect(() => {
    groupDataRef.current = groupData;
  }, [groupData]);

  const refreshGroup = useCallback(async (groupId) => {
    const bundle = await loadGroupBundle(groupId, groupDataRef.current[groupId]?.expenses?.length ?? 0);
    setGroupData((prev) => ({ ...prev, [groupId]: bundle }));
    return bundle;
  }, []);

  const loadMoreGroupExpenses = useCallback(async (groupId) => {
    const shown = groupDataRef.current[groupId]?.expenses ?? [];
    const page = await fetchGroupExpensesApi(groupId, {
      page: Math.floor(shown.length / EXPENSE_PAGE_SIZE) + 1,
      pageSize: EXPENSE_PAGE_SIZE,
    });
    setGroupData((prev) => {
      const current = prev[groupId];
      if (!current) return prev;
      const seen = new Set(current.expenses.map((e) => e.id));
      return {
        ...prev,
        [groupId]: {
          ...current,
          expenses: [...current.expenses, ...page.items.filter((e) => !seen.has(e.id))],
          expensesTotal: page.totalCount,
        },
      };
    });
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const userId = readJson(USER_KEY, null)?.id;
      if (userId) setUnsyncedPersonalCount(await uploadLegacyPersonalExpenses(userId));

      const list = await fetchMyGroupsApi();
      setGroups(list);
      setPersonalVersion((v) => v + 1);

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
    const created = await createSettlementApi(groupId, payload);
    await refreshGroup(groupId);
    return created;
  };

  const deleteSettlement = async (groupId, settlementId) => {
    await deleteSettlementApi(settlementId);
    await refreshGroup(groupId);
  };

  const renameGroup = async (groupId, name) => {
    await renameGroupApi(groupId, name.trim());
    await refreshGroup(groupId);
    setGroups(await fetchMyGroupsApi());
  };

  const deleteGroup = async (groupId) => {
    await deleteGroupApi(groupId);
    setSelectedGroupId(null);
    setGroupData((prev) => {
      const next = { ...prev };
      delete next[groupId];
      return next;
    });
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  /** payload: { description, amount, category, notes, date } */
  const addIndividualExpense = async (payload) => {
    const created = await createPersonalExpenseApi(payload);
    setPersonalVersion((v) => v + 1);
    return created;
  };

  const updateIndividualExpense = async (id, payload) => {
    const updated = await updatePersonalExpenseApi(id, payload);
    setPersonalVersion((v) => v + 1);
    return updated;
  };

  const deleteIndividualExpense = async (id) => {
    await deletePersonalExpenseApi(id);
    setPersonalVersion((v) => v + 1);
  };

  const toastTimer = useRef(null);
  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);
  const showToast = useCallback((next) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), ...next });
    toastTimer.current = setTimeout(() => setToast(null), next.duration ?? 6000);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const value = {
    // session
    token,
    restoringSession,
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
    getGroupExpensesTotal: (groupId) => groupData[groupId]?.expensesTotal ?? 0,
    loadMoreGroupExpenses,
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
    deleteSettlement,
    renameGroup,
    deleteGroup,

    // personal
    personalVersion,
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
    toast,
    showToast,
    dismissToast,
  };

  return <ExpenseContext.Provider value={value}>{children}</ExpenseContext.Provider>;
}
