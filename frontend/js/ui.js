function toast(message, type = 'info') {
  const root = document.getElementById('toast-root') || createRoot();
  const el = document.createElement('div');
  const colors = {
    info: 'border-zinc-600 bg-zinc-900/95 text-zinc-100',
    success: 'border-emerald-700 bg-emerald-950/95 text-emerald-50',
    error: 'border-red-700 bg-red-950/95 text-red-50',
    warning: 'border-amber-700 bg-amber-950/95 text-amber-50',
  };
  el.className = `pointer-events-auto mb-2 max-w-sm rounded-lg border px-4 py-3 text-sm shadow-lg backdrop-blur ${colors[type] || colors.info} animate-slide-in`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('opacity-0', 'translate-x-2', 'transition-all', 'duration-300');
    setTimeout(() => el.remove(), 350);
  }, 4200);
}

function createRoot() {
  const r = document.createElement('div');
  r.id = 'toast-root';
  r.className = 'pointer-events-none fixed bottom-4 right-4 z-[100] flex flex-col items-end';
  document.body.appendChild(r);
  return r;
}

function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
}

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

window.UI = { toast, openModal, closeModal };
