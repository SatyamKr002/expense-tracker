import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_EXPIRED_EVENT,
  createExpenseApi,
  deleteGroupApi,
  fetchGroupExpensesApi,
  fetchMyGroupsApi,
  fetchPersonalExpensesApi,
  fetchPersonalSummaryApi,
  getAccessToken,
  loginApi,
  logoutApi,
  lookupUserApi,
  parseExpenseTextApi,
  setAccessToken,
} from './api';

const BASE = 'http://localhost:5049/api';

const reply = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: body === undefined ? () => Promise.reject(new SyntaxError('no body')) : () => Promise.resolve(body),
});

let fetchMock;

beforeEach(() => {
  setAccessToken(null);
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const urlOf = (call) => call[0];
const optionsOf = (call) => call[1];

describe('access token', () => {
  it('keeps the token in memory, never in localStorage', () => {
    setAccessToken('abc');
    expect(getAccessToken()).toBe('abc');
    expect(localStorage.getItem('token')).toBeNull();

    setAccessToken(null);
    expect(getAccessToken()).toBeNull();
  });
});

describe('requests', () => {
  it('sends GET requests with the bearer token and cookies', async () => {
    setAccessToken('t1');
    fetchMock.mockResolvedValueOnce(reply(200, [{ id: 'g1' }]));

    const groups = await fetchMyGroupsApi();

    expect(groups).toEqual([{ id: 'g1' }]);
    const [call] = fetchMock.mock.calls;
    expect(urlOf(call)).toBe(`${BASE}/groups`);
    expect(optionsOf(call)).toMatchObject({ method: 'GET', credentials: 'include' });
    expect(optionsOf(call).headers).toEqual({ Authorization: 'Bearer t1' });
    expect(optionsOf(call).body).toBeUndefined();
  });

  it('sends JSON bodies with a content type', async () => {
    setAccessToken('t1');
    fetchMock.mockResolvedValueOnce(reply(201, { id: 'e1' }));
    const payload = { paidByUserId: 'u1', description: 'Dinner', amount: 300, splitType: 'Equal', participants: [] };

    await createExpenseApi('g1', payload);

    const options = optionsOf(fetchMock.mock.calls[0]);
    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/groups/g1/expenses`);
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual(payload);
  });

  it('leaves out the Authorization header when signed out', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { accessToken: 'x' }));

    await loginApi('a@b.com', 'secret123');

    expect(optionsOf(fetchMock.mock.calls[0]).headers.Authorization).toBeUndefined();
  });

  it('returns null for 204 No Content', async () => {
    setAccessToken('t1');
    fetchMock.mockResolvedValueOnce(reply(204));

    await expect(deleteGroupApi('g1')).resolves.toBeNull();
  });

  it('sends the CSRF header on logout', async () => {
    fetchMock.mockResolvedValueOnce(reply(204));

    await logoutApi();

    expect(optionsOf(fetchMock.mock.calls[0]).headers['X-Requested-With']).toBe('XMLHttpRequest');
  });

  it('encodes the email in the lookup URL', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, {}));

    await lookupUserApi('a+b@x.com');

    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/users/lookup?email=a%2Bb%40x.com`);
  });
});

describe('query strings', () => {
  beforeEach(() => {
    fetchMock.mockResolvedValue(reply(200, { items: [] }));
  });

  it('asks for the first page of 20 group expenses by default', async () => {
    await fetchGroupExpensesApi('g1');
    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/groups/g1/expenses?page=1&pageSize=20`);
  });

  it('skips empty personal filters', async () => {
    await fetchPersonalExpensesApi({ page: 2, pageSize: 20, category: undefined, month: '2026-12', search: '' });
    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/personal-expenses?page=2&pageSize=20&month=2026-12`);
  });

  it('encodes search text', async () => {
    await fetchPersonalExpensesApi({ search: '50% off & more' });
    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/personal-expenses?search=50%25+off+%26+more`);
  });

  it('has no query string without filters', async () => {
    await fetchPersonalExpensesApi();
    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/personal-expenses`);
  });

  it('asks for six months of summary by default', async () => {
    await fetchPersonalSummaryApi('2026-12');
    expect(urlOf(fetchMock.mock.calls[0])).toBe(`${BASE}/personal-expenses/summary?month=2026-12&months=6`);
  });

  it('sends the local date with AI parse requests', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10, 23, 30));

    await parseExpenseTextApi('pizza 450', 'g1');

    expect(JSON.parse(optionsOf(fetchMock.mock.calls[0]).body)).toEqual({
      text: 'pizza 450',
      groupId: 'g1',
      today: '2026-12-10',
    });
  });
});

