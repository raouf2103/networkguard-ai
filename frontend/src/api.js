<<<<<<< HEAD
export const API_BASE_URL = '';
=======
export const API_BASE_URL = process.env.REACT_APP_API_URL || '';
>>>>>>> b49fb41 (Update backend and frontend)

export function getAuthToken() {
  return null; // Token is now securely stored in an HttpOnly cookie
}

export function saveSession(user, token, refreshToken, csrfToken) {
  localStorage.setItem('user', JSON.stringify(user));
  // Tokens are now managed by backend HttpOnly cookies, so we don't store them here
  if (csrfToken) localStorage.setItem('csrf_token', csrfToken);
}

export function clearSession() {
  localStorage.removeItem('user');
  localStorage.removeItem('csrf_token');
  localStorage.removeItem('impersonating');
}

export async function apiLogout() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch (e) {
    console.error('Logout request failed:', e);
  } finally {
    clearSession();
  }
}

export async function apiFetch(path, options = {}) {
  console.log("[apiFetch] called with path:", path, "options:", options);
  const token = getAuthToken();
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

  console.log("[apiFetch] Requesting:", url, "headers:", headers);
  const response = await fetch(url, { ...options, headers, credentials: 'include' });
  console.log("[apiFetch] Response status:", response.status);
  if (response.status === 401) {
    clearSession();
    if (window.location.pathname !== '/') {
      window.location.href = '/';
    } else {
      window.location.reload();
    }
  }
  return response;
}
