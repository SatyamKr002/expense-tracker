// API client for the ExpenseTracker ASP.NET Core backend.

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5049/api').replace(/\/$/, '');

const TOKEN_KEY = 'token';

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);

export const setStoredToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

/** Fired when the session cannot be renewed so the app can sign the user out. */
export const AUTH_EXPIRED_EVENT = 'auth:expired';

/** Turns an RFC 7807 problem response into a readable message. */
function problemToMessage(problem, status) {
  if (!problem || typeof problem !== 'object') return `Request failed (${status})`;

  if (problem.errors && typeof problem.errors === 'object') {
    const messages = Object.values(problem.errors).flat().filter(Boolean);
    if (messages.length) return messages.join(' ');
  }

  return problem.detail || problem.title || `Request failed (${status})`;
}

// The API requires this header on /auth/refresh and /auth/logout. Browsers
// only send it cross-origin after a CORS preflight, which blocks other sites.
const CSRF_HEADERS = { 'X-Requested-With': 'XMLHttpRequest' };

// ---------- Token refresh ----------
//
// The access token lives ~15 minutes. The refresh token sits in an HttpOnly
// cookie (JavaScript can't read it) and is sent only to /api/auth/*.
// When a request gets 401, we call /auth/refresh once, store the new access
// token and repeat the request. Several requests failing together share one
// refresh, and a Web Lock keeps two tabs from refreshing at the same time:
// the server rotates the token on every refresh, so using the old one twice
// would look like theft and sign the user out everywhere.

let refreshInFlight = null;

function withRefreshLock(task) {
  if (navigator.locks?.request) return navigator.locks.request('expense-tracker-refresh', task);
  return task();
}

async function requestNewAccessToken(failedToken) {
  return withRefreshLock(async () => {
    // Another tab may have refreshed while we waited for the lock.
    const current = getStoredToken();
    if (current && current !== failedToken) return current;

    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: CSRF_HEADERS,
    });
    if (!response.ok) return null;

    const { accessToken } = await response.json();
    setStoredToken(accessToken);
    return accessToken;
  });
}

/** Returns a fresh access token, or null if the session is over. */
export function refreshAccessToken(failedToken) {
  if (!refreshInFlight) {
    refreshInFlight = requestNewAccessToken(failedToken)
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function send(endpoint, method, body, token, extraHeaders) {
  try {
    return await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extraHeaders,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(`Cannot reach the server at ${API_BASE_URL}. Is the API running?`);
  }
}

async function apiFetch(endpoint, { method = 'GET', body, headers } = {}) {
  let token = getStoredToken();
  let response = await send(endpoint, method, body, token, headers);

  // Expired access token: renew it once and repeat the request. Auth
  // endpoints are excluded (a 401 from /auth/login means a wrong password).
  if (response.status === 401 && token && !endpoint.startsWith('/auth/')) {
    token = await refreshAccessToken(token);
    if (token) {
      response = await send(endpoint, method, body, token, headers);
    }
    if (!token || response.status === 401) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
  }

  if (!response.ok) {
    let problem = null;
    try {
      problem = await response.json();
    } catch {
      // Non-JSON error body; fall back to the status code.
    }
    const error = new Error(problemToMessage(problem, response.status));
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;

  return response.json();
}

// Auth
export const registerApi = (name, email, password) =>
  apiFetch('/auth/register', { method: 'POST', body: { name, email, password } });

export const loginApi = (email, password) =>
  apiFetch('/auth/login', { method: 'POST', body: { email, password } });

/** Revokes the refresh token on the server and clears the cookie. */
export const logoutApi = () => apiFetch('/auth/logout', { method: 'POST', headers: CSRF_HEADERS });

// Users
export const fetchMeApi = () => apiFetch('/users/me');

export const lookupUserApi = (email) =>
  apiFetch(`/users/lookup?email=${encodeURIComponent(email)}`);

// Groups
export const fetchMyGroupsApi = () => apiFetch('/groups');

export const fetchGroupDetailsApi = (groupId) => apiFetch(`/groups/${groupId}`);

export const createGroupApi = (name) => apiFetch('/groups', { method: 'POST', body: { name } });

export const addGroupMemberApi = (groupId, userId) =>
  apiFetch(`/groups/${groupId}/members`, { method: 'POST', body: { userId } });

export const removeGroupMemberApi = (groupId, userId) =>
  apiFetch(`/groups/${groupId}/members/${userId}`, { method: 'DELETE' });

export const renameGroupApi = (groupId, name) =>
  apiFetch(`/groups/${groupId}`, { method: 'PUT', body: { name } });

export const deleteGroupApi = (groupId) => apiFetch(`/groups/${groupId}`, { method: 'DELETE' });

const query = (params) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `?${s}` : '';
};

// Expenses
export const fetchGroupExpensesApi = (groupId, { page = 1, pageSize = 20 } = {}) =>
  apiFetch(`/groups/${groupId}/expenses${query({ page, pageSize })}`);

/** payload: { paidByUserId, description, amount, splitType: 'Equal'|'Exact'|'Percentage'|'Shares', participants: [{ userId, value? }] (value: amount, % or shares) } */
export const createExpenseApi = (groupId, payload) =>
  apiFetch(`/groups/${groupId}/expenses`, { method: 'POST', body: payload });

/** Same payload as createExpenseApi; the group can't change. */
export const updateExpenseApi = (expenseId, payload) =>
  apiFetch(`/expenses/${expenseId}`, { method: 'PUT', body: payload });

export const deleteExpenseApi = (expenseId) =>
  apiFetch(`/expenses/${expenseId}`, { method: 'DELETE' });

export const fetchGroupBalancesApi = (groupId) => apiFetch(`/groups/${groupId}/balances`);

// Settlements
export const fetchGroupSettlementsApi = (groupId) => apiFetch(`/groups/${groupId}/settlements`);

/** payload: { paidByUserId, paidToUserId, amount } */
export const createSettlementApi = (groupId, payload) =>
  apiFetch(`/groups/${groupId}/settlements`, { method: 'POST', body: payload });

export const deleteSettlementApi = (settlementId) =>
  apiFetch(`/settlements/${settlementId}`, { method: 'DELETE' });

// Personal expenses (only the signed-in user's)
/**
 * filters: { page, pageSize, category, month: 'yyyy-MM', search }
 * Returns { items, page, pageSize, totalCount, hasMore }, newest date first.
 */
export const fetchPersonalExpensesApi = (filters = {}) => apiFetch(`/personal-expenses${query(filters)}`);

export const fetchPersonalSummaryApi = (month, months = 6) =>
  apiFetch(`/personal-expenses/summary${query({ month, months })}`);

/** payload: { description, amount, category, notes?, date?: 'yyyy-MM-dd' } */
export const createPersonalExpenseApi = (payload) =>
  apiFetch('/personal-expenses', { method: 'POST', body: payload });

/** payload: { description, amount, category, notes?, date: 'yyyy-MM-dd' } */
export const updatePersonalExpenseApi = (id, payload) =>
  apiFetch(`/personal-expenses/${id}`, { method: 'PUT', body: payload });

export const deletePersonalExpenseApi = (id) =>
  apiFetch(`/personal-expenses/${id}`, { method: 'DELETE' });

// AI
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Turns "Spent 450 on pizza at Dominos yesterday" into form fields.
 * Returns { amount, description, merchant, category, date, paidByUserId, splitWithUserIds, source: 'ai'|'rules' }.
 */
export const parseExpenseTextApi = (text, groupId = null) =>
  apiFetch('/ai/parse-expense', { method: 'POST', body: { text, groupId, today: localToday() } });
