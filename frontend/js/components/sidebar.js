/**
 * Renders responsive sidebar + top bar for dashboard shells.
 * @param {'admin'|'owner'|'trainer'|'user'} role
 * @param {string} active - filename e.g. 'dashboard-user.html'
 */
function renderShell({ role, active, title }) {
  const links = {
    admin: [
      { href: 'dashboard-admin.html', label: 'Overview', icon: '📊' },
      { href: 'admin-hub.html', label: 'Finance & directory', icon: '🏛️' },
      { href: 'analytics-admin.html', label: 'Analytics', icon: '📈' },
      { href: 'profile.html', label: 'Profile', icon: '👤' },
    ],
    owner: [
      { href: 'dashboard-owner.html', label: 'Overview', icon: '💳' },
      { href: 'owner-hub.html', label: 'P&L & roster', icon: '📑' },
      { href: 'owner-store.html', label: 'Gym store', icon: '🏬' },
      { href: 'analytics-owner.html', label: 'Sales', icon: '📉' },
      { href: 'shop.html', label: 'Shop preview', icon: '🛒' },
      { href: 'profile.html', label: 'Profile', icon: '👤' },
    ],
    trainer: [
      { href: 'dashboard-trainer.html', label: 'Clients', icon: '🏋️' },
      { href: 'trainer-member.html', label: 'Member detail', icon: '🧑‍🤝‍🧑' },
      { href: 'trainer-profile.html', label: 'Coach profile', icon: '⭐' },
      { href: 'calendar.html', label: 'Calendar', icon: '📅' },
      { href: 'profile.html', label: 'Account', icon: '👤' },
    ],
    user: [
      { href: 'dashboard-user.html', label: 'My Zone', icon: '🔥' },
      { href: 'member-plans.html', label: 'Plans & diet', icon: '🥗' },
      { href: 'calendar.html', label: 'Workout calendar', icon: '📅' },
      { href: 'member-payments.html', label: 'Payments', icon: '💰' },
      { href: 'shop.html', label: 'Shop', icon: '🛒' },
      { href: 'cart.html', label: 'Cart', icon: '🧺' },
      { href: 'profile.html', label: 'Profile', icon: '👤' },
    ],
  };

  const nav = links[role] || links.user;
  const linkHtml = nav
    .map(
      (l) => `
    <a href="${l.href}" class="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${
      l.href.endsWith(active)
        ? 'bg-gradient-to-r from-red-600/30 to-orange-500/20 text-white ring-1 ring-red-500/40'
        : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'
    }">
      <span>${l.icon}</span> ${l.label}
    </a>`
    )
    .join('');

  return `
  <div class="flex min-h-screen bg-zinc-950 text-zinc-100">
    <aside class="hidden w-64 shrink-0 border-r border-zinc-800 bg-black/60 p-4 lg:block">
      <div class="mb-8 flex items-center gap-2 px-2">
        <div class="h-10 w-10 rounded-xl bg-gradient-to-br from-red-600 to-orange-500 shadow-lg shadow-red-900/40"></div>
        <div>
          <p class="text-xs uppercase tracking-widest text-zinc-500">Ultimate</p>
          <p class="text-lg font-bold text-white">Fit Zone</p>
        </div>
      </div>
      <nav class="space-y-1">${linkHtml}</nav>
      <button id="btn-logout" type="button" class="mt-8 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-300 hover:border-red-700/60 hover:text-white">Logout</button>
    </aside>
    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex items-center justify-between border-b border-zinc-800 bg-black/40 px-4 py-3 backdrop-blur lg:hidden">
        <span class="font-semibold">${title || 'Dashboard'}</span>
        <button id="mobile-menu" class="rounded-lg border border-zinc-700 px-3 py-1 text-sm">Menu</button>
      </header>
      <header class="hidden items-center justify-between border-b border-zinc-800 bg-black/40 px-8 py-4 backdrop-blur lg:flex">
        <div>
          <p class="text-xs uppercase tracking-widest text-zinc-500">${role} workspace</p>
          <h1 class="text-xl font-bold text-white">${title || 'Dashboard'}</h1>
        </div>
        <div class="flex items-center gap-3">
          <span id="notif-badge" class="hidden rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">0</span>
          <a href="profile.html" class="rounded-full border border-zinc-700 px-3 py-1 text-sm text-zinc-300 hover:border-orange-500/50">Account</a>
        </div>
      </header>
      <main id="main-content" class="flex-1 p-4 lg:p-8"></main>
    </div>
  </div>
  <div id="mobile-drawer" class="fixed inset-0 z-50 hidden bg-black/80 lg:hidden">
    <div class="ml-auto flex h-full w-64 flex-col border-l border-zinc-800 bg-zinc-950 p-4">
      <div class="mb-4 flex justify-between">
        <span class="font-bold">Menu</span>
        <button id="close-drawer" class="text-zinc-400">✕</button>
      </div>
      <nav class="space-y-1">${linkHtml}</nav>
      <button id="btn-logout-mobile" type="button" class="mt-6 rounded-xl border border-zinc-800 px-3 py-2 text-sm">Logout</button>
    </div>
  </div>`;
}

function mountShell(container, opts) {
  container.innerHTML = renderShell(opts);
  const logout = () => {
    window.Auth.clearSession();
    window.Realtime?.disconnectRealtime?.();
    window.location.href = 'login.html';
  };
  const logoutBtn = container.querySelector('#btn-logout') || document.getElementById('btn-logout');
  const logoutMobileBtn = container.querySelector('#btn-logout-mobile') || document.getElementById('btn-logout-mobile');
  logoutBtn?.addEventListener('click', logout);
  logoutMobileBtn?.addEventListener('click', logout);
  container.querySelector('#mobile-menu')?.addEventListener('click', () => {
    document.getElementById('mobile-drawer')?.classList.remove('hidden');
  });
  container.querySelector('#close-drawer')?.addEventListener('click', () => {
    document.getElementById('mobile-drawer')?.classList.add('hidden');
  });
}

window.Shell = { renderShell, mountShell };
