/**
 * MTs Tanwirul Qulub - Main Application Controller & Router
 */
(function (global) {
  'use strict';

  let currentView = 'home';
  let currentUser = null;
  let selectedLoginRole = 'student';

  function toast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'success');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3600);
  }

  function openModal(title, html) {
    const backdrop = document.getElementById('app-modal');
    document.getElementById('app-modal-title').textContent = title;
    document.getElementById('app-modal-body').innerHTML = html;
    backdrop.classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('app-modal').classList.add('hidden');
  }

  function openLoginModal(defaultRole) {
    selectedLoginRole = defaultRole || 'student';
    const modal = document.getElementById('login-modal');
    modal.querySelectorAll('.role-tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-role') === selectedLoginRole);
    });
    document.getElementById('login-error').classList.add('hidden');
    modal.classList.remove('hidden');
  }

  function closeLoginModal() {
    document.getElementById('login-modal').classList.add('hidden');
  }

  function applyTheme(theme) {
    const dbTheme = (global.MTsDB && global.MTsDB.DEFAULT_THEME) || {};
    const t = Object.assign({}, dbTheme, theme || {});
    const root = document.documentElement;
    if (t.primary) root.style.setProperty('--primary', t.primary);
    if (t.primaryDark) root.style.setProperty('--primary-dark', t.primaryDark);
    if (t.accent) root.style.setProperty('--accent', t.accent);
    if (t.bg) root.style.setProperty('--bg', t.bg);
    if (t.surface) root.style.setProperty('--surface', t.surface);
    if (t.text) root.style.setProperty('--text', t.text);
    if (t.headerBg) root.style.setProperty('--header-bg', t.headerBg);
    if (t.footerBg) root.style.setProperty('--footer-bg', t.footerBg);
  }

  function closeTopMenu() {
    const drawer = document.getElementById('top-menu-drawer');
    if (drawer) drawer.classList.add('hidden');
  }

  function renderTopMenu() {
    const drawer = document.getElementById('top-menu-drawer');
    const state = global.MTsDB.getState();
    if (!drawer || !state) return;
    const online = navigator.onLine !== false;
    const pages = [
      { id: 'home', label: '🏠 Beranda' },
      { id: 'profile', label: '🏫 Profil Madrasah' },
      { id: 'info', label: '📰 Pusat Informasi' },
      { id: 'gallery', label: '📸 Dokumentasi Kegiatan' },
      { id: 'ppdb', label: '📝 PPDB Online' }
    ];
    drawer.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:2px 6px 6px;border-bottom:1px solid var(--border);">
        <strong style="font-size:.86rem;color:var(--primary-dark);">Menu Navigasi</strong>
        <span class="net-pill ${online ? '' : 'offline'}">${online ? 'Online' : 'Offline'}</span>
      </div>
      <div class="menu-section-label">Halaman Website</div>
      ${pages.map(function (p) {
        return `<button type="button" class="menu-drawer-item ${currentView === p.id ? 'active' : ''}" data-menu-nav="${p.id}"><span>${p.label}</span><span>›</span></button>`;
      }).join('')}
      <div class="menu-section-label" style="margin-top:4px;border-top:1px solid var(--border);padding-top:8px;">Akun &amp; Portal</div>
      ${currentUser ? `
        <button type="button" class="menu-drawer-item" id="drawer-dash-btn"><span>👤 Buka Dashboard</span><span>›</span></button>
        <button type="button" class="menu-drawer-item" id="drawer-logout-btn" style="color:var(--danger);"><span>🚪 Keluar Akun</span><span>›</span></button>
      ` : `
        <button type="button" class="menu-drawer-item" data-menu-login="student"><span>🎓 Login Siswa</span><span>›</span></button>
        <button type="button" class="menu-drawer-item" data-menu-login="teacher"><span>👨‍🏫 Login Guru</span><span>›</span></button>
        <button type="button" class="menu-drawer-item" data-menu-login="admin"><span>⚙️ Login Admin</span><span>›</span></button>
      `}
    `;

    drawer.querySelectorAll('[data-menu-nav]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeTopMenu();
        navigate(btn.getAttribute('data-menu-nav'));
      });
    });
    drawer.querySelectorAll('[data-menu-login]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeTopMenu();
        openLoginModal(btn.getAttribute('data-menu-login'));
      });
    });
    const dDash = drawer.querySelector('#drawer-dash-btn');
    if (dDash) dDash.addEventListener('click', function () { closeTopMenu(); goDashboard(); });
    const dOut = drawer.querySelector('#drawer-logout-btn');
    if (dOut) dOut.addEventListener('click', function () { closeTopMenu(); logout(); });
  }

  function updateNetworkBadge() {
    renderTopMenu();
  }

  function syncChrome() {
    const state = global.MTsDB.getState();
    const io = global.MTsIO;
    if (!state) return;

    applyTheme(state.theme);

    const sc = state.school;
    document.title = sc.name + ' — Portal Madrasah & PPDB Online';
    const hdrLogo = document.getElementById('hdr-logo');
    const ftrLogo = document.getElementById('ftr-logo');
    if (hdrLogo) hdrLogo.src = sc.logo;
    if (ftrLogo) ftrLogo.src = sc.logo;
    document.getElementById('hdr-school-name').textContent = sc.name;
    document.getElementById('hdr-school-sub').textContent = sc.address;
    document.getElementById('ftr-school-name').textContent = sc.name;
    document.getElementById('ftr-copy-name').textContent = sc.name;
    document.getElementById('ftr-tagline').textContent = sc.tagline;
    document.getElementById('ftr-address').textContent = sc.address + ' - POS: ' + sc.postalCode + ' (' + sc.province + ')';
    document.getElementById('ftr-version').textContent = (state.meta && state.meta.appVersion) || '1.2.0';

    const contactsEl = document.getElementById('ftr-contacts');
    if (contactsEl) {
      contactsEl.innerHTML = state.ppdbConfig.contacts.map(function (c) {
        return `<div>${io.escHtml(c.name)}: <a href="${io.toWaLink(c.phone)}" target="_blank" rel="noopener">${io.escHtml(c.phone)}</a></div>`;
      }).join('');
    }

    const authSlot = document.getElementById('auth-header-slot');
    const mobAccLabel = document.getElementById('mob-account-label');
    if (currentUser) {
      authSlot.innerHTML = `
        <div class="hdr-btn-row">
          <button class="btn btn-primary btn-sm" id="hdr-dash-btn">Dashboard</button>
          <button class="btn btn-ghost btn-sm" id="hdr-logout-btn">Keluar</button>
          <button class="hdr-menu-btn" id="hdr-menu-btn" aria-label="Menu">☰ Menu</button>
        </div>
      `;
      document.getElementById('hdr-dash-btn').addEventListener('click', goDashboard);
      document.getElementById('hdr-logout-btn').addEventListener('click', logout);
      if (mobAccLabel) mobAccLabel.textContent = 'Akun';
    } else {
      authSlot.innerHTML = `
        <div class="hdr-btn-row">
          <button class="btn btn-primary btn-sm" id="hdr-login-btn">Login</button>
          <button class="hdr-menu-btn" id="hdr-menu-btn" aria-label="Menu">☰ Menu</button>
        </div>
      `;
      document.getElementById('hdr-login-btn').addEventListener('click', function () {
        openLoginModal('student');
      });
      if (mobAccLabel) mobAccLabel.textContent = 'Login';
    }

    const menuBtn = document.getElementById('hdr-menu-btn');
    if (menuBtn) {
      menuBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        renderTopMenu();
        document.getElementById('top-menu-drawer').classList.toggle('hidden');
      });
    }
    renderTopMenu();
  }

  function navigate(view) {
    if (view === 'account') {
      if (currentUser) return goDashboard();
      return openLoginModal('student');
    }

    if ((view === 'admin' || view === 'teacher' || view === 'student') && (!currentUser || currentUser.role !== view)) {
      openLoginModal(view);
      return;
    }

    currentView = view;
    document.querySelectorAll('.app-view').forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'view-' + view);
    });
    document.querySelectorAll('.nav-link, .mob-nav-btn').forEach(function (btn) {
      const target = btn.getAttribute('data-nav');
      const isAcc = target === 'account' && ['admin', 'teacher', 'student'].includes(view);
      btn.classList.toggle('active', target === view || isAcc);
    });

    if (view === 'home') global.MTsPublic.renderHome();
    else if (view === 'profile') global.MTsPublic.renderProfile();
    else if (view === 'info') global.MTsPublic.renderInfo();
    else if (view === 'gallery') global.MTsPublic.renderGallery();
    else if (view === 'ppdb') global.MTsPublic.renderPPDB();
    else if (view === 'admin') global.MTsAdmin.render();
    else if (view === 'teacher') global.MTsTeacher.render();
    else if (view === 'student') global.MTsStudent.render();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goDashboard() {
    if (!currentUser) return openLoginModal('student');
    navigate(currentUser.role);
  }

  function logout() {
    global.MTsDB.clearSession();
    currentUser = null;
    syncChrome();
    toast('Anda telah keluar dari akun.', 'success');
    navigate('home');
  }

  function getCurrentUser() {
    return currentUser;
  }

  function bindGlobalEvents() {
    document.addEventListener('click', function (e) {
      const drawer = document.getElementById('top-menu-drawer');
      if (drawer && !drawer.classList.contains('hidden')) {
        if (!e.target.closest('#top-menu-drawer') && !e.target.closest('#hdr-menu-btn')) {
          closeTopMenu();
        }
      }
      const navTarget = e.target.closest('[data-nav]');
      if (navTarget) {
        e.preventDefault();
        closeTopMenu();
        navigate(navTarget.getAttribute('data-nav'));
        return;
      }
      const loginTrigger = e.target.closest('[data-open-login]');
      if (loginTrigger) {
        e.preventDefault();
        closeTopMenu();
        openLoginModal(loginTrigger.getAttribute('data-open-login'));
      }
    });

    document.getElementById('app-modal-close').addEventListener('click', closeModal);
    document.getElementById('app-modal').addEventListener('click', function (e) {
      if (e.target.id === 'app-modal') closeModal();
    });

    document.getElementById('login-modal-close').addEventListener('click', closeLoginModal);
    document.getElementById('login-modal').addEventListener('click', function (e) {
      if (e.target.id === 'login-modal') closeLoginModal();
    });

    document.querySelectorAll('#login-role-tabs .role-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        selectedLoginRole = tab.getAttribute('data-role');
        document.querySelectorAll('#login-role-tabs .role-tab').forEach(function (t) {
          t.classList.toggle('active', t === tab);
        });
      });
    });

    document.querySelectorAll('[data-demo-user]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.getElementById('login-username').value = btn.getAttribute('data-demo-user');
        document.getElementById('login-password').value = btn.getAttribute('data-demo-pass');
        const role = btn.getAttribute('data-demo-role');
        selectedLoginRole = role;
        document.querySelectorAll('#login-role-tabs .role-tab').forEach(function (t) {
          t.classList.toggle('active', t.getAttribute('data-role') === role);
        });
      });
    });

    document.getElementById('login-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const uname = String(document.getElementById('login-username').value || '').trim();
      const pass = String(document.getElementById('login-password').value || '');
      const errEl = document.getElementById('login-error');
      const state = global.MTsDB.getState();
      const passHash = global.MTsDB.hashPassword(pass);

      // Allow student login by NISN or username
      let user = state.users.find(function (u) {
        if (u.username.toLowerCase() === uname.toLowerCase()) return true;
        if (u.role === 'student' && u.refId) {
          const stu = state.students.find(function (s) { return s.id === u.refId; });
          if (stu && stu.nisn === uname) return true;
        }
        return false;
      });

      if (!user || user.passwordHash !== passHash) {
        errEl.textContent = 'Username/NISN atau password salah.';
        errEl.classList.remove('hidden');
        return;
      }
      if (user.active === false) {
        errEl.textContent = 'Akun Anda sedang dinonaktifkan. Hubungi Admin Madrasah.';
        errEl.classList.remove('hidden');
        return;
      }

      currentUser = user;
      global.MTsDB.saveSession(user);
      closeLoginModal();
      syncChrome();
      toast('Selamat datang, ' + user.name + '!', 'success');
      goDashboard();
    });

    window.addEventListener('online', updateNetworkBadge);
    window.addEventListener('offline', updateNetworkBadge);
  }

  async function boot() {
    await global.MTsDB.init();
    currentUser = global.MTsDB.getSession();
    bindGlobalEvents();
    updateNetworkBadge();
    syncChrome();
    const hashView = (location.hash || '').replace('#', '');
    if (['home', 'profile', 'info', 'gallery', 'ppdb'].includes(hashView)) {
      navigate(hashView);
    } else {
      navigate('home');
    }
  }

  global.MTsApp = {
    toast: toast,
    openModal: openModal,
    closeModal: closeModal,
    openLoginModal: openLoginModal,
    navigate: navigate,
    goDashboard: goDashboard,
    logout: logout,
    getCurrentUser: getCurrentUser,
    syncChrome: syncChrome
  };

  document.addEventListener('DOMContentLoaded', boot);
})(window);
