async function api(path, options = {}) {
  const base = window.APP_CONFIG?.API_BASE || 'http://localhost:5000/api';
  const headers = { ...(options.headers || {}) };
  if (!headers['Content-Type'] && options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }
  const token = window.Auth?.getToken?.();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${base}${path}`, { ...options, headers });
  } catch (e) {
    const hint =
      !window.location.hostname && window.location.protocol === 'file:'
        ? ' Open the site over HTTP (Live Server or `node tools/static-server.js`), not as a file:// page.'
        : ` Check that the API is running on ${base.replace(/\/api$/, '')} and that the hostname matches your browser URL.`;
    const err = new Error((e && e.message) + hint);
    err.status = 0;
    throw err;
  }
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }
  if (!res.ok) {
    let msg = data.message || res.statusText || 'Request failed';
    if (Array.isArray(data.details) && data.details.length) {
      const d = data.details[0];
      if (typeof d === 'string') msg = d;
      else if (d && typeof d.msg === 'string') msg = d.msg;
    }
    const err = new Error(msg);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}

window.Api = { api };
