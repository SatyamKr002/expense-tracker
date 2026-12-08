// API client for the ExpenseTracker ASP.NET Core backend.

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5049/api').replace(/\/$/, '');

const TOKEN_KEY = 'token';

export const getStoredToken = () => localStorage.getItem(TOKEN_KEY);

export const setStoredToken = (token) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

/** Fired when the API answers 401 so the app can sign the user out. */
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

async function apiFetch(endpoint, { method = 'GET', body } = {}) {
  const token = getStoredToken();

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error(`Cannot reach the server at ${API_BASE_URL}. Is the API running?`);
  }

  if (response.status === 401 && token) {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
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

// Expenses
export const fetchGroupExpensesApi = (groupId) => apiFetch(`/groups/${groupId}/expenses`);

/** payload: { paidByUserId, description, amount, splitType: 'Equal'|'Exact'|'Percentage', participants: [{ userId, value? }] } */
export const createExpenseApi = (groupId, payload) =>
  apiFetch(`/groups/${groupId}/expenses`, { method: 'POST', body: payload });

export const deleteExpenseApi = (expenseId) =>
  apiFetch(`/expenses/${expenseId}`, { method: 'DELETE' });

export const fetchGroupBalancesApi = (groupId) => apiFetch(`/groups/${groupId}/balances`);

// Settlements
export const fetchGroupSettlementsApi = (groupId) => apiFetch(`/groups/${groupId}/settlements`);

/** payload: { paidByUserId, paidToUserId, amount } */
export const createSettlementApi = (groupId, payload) =>
  apiFetch(`/groups/${groupId}/settlements`, { method: 'POST', body: payload });
