const TOKEN_KEY = 'ufz_token';
const USER_KEY = 'ufz_user';

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setSession(token, user) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function getUser() {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

function redirectByRole(user) {
  if (!user) return;
  const map = {
    admin: 'dashboard-admin.html',
    owner: 'dashboard-owner.html',
    trainer: 'dashboard-trainer.html',
    user: 'dashboard-user.html',
    member: 'dashboard-user.html',
  };
  const target = map[user.role] || 'dashboard-user.html';
  window.location.href = target;
}

window.Auth = { getToken, setSession, getUser, clearSession, redirectByRole, TOKEN_KEY, USER_KEY };
