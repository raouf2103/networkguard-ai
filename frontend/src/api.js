export const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000';

export function getAuthToken() {
  return localStorage.getItem('token');
}

export function saveSession(user, token, refreshToken, csrfToken) {
  localStorage.setItem('user', JSON.stringify(user));
  localStorage.setItem('token', token);
  if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
  if (csrfToken) localStorage.setItem('csrf_token', csrfToken);
}

export function clearSession() {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('csrf_token');
  localStorage.removeItem('impersonating');
}

export async function apiFetch(path, options = {}) {
  const token = getAuthToken();
  const csrfToken = localStorage.getItem('csrf_token');
  const method = (options.method || 'GET').toUpperCase();
  const unsafe = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(unsafe && csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
  };

  const response = await fetch(url, { ...options, headers, credentials: 'include' });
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
