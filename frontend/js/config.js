(function () {
  // file:// pages have no hostname → without a fallback every API URL becomes "http://:5000/api" and fails.
  let host = typeof window !== 'undefined' ? window.location.hostname : '127.0.0.1';
  if (!host) host = '127.0.0.1';
  const stored =
    typeof window !== 'undefined' && window.localStorage
      ? window.localStorage.getItem('ufz_api_host')
      : null;
  if (stored && /^[\w.-]+$/.test(stored)) host = stored;
  window.APP_CONFIG = {
    API_BASE: `http://${host}:5000/api`,
    SOCKET_URL: `http://${host}:5000`,
  };
})();