describe('errors', () => {
  it('joins validation messages from a problem response', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(400, {
        title: 'One or more validation errors occurred.',
        errors: { Amount: ['Amount must be positive.'], Description: ['Description is required.'] },
      }),
    );

    const error = await fetchMyGroupsApi().catch((e) => e);

    expect(error.message).toBe('Amount must be positive. Description is required.');
    expect(error.status).toBe(400);
  });

  it('uses the problem detail, then the title', async () => {
    fetchMock.mockResolvedValueOnce(reply(409, { title: 'Conflict', detail: 'Everyone must be settled up.' }));
    await expect(deleteGroupApi('g1')).rejects.toThrow('Everyone must be settled up.');

    fetchMock.mockResolvedValueOnce(reply(403, { title: 'Forbidden' }));
    await expect(deleteGroupApi('g1')).rejects.toThrow('Forbidden');
  });

  it('falls back to the status code when the body is not JSON', async () => {
    fetchMock.mockResolvedValueOnce(reply(502));

    const error = await fetchMyGroupsApi().catch((e) => e);

    expect(error.message).toBe('Request failed (502)');
    expect(error.status).toBe(502);
  });

  it('explains when the server cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(fetchMyGroupsApi()).rejects.toThrow(`Cannot reach the server at ${BASE}. Is the API running?`);
  });
});

describe('expired access token', () => {
  it('refreshes once and repeats the request with the new token', async () => {
    setAccessToken('old');
    fetchMock
      .mockResolvedValueOnce(reply(401))
      .mockResolvedValueOnce(reply(200, { accessToken: 'new' }))
      .mockResolvedValueOnce(reply(200, [{ id: 'g1' }]));

    const groups = await fetchMyGroupsApi();

    expect(groups).toEqual([{ id: 'g1' }]);
    expect(getAccessToken()).toBe('new');
    const [, refresh, retry] = fetchMock.mock.calls;
    expect(urlOf(refresh)).toBe(`${BASE}/auth/refresh`);
    expect(optionsOf(refresh)).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(optionsOf(refresh).headers['X-Requested-With']).toBe('XMLHttpRequest');
    expect(optionsOf(retry).headers.Authorization).toBe('Bearer new');
  });

  it('signs the user out when the refresh fails', async () => {
    setAccessToken('old');
    const onExpired = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    fetchMock.mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(401));

    const error = await fetchMyGroupsApi().catch((e) => e);

    window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    expect(error.status).toBe(401);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('signs the user out when the retry is still unauthorized', async () => {
    setAccessToken('old');
    const onExpired = vi.fn();
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    fetchMock
      .mockResolvedValueOnce(reply(401))
      .mockResolvedValueOnce(reply(200, { accessToken: 'new' }))
      .mockResolvedValueOnce(reply(401));

    await expect(fetchMyGroupsApi()).rejects.toMatchObject({ status: 401 });

    window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  it('does not refresh when there was no token', async () => {
    fetchMock.mockResolvedValueOnce(reply(401, { title: 'Unauthorized' }));

    await expect(fetchMyGroupsApi()).rejects.toThrow('Unauthorized');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('treats 401 from login as a wrong password, not an expired session', async () => {
    setAccessToken('old');
    fetchMock.mockResolvedValueOnce(reply(401, { detail: 'Invalid email or password.' }));

    await expect(loginApi('a@b.com', 'wrong')).rejects.toThrow('Invalid email or password.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shares one refresh between requests that fail together', async () => {
    setAccessToken('old');
    let finishRefresh;
    fetchMock.mockImplementation((url, options) => {
      if (url.endsWith('/auth/refresh')) {
        return new Promise((resolve) => {
          finishRefresh = () => resolve(reply(200, { accessToken: 'new' }));
        });
      }
      return Promise.resolve(options.headers.Authorization === 'Bearer new' ? reply(200, []) : reply(401));
    });

    const both = Promise.all([fetchMyGroupsApi(), fetchPersonalExpensesApi()]);
    await vi.waitFor(() => expect(finishRefresh).toBeTypeOf('function'));
    finishRefresh();
    await both;

    const refreshCalls = fetchMock.mock.calls.filter((c) => urlOf(c).endsWith('/auth/refresh'));
    expect(refreshCalls).toHaveLength(1);
  });
});
