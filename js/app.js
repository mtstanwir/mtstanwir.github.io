/**
 * MTs Tanwirul Qulub - Main Application Controller & Router
 */
(function (global) {
  'use strict';

  let currentView = 'home';
  let currentUser = null;
  let selectedLoginRole = 'student';
  let unreadApplicants = [];
  let hasUnsavedFormInput = false;
  const ADMIN_SEEN_KEY = 'mtstq_admin_seen_ppdb_v1';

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

  function hexToRgba(hex, alpha) {
    let c = String(hex || '#0f5132').replace('#', '').trim();
    if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
    const num = parseInt(c, 16);
    if (isNaN(num)) return 'rgba(15, 81, 50, ' + alpha + ')';
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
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

    const bgAlpha = Math.max(0, Math.min(100, Number(t.bgOpacity == null ? 100 : t.bgOpacity))) / 100;
    const c1 = hexToRgba(t.bg || '#f3f7f4', bgAlpha);
    const c2 = hexToRgba(t.bgColor2 || '#dfece4', bgAlpha);
    const pageBg = (t.bgMode === 'gradient')
      ? ('linear-gradient(135deg, ' + c1 + ' 0%, ' + c2 + ' 100%)')
      : c1;
    root.style.setProperty('--page-bg-final', pageBg);
  }

  function runMotion(viewId) {
    const activeSec = document.getElementById('view-' + viewId);
    if (!activeSec || !global.gsap) return;
    try {
      const g = global.gsap;
      if (global.ScrollTrigger) g.registerPlugin(global.ScrollTrigger);

      if (viewId === 'home') {
        const tl = g.timeline({ defaults: { ease: 'power3.out' } });
        const heroBadge = activeSec.querySelector('.hero-badge');
        const heroTitle = activeSec.querySelector('.hero-school-name');
        const heroLine = activeSec.querySelector('.hero-title-line');
        const heroTagline = activeSec.querySelector('.hero-tagline');
        const heroAddr = activeSec.querySelector('.hero-address');
        const heroActs = activeSec.querySelector('.hero-actions');
        const heroMed = activeSec.querySelector('.hero-media');

        if (heroBadge) tl.fromTo(heroBadge, { opacity: 0, y: -10 }, { opacity: 1, y: 0, duration: 0.36 });
        if (heroTitle) tl.fromTo(heroTitle, { opacity: 0, y: 20, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.5 }, '-=0.18');
        if (heroLine) tl.fromTo(heroLine, { scaleX: 0, transformOrigin: 'left center' }, { scaleX: 1, duration: 0.55 }, '-=0.28');
        if (heroTagline) tl.fromTo(heroTagline, { opacity: 0, x: -14, y: 8 }, { opacity: 1, x: 0, y: 0, duration: 0.44 }, '-=0.3');
        if (heroAddr) tl.fromTo(heroAddr, { opacity: 0, x: -10, y: 8 }, { opacity: 1, x: 0, y: 0, duration: 0.4 }, '-=0.28');
        if (heroActs) tl.fromTo(heroActs, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4 }, '-=0.24');
        if (heroMed) tl.fromTo(heroMed, { opacity: 0, y: 16, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.5 }, '-=0.35');
      } else {
        const heroTxt = activeSec.querySelector('.hero-content');
        const heroMed = activeSec.querySelector('.hero-media');
        if (heroTxt) g.fromTo(heroTxt, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
        if (heroMed) g.fromTo(heroMed, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out' });
      }

      activeSec.querySelectorAll('.section-line, .motion-divider').forEach(function (ln) {
        g.fromTo(ln, { scaleX: 0, transformOrigin: 'left center' }, { scaleX: 1, duration: 0.55, ease: 'power2.out' });
      });

      const cards = activeSec.querySelectorAll('.section .card, .section .post-card-minimal');
      if (cards.length) {
        g.fromTo(cards, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.38, stagger: 0.04, ease: 'power2.out', clearProps: 'transform' });
      }
    } catch (e) { /* safe fallback */ }
  }

  function updateScrollProgressLine() {
    const line = document.getElementById('scroll-progress-line');
    if (!line) return;
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    line.style.width = pct.toFixed(1) + '%';
  }

  function closeTopMenu() {
    const drawer = document.getElementById('top-menu-drawer');
    if (drawer) drawer.classList.add('hidden');
  }

  function playNotificationSound() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [587.33, 880].forEach(function (freq, idx) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.08, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.25);
      });
    } catch (e) { /* ignore autoplay restriction */ }
  }

  function sendBrowserNotification(title, bodyText) {
    if (!('Notification' in global)) return;
    if (global.Notification.permission === 'granted') {
      try {
        new global.Notification(title, { body: bodyText });
      } catch (e) { /* ignore */ }
    }
  }

  async function requestNotifPermission() {
    if (!('Notification' in global)) {
      toast('Browser ini tidak mendukung notifikasi sistem.', 'warning');
      return;
    }
    const perm = await global.Notification.requestPermission();
    toast(perm === 'granted' ? 'Notifikasi browser aktif!' : 'Izin notifikasi ditolak browser.', perm === 'granted' ? 'success' : 'warning');
  }

  function getSeenIds() {
    try {
      const raw = global.localStorage.getItem(ADMIN_SEEN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function markAllPpdbSeen() {
    const state = global.MTsDB.getState();
    const ids = ((state && state.ppdbApplicants) || []).map(function (a) { return a.id; });
    try { global.localStorage.setItem(ADMIN_SEEN_KEY, JSON.stringify(ids)); } catch (e) { /* ignore */ }
    unreadApplicants = [];
    renderAdminNotifBar();
    syncChrome();
  }

  function renderAdminNotifBar() {
    const bar = document.getElementById('admin-live-notif-bar');
    if (!bar) return;
    if (!currentUser || currentUser.role !== 'admin' || !unreadApplicants.length) {
      bar.classList.add('hidden');
      bar.innerHTML = '';
      return;
    }
    const latest = unreadApplicants[unreadApplicants.length - 1];
    const extra = unreadApplicants.length > 1 ? ` (+${unreadApplicants.length - 1} lainnya)` : '';
    const io = global.MTsIO;
    bar.classList.remove('hidden');
    bar.innerHTML = `
      <div class="container admin-notif-inner">
        <div>🔔 <strong>Pendaftar PPDB Baru!</strong> ${io.escHtml(latest.student && latest.student.fullName || 'Calon Siswa')} (<code>${io.escHtml(latest.regNumber)}</code>)${io.escHtml(extra)}</div>
        <div style="display:flex;gap:6px;">
          <button type="button" class="btn btn-sm" id="notif-open-ppdb" style="background:#fff;color:#92400e;">Lihat Pendaftar</button>
          <button type="button" class="btn btn-sm" id="notif-dismiss-ppdb" style="background:rgba(0,0,0,0.22);color:#fff;">Tutup</button>
        </div>
      </div>
    `;
    bar.querySelector('#notif-open-ppdb').addEventListener('click', function () {
      jumpToAdminPpdb();
    });
    bar.querySelector('#notif-dismiss-ppdb').addEventListener('click', function () {
      markAllPpdbSeen();
    });
  }

  function jumpToAdminPpdb() {
    if (global.MTsAdmin && typeof global.MTsAdmin.setActiveTab === 'function') {
      global.MTsAdmin.setActiveTab('ppdb');
    }
    markAllPpdbSeen();
    navigate('admin');
  }

  function renderViewSafely(viewId, fn) {
    try {
      fn();
    } catch (err) {
      const sec = document.getElementById('view-' + viewId);
      if (sec) {
        sec.innerHTML = '<div class="container" style="padding:24px 0;"><div class="alert alert-danger">Gagal memuat halaman (' + String((err && err.message) || err) + '). Silakan muat ulang halaman.</div></div>';
      }
    }
  }

  function refreshActiveView() {
    renderViewSafely(currentView, function () {
      if (currentView === 'home') global.MTsPublic.renderHome();
      else if (currentView === 'profile') global.MTsPublic.renderProfile();
      else if (currentView === 'info') global.MTsPublic.renderInfo();
      else if (currentView === 'gallery') global.MTsPublic.renderGallery();
      else if (currentView === 'ppdb') global.MTsPublic.renderPPDB();
      else if (currentView === 'admin') global.MTsAdmin.render();
      else if (currentView === 'teacher') global.MTsTeacher.render();
      else if (currentView === 'student') global.MTsStudent.render();
    });
  }

  function canSafelyRefreshView() {
    const appModal = document.getElementById('app-modal');
    const loginModal = document.getElementById('login-modal');
    if (appModal && !appModal.classList.contains('hidden')) return false;
    if (loginModal && !loginModal.classList.contains('hidden')) return false;
    if (hasUnsavedFormInput) return false;

    const mainEl = document.getElementById('main-content');
    const active = document.activeElement;
    if (mainEl && active && mainEl.contains(active) && active.matches('input, textarea, select, [contenteditable]')) {
      return false;
    }

    // Never rebuild PPDB registration form in-place under a visitor
    if (currentView === 'ppdb' && document.getElementById('ppdb-register-form')) {
      return false;
    }
    return true;
  }

  function handleRealtimeUpdate(payload) {
    const added = (payload && payload.addedApplicants) || [];
    if (added.length && currentUser && currentUser.role === 'admin') {
      const existingIds = new Set(unreadApplicants.map(function (a) { return a.id; }));
      added.forEach(function (a) {
        if (!existingIds.has(a.id)) unreadApplicants.push(a);
      });
      const latest = added[added.length - 1];
      toast('🔔 Pendaftar Baru: ' + (latest.student ? latest.student.fullName : latest.regNumber) + ' (' + latest.regNumber + ')', 'warning');
      playNotificationSound();
      sendBrowserNotification('Pendaftar PPDB Baru!', (latest.student ? latest.student.fullName : '') + ' — ' + latest.regNumber);
    }

    if (payload && payload.source === 'local_submit') {
      syncChrome();
      return;
    }

    const drawer = document.getElementById('top-menu-drawer');
    if (drawer && !drawer.classList.contains('hidden')) {
      renderAdminNotifBar();
    } else {
      syncChrome();
    }

    if (canSafelyRefreshView()) {
      refreshActiveView();
    }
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
        <button type="button" class="menu-drawer-item" id="drawer-dash-btn"><span>👤 Buka Dashboard ${currentUser.role === 'admin' && unreadApplicants.length ? '<span class="notif-badge-dot">' + unreadApplicants.length + '</span>' : ''}</span><span>›</span></button>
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

    const sc = state.school || {};
    document.title = (sc.name && String(sc.name).trim()) ? String(sc.name).trim() : 'MTs. TANWIRUL QULUB';
    const favEl = document.getElementById('app-favicon');
    if (favEl && sc.logo) {
      if (sc.logo.startsWith('data:image/svg+xml')) favEl.type = 'image/svg+xml';
      else if (sc.logo.startsWith('data:image/png')) favEl.type = 'image/png';
      else if (sc.logo.startsWith('data:image/jpeg') || sc.logo.startsWith('data:image/jpg')) favEl.type = 'image/jpeg';
      favEl.href = sc.logo;
    }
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
    const badgeHtml = (currentUser && currentUser.role === 'admin' && unreadApplicants.length)
      ? ` <span class="notif-badge-dot">${unreadApplicants.length}</span>`
      : '';
    if (currentUser) {
      authSlot.innerHTML = `
        <div class="hdr-btn-row">
          <button class="hdr-menu-btn" id="hdr-menu-btn" aria-label="Menu">☰ Menu${badgeHtml}</button>
        </div>
      `;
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

    renderAdminNotifBar();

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
    hasUnsavedFormInput = false;
    document.querySelectorAll('.app-view').forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'view-' + view);
    });
    document.querySelectorAll('.nav-link, .mob-nav-btn').forEach(function (btn) {
      const target = btn.getAttribute('data-nav');
      const isAcc = target === 'account' && ['admin', 'teacher', 'student'].includes(view);
      btn.classList.toggle('active', target === view || isAcc);
    });

    renderViewSafely(view, function () {
      if (view === 'home') global.MTsPublic.renderHome();
      else if (view === 'profile') global.MTsPublic.renderProfile();
      else if (view === 'info') global.MTsPublic.renderInfo();
      else if (view === 'gallery') global.MTsPublic.renderGallery();
      else if (view === 'ppdb') global.MTsPublic.renderPPDB();
      else if (view === 'admin') global.MTsAdmin.render();
      else if (view === 'teacher') global.MTsTeacher.render();
      else if (view === 'student') global.MTsStudent.render();
    });

    runMotion(view);
    updateScrollProgressLine();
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
      if (user.role === 'admin') {
        const seen = getSeenIds();
        if (seen) {
          const seenSet = new Set(seen);
          unreadApplicants = (state.ppdbApplicants || []).filter(function (a) { return !seenSet.has(a.id); });
          if (unreadApplicants.length) {
            playNotificationSound();
          }
        }
      }
      closeLoginModal();
      syncChrome();
      toast('Selamat datang, ' + user.name + '!', 'success');
      goDashboard();
    });

    window.addEventListener('online', function () {
      updateNetworkBadge();
      global.MTsDB.pullFromCloud(true).catch(function () {});
    });
    window.addEventListener('offline', updateNetworkBadge);
    window.addEventListener('scroll', updateScrollProgressLine, { passive: true });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.closest && e.target.closest('#main-content') && e.target.matches('input, textarea, select')) {
        hasUnsavedFormInput = true;
      }
    }, true);
    document.addEventListener('change', function (e) {
      if (e.target && e.target.closest && e.target.closest('#main-content') && e.target.matches('input, textarea, select')) {
        hasUnsavedFormInput = true;
      }
    }, true);
    document.addEventListener('submit', function (e) {
      if (e.target && e.target.closest && e.target.closest('#main-content')) {
        hasUnsavedFormInput = false;
      }
    }, true);
    document.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('#main-content .tab-btn')) {
        hasUnsavedFormInput = false;
      }
    }, true);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && navigator.onLine !== false) {
        global.MTsDB.pullFromCloud(true).catch(function () {});
      }
    });
  }

  async function boot() {
    await global.MTsDB.init();
    currentUser = global.MTsDB.getSession();

    // Detect unseen applicants registered while Admin was offline/logged out
    const st = global.MTsDB.getState();
    const seen = getSeenIds();
    if (!seen) {
      const ids = ((st && st.ppdbApplicants) || []).map(function (a) { return a.id; });
      try { global.localStorage.setItem(ADMIN_SEEN_KEY, JSON.stringify(ids)); } catch (e) { /* ignore */ }
    } else if (currentUser && currentUser.role === 'admin') {
      const seenSet = new Set(seen);
      unreadApplicants = ((st && st.ppdbApplicants) || []).filter(function (a) { return !seenSet.has(a.id); });
    }

    global.MTsDB.onRealtimeUpdate(handleRealtimeUpdate);

    bindGlobalEvents();
    updateNetworkBadge();
    syncChrome();
    const hashView = (location.hash || '').replace('#', '');
    if (['home', 'profile', 'info', 'gallery', 'ppdb'].includes(hashView)) {
      navigate(hashView);
    } else {
      navigate('home');
    }

    // Start cloud sync immediately after first UI paint so page renders instantaneously
    setTimeout(function () {
      global.MTsDB.startRealtimeSync();
    }, 50);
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
    syncChrome: syncChrome,
    hexToRgba: hexToRgba,
    getUnreadPpdbCount: function () { return unreadApplicants.length; },
    markAllPpdbSeen: markAllPpdbSeen,
    jumpToAdminPpdb: jumpToAdminPpdb,
    requestNotifPermission: requestNotifPermission
  };

  document.addEventListener('DOMContentLoaded', boot);
})(window);
