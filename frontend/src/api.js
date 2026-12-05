export const API_BASE_URL = process.env.REACT_APP_API_URL || '';

// Single in-flight refresh shared by all callers so concurrent 401s
// don't trigger multiple refresh requests or hang waiting for one.
let refreshPromise = null;

export function getAuthToken() {
  return null; // Token is securely stored in an HttpOnly cookie
}

export function saveSession(user, token, refreshToken, csrfToken) {
  localStorage.setItem('user', JSON.stringify(user));
  // Tokens are managed by backend HttpOnly cookies, so we don't store them here
  if (csrfToken) localStorage.setItem('csrf_token', csrfToken);
  localStorage.setItem('last_login', Date.now().toString());
}

export function clearSession() {
  localStorage.removeItem('user');
  localStorage.removeItem('csrf_token');
  localStorage.removeItem('impersonating');
  localStorage.removeItem('last_login');
}

export async function apiLogout() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST', skipRefresh: true });
  } catch (e) {
    console.error('Logout request failed:', e);
  } finally {
    clearSession();
  }
}

async function refreshAccessToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        if (data.csrf_token) localStorage.setItem('csrf_token', data.csrf_token);
        return true;
      }
      // IMPORTANT: never sign the user out here. A transient failure
      // (timeout, rate limit, cold start) must not end the session.
      return false;
    } catch (error) {
      console.error('Token refresh failed:', error);
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

// Refresh the access cookie well before it expires (cookie lives 15 min).
const PROACTIVE_REFRESH_MS = 10 * 60 * 1000;

export async function apiFetch(path, options = {}) {
  if (!options.skipRefresh) {
    const lastLogin = parseInt(localStorage.getItem('last_login') || '0');
    const now = Date.now();
    if (now - lastLogin > PROACTIVE_REFRESH_MS && !refreshPromise) {
      const ok = await refreshAccessToken();
      if (ok) localStorage.setItem('last_login', Date.now().toString());
    }
  }

  const csrfToken = localStorage.getItem('csrf_token');
  const method = (options.method || 'GET').toUpperCase();
  const unsafe = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
    // Token is automatically sent via HttpOnly cookie (credentials: 'include')
    ...(unsafe && csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
  };

  let response = await fetch(url, { ...options, headers, credentials: 'include' });

  if (response.status === 401 && !options.skipRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      // Retry the original request with the fresh CSRF token
      const newCsrfToken = localStorage.getItem('csrf_token');
      const newHeaders = {
        ...headers,
        ...(unsafe && newCsrfToken ? { 'X-CSRF-Token': newCsrfToken } : {}),
      };
      response = await fetch(url, { ...options, headers: newHeaders, credentials: 'include' });
    }
  }

  // The session is only cleared when the user explicitly logs out (apiLogout).
  // Background 401s return the response so callers can show stale data instead
  // of being kicked back to the landing page.
  return response;
}
