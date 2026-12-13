let socket;

function connectRealtime() {
  if (typeof io === 'undefined') return null;
  const token = window.Auth?.getToken?.();
  if (!token) return null;
  const url = window.APP_CONFIG?.SOCKET_URL || 'http://localhost:5000';
  socket = io(url, { auth: { token } });
  socket.on('connect', () => {
    console.info('[socket] connected');
  });
  socket.on('notification', (payload) => {
    window.UI?.toast?.(`${payload.title}: ${payload.body}`, payload.type === 'success' ? 'success' : 'info');
    window.dispatchEvent(new CustomEvent('ufz-notification', { detail: payload }));
  });
  return socket;
}

function disconnectRealtime() {
  if (socket) socket.disconnect();
  socket = null;
}

window.Realtime = { connectRealtime, disconnectRealtime, getSocket: () => socket };
