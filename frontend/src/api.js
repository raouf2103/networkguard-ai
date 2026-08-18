export const API_BASE_URL = process.env.REACT_APP_API_URL || '';
let isRefreshing = false;
let refreshSubscribers = [];

function subscribeTokenRefresh(cb) {
  refreshSubscribers.push(cb);
}

function onTokenRefreshed() {
  refreshSubscribers.forEach(cb => cb());
  refreshSubscribers = [];
}

export function getAuthToken() {
  return null; // Token is now securely stored in an HttpOnly cookie
}

export function saveSession(user, token, refreshToken, csrfToken) {
  localStorage.setItem('user', JSON.stringify(user));
  // Tokens are now managed by backend HttpOnly cookies, so we don't store them here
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
  if (isRefreshing) {
    return new Promise(resolve => {
      subscribeTokenRefresh(resolve);
    });
  }

  isRefreshing = true;
  try {
    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (response.ok) {
      const data = await response.json();
      if (data.csrf_token) {
        localStorage.setItem('csrf_token', data.csrf_token);
      }
      onTokenRefreshed();
      return true;
    } else {
      clearSession();
      window.location.href = '/';
      return false;
    }
  } catch (error) {
    console.error('Token refresh failed:', error);
    clearSession();
    window.location.href = '/';
    return false;
  } finally {
    isRefreshing = false;
  }
}

export async function apiFetch(path, options = {}) {
  console.log("[apiFetch] called with path:", path, "options:", options);
  
  // Skip refresh logic for certain paths
  if (!options.skipRefresh) {
    const lastLogin = parseInt(localStorage.getItem('last_login') || '0');
    const now = Date.now();
    // Refresh token every 30 minutes to keep session alive
    if (now - lastLogin > 30 * 60 * 1000 && !isRefreshing) {
      await refreshAccessToken();
      localStorage.setItem('last_login', Date.now().toString());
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

  console.log("[apiFetch] Requesting:", url, "headers:", headers);
  let response = await fetch(url, { ...options, headers, credentials: 'include' });
  console.log("[apiFetch] Response status:", response.status);
  
  if (response.status === 401 && !options.skipRefresh) {
    const refreshSuccess = await refreshAccessToken();
    if (refreshSuccess) {
      // Retry the original request with new CSRF token
      const newCsrfToken = localStorage.getItem('csrf_token');
      const newHeaders = {
        ...headers,
        ...(unsafe && newCsrfToken ? { 'X-CSRF-Token': newCsrfToken } : {}),
      };
      response = await fetch(url, { ...options, headers: newHeaders, credentials: 'include' });
    }
  }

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