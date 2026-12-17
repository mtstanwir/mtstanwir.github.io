/**
 * MTs Tanwirul Qulub - Public Views (Home, Profile, Info, Gallery, PPDB)
 */
(function (global) {
  'use strict';

  let infoFilter = 'Semua';
  let infoSearch = '';
  let galleryFilter = 'Semua';
  let ppdbActiveTab = 'form';
  let uploadedDocsDraft = {};
  let heroSlideTimer = null;
  let heroSlideIndex = 0;
  let heroBgSlideTimer = null;
  let heroBgSlideIndex = 0;

  function getHelpers() {
    return {
      db: global.MTsDB,
      io: global.MTsIO,
      app: global.MTsApp
    };
  }

  function getYoutubeEmbedUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    const m = s.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
    return m ? 'https://www.youtube.com/embed/' + m[1] : '';
  }

  function renderMinimalPostCard(p, io) {
    const isVideo = p.mediaType === 'video';
    const thumb = p.image || 'assets/images/kegiatan-1.jpg';
    const focus = p.imageFocus || {};
    const fx = Math.max(0, Math.min(100, Number(focus.x == null ? 50 : focus.x)));
    const fy = Math.max(0, Math.min(100, Number(focus.y == null ? 50 : focus.y)));
    const fz = Math.max(100, Math.min(200, Number(focus.zoom == null ? 100 : focus.zoom)));
    const imgStyle = `object-position:${fx}% ${fy}%;transform:scale(${(fz / 100).toFixed(2)});transform-origin:${fx}% ${fy}%;`;
    return `
      <article class="card post-card-minimal" data-read-post="${io.escHtml(p.id)}">
        <div class="post-media-wrap">
          <img src="${io.escHtml(thumb)}" alt="${io.escHtml(p.title)}" loading="lazy" style="${imgStyle}" />
          ${isVideo ? '<span class="video-pill">▶ Video</span>' : ''}
        </div>
        <div class="post-body" style="padding:12px 14px;">
          <h3 class="post-title" style="margin:0;font-size:.95rem;">${io.escHtml(p.title)}</h3>
        </div>
      </article>
    `;
  }

  function renderHome() {
    const { db, io, app } = getHelpers();
    const state = db.getState();
    const el = document.getElementById('view-home');
    if (!el || !state) return;

    if (heroSlideTimer) {
      clearInterval(heroSlideTimer);
      heroSlideTimer = null;
    }
    if (heroBgSlideTimer) {
      clearInterval(heroBgSlideTimer);
      heroBgSlideTimer = null;
    }

    const sc = state.school;
    const ppdb = state.ppdbConfig;
    const th = Object.assign({}, db.DEFAULT_THEME, state.theme || {});

    const sortedPosts = state.posts.slice().sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return String(b.date).localeCompare(String(a.date));
    });

    const latestPosts = sortedPosts.slice(0, 3);
    const showDesktopSlide = sc.showHeroSlideshow !== false;
    const showMobileSlide = sc.showHeroSlideshowMobile !== false;
    const isMobileNow = global.innerWidth <= 960;
    const hasSlideshowMarkup = showDesktopSlide || showMobileSlide;
    const slideshowItems = hasSlideshowMarkup ? state.gallery.slice(0, 5) : [];
    if (heroSlideIndex >= slideshowItems.length) heroSlideIndex = 0;
    const latestGallery = state.gallery.slice(0, 5);
    const upcomingCal = state.calendar.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    }).slice(0, 4);

    const heroAlpha = Math.max(0, Math.min(100, Number(th.heroBgOpacity == null ? 78 : th.heroBgOpacity))) / 100;
    const hc1 = app.hexToRgba(th.heroBgColor1 || '#0a3622', heroAlpha);
    const hc2 = app.hexToRgba(th.heroBgColor2 || '#166534', heroAlpha);
    const angle = Number(th.heroBgAngle) || 115;
    const overlayGrad = (th.heroBgMode === 'solid')
      ? `linear-gradient(0deg, ${hc1}, ${hc1})`
      : `linear-gradient(${angle}deg, ${hc1} 0%, ${hc2} 100%)`;

    const bgMode = sc.heroBgDisplayMode || (sc.heroBg === '' ? 'color' : 'single');
    const singleHeroBg = sc.heroBg != null ? sc.heroBg : 'assets/images/hero-bg.jpg';
    let bgLayerUrls = [];
    if (bgMode === 'slideshow') {
      const slideList = (Array.isArray(sc.heroBgSlides) ? sc.heroBgSlides : []).map(function (s) {
        return typeof s === 'string' ? s : (s && s.image);
      }).filter(Boolean);
      bgLayerUrls = slideList.length ? slideList : (singleHeroBg ? [singleHeroBg] : []);
    } else if (bgMode === 'single' && singleHeroBg) {
      bgLayerUrls = [singleHeroBg];
    }
    if (heroBgSlideIndex >= bgLayerUrls.length) heroBgSlideIndex = 0;

    const nameSize = Math.max(20, Math.min(64, Number(sc.nameSize) || 38));
    const taglineSize = Math.max(12, Math.min(28, Number(sc.taglineSize) || 16));
    const addressSize = Math.max(11, Math.min(24, Number(sc.addressSize) || 14));
    const taglineTrim = String(sc.tagline || '').trim();
    const showAddress = sc.showAddressOnHome !== false && String(sc.address || '').trim() !== '';
    const isHeroBlur = th.heroBgBlurMode === 'blur' && Number(th.heroBgBlur) > 0;
    const blurPx = isHeroBlur ? Math.min(20, Math.max(1, Number(th.heroBgBlur))) : 0;
    const bgLayerEffect = isHeroBlur
      ? `filter:blur(${blurPx}px);transform:scale(1.06);`
      : 'filter:none;transform:none;';

    el.innerHTML = `
      <div class="hero ${heroAlpha === 0 ? 'hero-no-overlay' : ''}">
        <div class="hero-bg-layers">
          ${bgLayerUrls.map(function (bgUrl, idx) {
            return `<div class="hero-bg-layer ${idx === heroBgSlideIndex ? 'active' : ''}" style="background-image:url('${io.escHtml(bgUrl)}');${bgLayerEffect}"></div>`;
          }).join('')}
        </div>
        <div class="hero-bg-overlay" style="background-image:${overlayGrad};"></div>
        <div class="container hero-grid ${showDesktopSlide ? '' : 'hero-grid-single'}" id="hero-grid-box">
          <div class="hero-content">
            <div class="hero-top-info">
              ${String(sc.accreditation || '').trim() ? `<div class="hero-badge">${io.escHtml(sc.accreditation)}</div>` : ''}
              <h1 class="hero-school-name" style="font-size:clamp(${Math.max(20, Math.round(nameSize * 0.68))}px, 3.3vw, ${nameSize}px);margin-bottom:2px;">${io.escHtml(sc.name)}</h1>
              <div class="hero-title-line"></div>
              ${taglineTrim ? `<p class="hero-tagline" style="font-size:${taglineSize}px;${showAddress ? '' : 'margin-bottom:6px;'}">${io.escHtml(taglineTrim)}</p>` : ''}
              ${showAddress ? `<div class="hero-address" style="font-size:${addressSize}px;${taglineTrim ? '' : 'margin-top:2px;'}">📍 ${io.escHtml(sc.address)} - POS: ${io.escHtml(sc.postalCode)}</div>` : ''}
            </div>
            <div class="hero-actions">
              <button class="btn btn-outline" style="background:rgba(10,36,22,0.62);color:#fff;border-color:rgba(255,255,255,0.52);" data-nav="profile">🏫 Profil Madrasah</button>
              <button class="btn btn-accent" data-nav="ppdb">📝 Daftar Sekarang</button>
            </div>
          </div>
          <div id="hero-desktop-slide-slot"></div>
        </div>
      </div>
      <div class="container hero-mobile-slideshow-wrap ${showMobileSlide ? '' : 'hidden'}" id="hero-mobile-slide-slot"></div>

      ${hasSlideshowMarkup ? `
        <div class="hero-media hidden" id="hero-media-node">
          <div class="hero-slideshow" id="hero-slideshow">
            ${slideshowItems.length ? slideshowItems.map(function (item, idx) {
              return `
                <div class="hero-slide ${idx === heroSlideIndex ? 'active' : ''}" data-slide-idx="${idx}" data-open-gallery="${io.escHtml(item.id)}" title="Klik untuk melihat detail foto">
                  <img src="${io.escHtml(item.image)}" alt="${io.escHtml(item.title)}" />
                </div>
              `;
            }).join('') : '<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#cbd5e1;">Belum ada foto kegiatan</div>'}
            ${slideshowItems.length > 1 ? `
              <button type="button" class="slide-arrow prev" id="hero-slide-prev" aria-label="Foto sebelumnya">&#8249;</button>
              <button type="button" class="slide-arrow next" id="hero-slide-next" aria-label="Foto berikutnya">&#8250;</button>
            ` : ''}
          </div>
          ${slideshowItems.length > 1 ? `
            <div class="slide-dots" id="hero-slide-dots">
              ${slideshowItems.map(function (_, idx) {
                return `<button type="button" class="slide-dot ${idx === heroSlideIndex ? 'active' : ''}" data-dot-idx="${idx}" aria-label="Slide ${idx + 1}"></button>`;
              }).join('')}
            </div>
          ` : ''}
        </div>
      ` : ''}

      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Pusat Informasi &amp; Pengumuman</h2>
              <p class="section-sub">Berita terbaru, video, prestasi, dan informasi resmi ${io.escHtml(sc.name)}</p>
              <div class="section-line"></div>
            </div>
            <button class="btn btn-ghost btn-sm" data-nav="info">Lihat Semua →</button>
          </div>
          <div class="grid-3">
            ${latestPosts.map(function (p) { return renderMinimalPostCard(p, io); }).join('')}
          </div>
        </div>
      </section>

      <div class="container"><div class="motion-divider"></div></div>

      <section class="section" style="padding-top:16px;">
        <div class="container">
          <div class="section-header">
            <div>
              <h2 class="section-title">Dokumentasi Kegiatan</h2>
              <p class="section-sub">Momen kegiatan akademik, keagamaan, dan ekstrakurikuler siswa</p>
              <div class="section-line"></div>
            </div>
            <button class="btn btn-ghost btn-sm" data-nav="gallery">Galeri Lengkap →</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;">
            ${latestGallery.map(function (g) {
              return `
                <div class="card post-card" style="cursor:pointer;" data-open-gallery="${io.escHtml(g.id)}">
                  <img class="post-cover" style="height:155px;object-position:center 22%;" src="${io.escHtml(g.image)}" alt="${io.escHtml(g.title)}" loading="lazy" />
                  <div class="post-body" style="padding:12px;">
                    <div class="post-meta"><span class="badge badge-info">${io.escHtml(g.category)}</span><span>${io.formatDate(g.date)}</span></div>
                    <strong style="font-size:.9rem;">${io.escHtml(g.title)}</strong>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>

      <section class="section" style="padding-top:6px;">
        <div class="container grid-2">
          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">📅 Agenda &amp; Kalender Madrasah</h3>
            <div class="form-stack">
              ${upcomingCal.length ? upcomingCal.map(function (c) {
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;background:var(--surface-2);border-radius:9px;border:1px solid var(--border);">
                    <div>
                      <strong style="font-size:.9rem;">${io.escHtml(c.title)}</strong>
                      <div class="text-xs text-muted">${io.formatDate(c.date)}</div>
                    </div>
                    <span class="badge badge-primary">${io.escHtml(c.category)}</span>
                  </div>
                `;
              }).join('') : '<p class="text-muted text-sm">Belum ada agenda terdekat.</p>'}
            </div>
          </div>

          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">📞 Kontak Cepat Informasi PPDB</h3>
            <p class="text-sm text-muted">Butuh bantuan pendaftaran atau informasi madrasah? Hubungi panitia resmi kami:</p>
            <div class="form-stack">
              ${ppdb.contacts.map(function (ct) {
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;background:var(--surface-2);border-radius:9px;border:1px solid var(--border);">
                    <div>
                      <strong style="font-size:.9rem;">${io.escHtml(ct.name)}</strong>
                      <div class="text-xs text-muted">${io.escHtml(ct.role)} • ${io.escHtml(ct.phone)}</div>
                    </div>
                    <a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="${io.toWaLink(ct.phone, 'Assalamu\'alaikum, saya ingin bertanya mengenai PPDB MTs Tanwirul Qulub.')}">WhatsApp</a>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </section>
    `;

    const mediaNode = el.querySelector('#hero-media-node');
    const deskSlot = el.querySelector('#hero-desktop-slide-slot');
    const mobSlot = el.querySelector('#hero-mobile-slide-slot');
    function syncSlideshowPlacement() {
      if (!mediaNode || !deskSlot || !mobSlot) return;
      const isMob = global.innerWidth <= 960;
      const visible = isMob ? showMobileSlide : showDesktopSlide;
      mediaNode.classList.toggle('hidden', !visible);
      mobSlot.classList.toggle('hidden', !isMob || !showMobileSlide);
      const targetSlot = isMob ? mobSlot : deskSlot;
      if (mediaNode.parentNode !== targetSlot) {
        targetSlot.appendChild(mediaNode);
      }
    }
    syncSlideshowPlacement();
    if (!global.__mtstqSlideResizeBound && global.matchMedia) {
      global.__mtstqSlideResizeBound = true;
      global.matchMedia('(max-width: 960px)').addEventListener('change', function () {
        const curMedia = document.getElementById('hero-media-node');
        const curDesk = document.getElementById('hero-desktop-slide-slot');
        const curMob = document.getElementById('hero-mobile-slide-slot');
        const st = db.getState();
        if (!curMedia || !curDesk || !curMob || !st) return;
        const scCur = st.school || {};
        const isMob = global.innerWidth <= 960;
        const vis = isMob ? (scCur.showHeroSlideshowMobile !== false) : (scCur.showHeroSlideshow !== false);
        curMedia.classList.toggle('hidden', !vis);
        curMob.classList.toggle('hidden', !isMob || scCur.showHeroSlideshowMobile === false);
        (isMob ? curMob : curDesk).appendChild(curMedia);
      });
    }

    el.querySelectorAll('[data-read-post]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openPostModal(btn.getAttribute('data-read-post'));
      });
    });
    el.querySelectorAll('[data-open-gallery]').forEach(function (card) {
      card.addEventListener('click', function () {
        openGalleryModal(card.getAttribute('data-open-gallery'));
      });
    });

    if (slideshowItems.length > 1) {
      const updateSlideUI = function (nextIdx) {
        heroSlideIndex = (nextIdx + slideshowItems.length) % slideshowItems.length;
        el.querySelectorAll('.hero-slide').forEach(function (s, i) {
          s.classList.toggle('active', i === heroSlideIndex);
        });
        el.querySelectorAll('.slide-dot').forEach(function (d, i) {
          d.classList.toggle('active', i === heroSlideIndex);
        });
      };
      const prevBtn = el.querySelector('#hero-slide-prev');
      const nextBtn = el.querySelector('#hero-slide-next');
      if (prevBtn) prevBtn.addEventListener('click', function () { updateSlideUI(heroSlideIndex - 1); });
      if (nextBtn) nextBtn.addEventListener('click', function () { updateSlideUI(heroSlideIndex + 1); });
      el.querySelectorAll('[data-dot-idx]').forEach(function (dot) {
        dot.addEventListener('click', function () {
          updateSlideUI(Number(dot.getAttribute('data-dot-idx')) || 0);
        });
      });
      heroSlideTimer = setInterval(function () {
        if (!document.getElementById('view-home').classList.contains('active')) return;
        updateSlideUI(heroSlideIndex + 1);
      }, 4200);
    }

    if (bgLayerUrls.length > 1) {
      heroBgSlideTimer = setInterval(function () {
        const homeEl = document.getElementById('view-home');
        if (!homeEl || !homeEl.classList.contains('active')) return;
        heroBgSlideIndex = (heroBgSlideIndex + 1) % bgLayerUrls.length;
        el.querySelectorAll('.hero-bg-layer').forEach(function (layer, idx) {
          layer.classList.toggle('active', idx === heroBgSlideIndex);
        });
      }, 5200);
    }

    const dashBtn = el.querySelector('#home-open-dash');
    if (dashBtn) {
      dashBtn.addEventListener('click', function () { app.goDashboard(); });
    }
    const logoutBtn = el.querySelector('#home-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () { app.logout(); });
    }
  }

  function renderProfile() {
    const { db, io } = getHelpers();
    const state = db.getState();
    const el = document.getElementById('view-profile');
    if (!el || !state) return;
    const sc = state.school;

    el.innerHTML = `
      <div class="dash-header">
        <div class="container">
          <h1 style="margin:0;font-size:1.6rem;">Profil ${io.escHtml(sc.name)}</h1>
          <p style="margin:4px 0 0;opacity:.9;">${io.escHtml(sc.address)} - POS: ${io.escHtml(sc.postalCode)}</p>
        </div>
      </div>

      <div class="container form-stack">
        <div class="grid-2">
          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">Identitas Madrasah</h3>
            <div class="table-wrap">
              <table>
                <tbody>
                  <tr><th>Nama Madrasah</th><td>${io.escHtml(sc.name)}</td></tr>
                  <tr><th>NPSN / Akreditasi</th><td>${io.escHtml(sc.npsn)} / <span class="badge badge-success">${io.escHtml(sc.accreditation)}</span></td></tr>
                  <tr><th>Kepala Madrasah</th><td>${io.escHtml(sc.headmaster)}</td></tr>
                  <tr><th>Alamat</th><td>${io.escHtml(sc.address)}</td></tr>
                  <tr><th>Kode Pos / Provinsi</th><td>${io.escHtml(sc.postalCode)} • ${io.escHtml(sc.province)}</td></tr>
                  <tr><th>Telepon / Email</th><td>${io.escHtml(sc.phone)} • ${io.escHtml(sc.email)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">Visi &amp; Misi</h3>
            <div class="alert alert-info mb-2"><strong>Visi:</strong><br>${io.escHtml(sc.vision)}</div>
            <strong class="text-sm">Misi Madrasah:</strong>
            <ol style="padding-left:18px;margin:6px 0 0;font-size:.88rem;">
              ${sc.missions.map(function (m) { return '<li style="margin-bottom:5px;">' + io.escHtml(m) + '</li>'; }).join('')}
            </ol>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Sejarah &amp; Fasilitas</h3>
          <p class="text-sm">${io.escHtml(sc.history)}</p>
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">
            ${sc.facilities.map(function (f) { return '<span class="badge badge-primary">✓ ' + io.escHtml(f) + '</span>'; }).join('')}
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Dewan Guru &amp; Staf Pengajar</h3>
          <div class="grid-2">
            ${state.teachers.map(function (t) {
              const cls = state.classes.find(function (c) { return c.id === t.waliKelasId; });
              const mapels = (t.subjectIds || []).map(function (sid) {
                const sub = state.subjects.find(function (s) { return s.id === sid; });
                return sub ? sub.name : '';
              }).filter(Boolean).join(', ');
              return `
                <div class="card card-compact" style="display:flex;gap:12px;align-items:flex-start;box-shadow:none;">
                  <img class="avatar-lg" src="${io.escHtml(t.photo || db.makeAvatarSvg('GR', '#0f5132'))}" alt="${io.escHtml(t.name)}" />
                  <div>
                    <strong>${io.escHtml(t.name)}</strong>
                    <div class="mt-1" style="display:flex;flex-wrap:wrap;gap:5px;">
                      <span class="badge badge-primary">${io.escHtml(t.position)}</span>
                      ${t.isWaliKelas && cls ? `<span class="badge badge-accent">Wali Kelas ${io.escHtml(cls.name)}</span>` : ''}
                    </div>
                    <div class="text-xs text-muted mt-1">Mapel: ${io.escHtml(mapels || '-')}</div>
                    <div class="text-xs text-muted">${io.escHtml(t.bio || '')}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Program Ekstrakurikuler</h3>
          <div class="grid-2">
            ${state.extracurriculars.map(function (e) {
              const coach = state.teachers.find(function (t) { return t.id === e.coachTeacherId; });
              return `
                <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <strong>${io.escHtml(e.name)}</strong>
                    <span class="badge badge-info">${io.escHtml(e.schedule)}</span>
                  </div>
                  <div class="text-xs text-muted mt-1">Pembina: ${io.escHtml(coach ? coach.name : '-')}</div>
                  <p class="text-sm mt-1 mb-0">${io.escHtml(e.description)}</p>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderInfo() {
    const { db, io } = getHelpers();
    const state = db.getState();
    const el = document.getElementById('view-info');
    if (!el || !state) return;

    const categories = ['Semua'].concat(Array.from(new Set(state.posts.map(function (p) { return p.category; }))));
    const filtered = state.posts.filter(function (p) {
      const matchCat = infoFilter === 'Semua' || p.category === infoFilter;
      const q = infoSearch.trim().toLowerCase();
      const matchQ = !q || p.title.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q) || p.content.toLowerCase().includes(q);
      return matchCat && matchQ;
    }).sort(function (a, b) {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return String(b.date).localeCompare(String(a.date));
    });

    el.innerHTML = `
      <div class="dash-header">
        <div class="container">
          <h1 style="margin:0;font-size:1.6rem;">Pusat Informasi &amp; Postingan</h1>
          <p style="margin:4px 0 0;opacity:.9;">Pengumuman resmi, berita prestasi, dan agenda ${io.escHtml(state.school.name)}</p>
        </div>
      </div>
      <div class="container">
        <div class="card mb-3" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${categories.map(function (cat) {
              return `<button class="btn-chip ${infoFilter === cat ? 'active' : ''}" data-info-cat="${io.escHtml(cat)}">${io.escHtml(cat)}</button>`;
            }).join('')}
          </div>
          <input type="search" id="info-search-input" value="${io.escHtml(infoSearch)}" placeholder="Cari informasi atau pengumuman..." style="padding:8px 12px;border:1px solid var(--border);border-radius:9px;flex:1;min-width:190px;" />
        </div>

        <div class="grid-3">
          ${filtered.length ? filtered.map(function (p) { return renderMinimalPostCard(p, io); }).join('') : '<div class="card"><p class="text-muted">Tidak ada postingan yang cocok dengan pencarian.</p></div>'}
        </div>
      </div>
    `;

    el.querySelectorAll('[data-info-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        infoFilter = btn.getAttribute('data-info-cat');
        renderInfo();
      });
    });
    const searchEl = el.querySelector('#info-search-input');
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        infoSearch = searchEl.value;
        renderInfo();
        const nextInput = document.getElementById('info-search-input');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(infoSearch.length, infoSearch.length);
        }
      });
    }
    const mediaNode = el.querySelector('#hero-media-node');
    const deskSlot = el.querySelector('#hero-desktop-slide-slot');
    const mobSlot = el.querySelector('#hero-mobile-slide-slot');
    function syncSlideshowPlacement() {
      if (!mediaNode || !deskSlot || !mobSlot) return;
      const isMob = global.innerWidth <= 960;
      const visible = isMob ? showMobileSlide : showDesktopSlide;
      mediaNode.classList.toggle('hidden', !visible);
      mobSlot.classList.toggle('hidden', !isMob || !showMobileSlide);
      const targetSlot = isMob ? mobSlot : deskSlot;
      if (mediaNode.parentNode !== targetSlot) {
        targetSlot.appendChild(mediaNode);
      }
    }
    syncSlideshowPlacement();
    if (!global.__mtstqSlideResizeBound && global.matchMedia) {
      global.__mtstqSlideResizeBound = true;
      global.matchMedia('(max-width: 960px)').addEventListener('change', function () {
        const curMedia = document.getElementById('hero-media-node');
        const curDesk = document.getElementById('hero-desktop-slide-slot');
        const curMob = document.getElementById('hero-mobile-slide-slot');
        const st = db.getState();
        if (!curMedia || !curDesk || !curMob || !st) return;
        const scCur = st.school || {};
        const isMob = global.innerWidth <= 960;
        const vis = isMob ? (scCur.showHeroSlideshowMobile !== false) : (scCur.showHeroSlideshow !== false);
        curMedia.classList.toggle('hidden', !vis);
        curMob.classList.toggle('hidden', !isMob || scCur.showHeroSlideshowMobile === false);
        (isMob ? curMob : curDesk).appendChild(curMedia);
      });
    }

    el.querySelectorAll('[data-read-post]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openPostModal(btn.getAttribute('data-read-post'));
      });
    });
  }

  function renderGallery() {
    const { db, io } = getHelpers();
    const state = db.getState();
    const el = document.getElementById('view-gallery');
    if (!el || !state) return;

    const cats = ['Semua'].concat(Array.from(new Set(state.gallery.map(function (g) { return g.category; }))));
    const items = state.gallery.filter(function (g) {
      return galleryFilter === 'Semua' || g.category === galleryFilter;
    });

    el.innerHTML = `
      <div class="dash-header">
        <div class="container">
          <h1 style="margin:0;font-size:1.6rem;">Dokumentasi Kegiatan</h1>
          <p style="margin:4px 0 0;opacity:.9;">Galeri foto kegiatan santri &amp; siswa ${io.escHtml(state.school.name)}</p>
        </div>
      </div>
      <div class="container">
        <div class="card mb-3" style="display:flex;flex-wrap:wrap;gap:6px;">
          ${cats.map(function (c) {
            return `<button class="btn-chip ${galleryFilter === c ? 'active' : ''}" data-gal-cat="${io.escHtml(c)}">${io.escHtml(c)}</button>`;
          }).join('')}
        </div>
        <div class="grid-3">
          ${items.length ? items.map(function (g) {
            return `
              <div class="card post-card" style="cursor:pointer;" data-open-gallery="${io.escHtml(g.id)}">
                <img class="post-cover" style="height:200px;" src="${io.escHtml(g.image)}" alt="${io.escHtml(g.title)}" />
                <div class="post-body">
                  <div class="post-meta">
                    <span class="badge badge-info">${io.escHtml(g.category)}</span>
                    <span>${io.formatDate(g.date)}</span>
                  </div>
                  <h3 class="post-title">${io.escHtml(g.title)}</h3>
                  <p class="post-excerpt">${io.escHtml(g.description)}</p>
                </div>
              </div>
            `;
          }).join('') : '<div class="card"><p class="text-muted">Belum ada dokumentasi pada kategori ini.</p></div>'}
        </div>
      </div>
    `;

    el.querySelectorAll('[data-gal-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        galleryFilter = btn.getAttribute('data-gal-cat');
        renderGallery();
      });
    });
    el.querySelectorAll('[data-open-gallery]').forEach(function (card) {
      card.addEventListener('click', function () {
        openGalleryModal(card.getAttribute('data-open-gallery'));
      });
    });
  }

  async function openPostModal(postId) {
    const { db, io, app } = getHelpers();
    const p = db.getState().posts.find(function (x) { return x.id === postId; });
    if (!p) return;

    let mediaHtml = `<img src="${io.escHtml(p.image)}" alt="${io.escHtml(p.title)}" style="width:100%;max-height:280px;object-fit:cover;border-radius:10px;margin-bottom:12px;" />`;
    if (p.mediaType === 'video') {
      const ytUrl = getYoutubeEmbedUrl(p.videoUrl);
      if (ytUrl) {
        mediaHtml = `<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:10px;margin-bottom:12px;background:#000;"><iframe src="${io.escHtml(ytUrl)}" title="${io.escHtml(p.title)}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen></iframe></div>`;
      } else {
        let vidSrc = p.videoUrl || '';
        if (p.videoFileId) {
          const fObj = await db.getFile(p.videoFileId);
          if (fObj && fObj.dataUrl) vidSrc = fObj.dataUrl;
        }
        if (vidSrc) {
          mediaHtml = `<video controls playsinline style="width:100%;max-height:320px;border-radius:10px;margin-bottom:12px;background:#000;" poster="${io.escHtml(p.image || '')}"><source src="${io.escHtml(vidSrc)}" /></video>`;
        }
      }
    }

    app.openModal(p.title, `
      ${mediaHtml}
      <div class="post-meta mb-2">
        <span class="badge badge-primary">${io.escHtml(p.category)}</span>
        <span>${io.formatDate(p.date)}</span>
        <span>Oleh: ${io.escHtml(p.author || 'Admin')}</span>
      </div>
      <div style="white-space:pre-line;font-size:.94rem;">${io.escHtml(p.content)}</div>
    `);
  }

  function openGalleryModal(galId) {
    const { db, io, app } = getHelpers();
    const g = db.getState().gallery.find(function (x) { return x.id === galId; });
    if (!g) return;
    app.openModal(g.title, `
      <img src="${io.escHtml(g.image)}" alt="${io.escHtml(g.title)}" style="width:100%;border-radius:10px;margin-bottom:12px;" />
      <div class="post-meta mb-2">
        <span class="badge badge-info">${io.escHtml(g.category)}</span>
        <span>${io.formatDate(g.date)}</span>
      </div>
      <p style="margin:0;">${io.escHtml(g.description)}</p>
    `);
  }

  function renderPPDB() {
    const { db, io, app } = getHelpers();
    const state = db.getState();
    const el = document.getElementById('view-ppdb');
    if (!el || !state) return;

    const ppdb = state.ppdbConfig || {};
    const applicants = Array.isArray(state.ppdbApplicants) ? state.ppdbApplicants : [];
    const tracks = Array.isArray(ppdb.tracks) ? ppdb.tracks : [];
    const quota = Math.max(1, Number(ppdb.quota) || 100);
    const total = applicants.length;
    const remaining = Math.max(0, quota - total);
    const pct = Math.min(100, Math.round((total / quota) * 100));
    const user = app.getCurrentUser();
    const isAdmin = Boolean(user && user.role === 'admin');
    if (ppdbActiveTab === 'export' && !isAdmin) {
      ppdbActiveTab = 'form';
    }
    if (!['form', 'info', 'status', 'export'].includes(ppdbActiveTab)) {
      ppdbActiveTab = 'form';
    }

    // Track breakdown
    const trackCounts = tracks.map(function (tr) {
      const cnt = applicants.filter(function (a) { return a && a.track === tr; }).length;
      return { track: tr, count: cnt };
    });

    const ppdbTitle = ppdb.pageTitle || ('PPDB Online ' + ((state.school && state.school.name) || 'MTs Tanwirul Qulub'));

    el.innerHTML = `
      <div class="dash-header">
        <div class="container">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;">
            <div>
              <h1 style="margin:0;font-size:1.55rem;">${io.escHtml(ppdbTitle)}</h1>
              <p style="margin:4px 0 0;opacity:.9;">Tahun Ajaran ${io.escHtml(ppdb.academicYear || '2026/2027')} • ${io.escHtml(ppdb.scheduleText || '')}</p>
            </div>
            <span class="badge ${ppdb.isOpen !== false ? 'badge-success' : 'badge-danger'}" style="font-size:.86rem;padding:6px 14px;">
              ${ppdb.isOpen !== false ? '● Pendaftaran Dibuka' : '● Pendaftaran Ditutup'}
            </span>
          </div>
        </div>
      </div>

      <div class="container">
        ${ppdb.showSummaryOnPublic !== false ? `
          <div class="grid-4 mb-3">
            <div class="card card-compact">
              <div class="text-xs text-muted">Total Pendaftar Saat Ini</div>
              <strong style="font-size:1.5rem;color:var(--primary);">${total} Siswa</strong>
            </div>
            <div class="card card-compact">
              <div class="text-xs text-muted">Kuota Penerimaan</div>
              <strong style="font-size:1.5rem;">${quota} Kursi</strong>
            </div>
            <div class="card card-compact">
              <div class="text-xs text-muted">Sisa Kuota Tersedia</div>
              <strong style="font-size:1.5rem;color:var(--accent);">${remaining} Kursi</strong>
            </div>
            <div class="card card-compact">
              <div class="text-xs text-muted">Keterisian Kuota</div>
              <strong style="font-size:1.5rem;">${pct}%</strong>
              <div class="progress-bar mt-1"><div class="progress-fill" style="width:${pct}%"></div></div>
            </div>
          </div>
        ` : ''}

        <div class="tab-strip">
          <button class="tab-btn ${ppdbActiveTab === 'form' ? 'active' : ''}" data-ppdb-tab="form">📝 Formulir</button>
          <button class="tab-btn ${ppdbActiveTab === 'status' ? 'active' : ''}" data-ppdb-tab="status">🪪 Cetak Kartu</button>
          <button class="tab-btn ${ppdbActiveTab === 'info' ? 'active' : ''}" data-ppdb-tab="info">📋 Syarat, Jalur &amp; Kontak</button>
          ${isAdmin ? `<button class="tab-btn ${ppdbActiveTab === 'export' ? 'active' : ''}" data-ppdb-tab="export">📊 Data &amp; Ekspor Pendaftar</button>` : ''}
        </div>

        <div id="ppdb-tab-content"></div>
      </div>
    `;

    el.querySelectorAll('[data-ppdb-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ppdbActiveTab = btn.getAttribute('data-ppdb-tab');
        renderPPDB();
      });
    });

    const bodyEl = el.querySelector('#ppdb-tab-content');
    if (ppdbActiveTab === 'form') {
      renderPPDBForm(bodyEl, state);
    } else if (ppdbActiveTab === 'info') {
      renderPPDBInfo(bodyEl, state, trackCounts);
    } else if (ppdbActiveTab === 'status') {
      renderPPDBStatus(bodyEl, state);
    } else if (isAdmin) {
      renderPPDBExport(bodyEl, state, true);
    }
  }

  function renderDynamicPpdbField(f, io) {
    const reqAttr = f.required ? 'required' : '';
    const star = f.required ? ' <span style="color:var(--danger);">*</span>' : '';
    const fullCls = (f.type === 'textarea' || f.key === 'address') ? 'full' : '';
    const nameAttr = 'field_' + io.escHtml(f.key);
    let inputHtml = '';
    if (f.type === 'textarea') {
      inputHtml = `<textarea name="${nameAttr}" ${reqAttr} placeholder="${io.escHtml(f.placeholder || '')}"></textarea>`;
    } else if (f.type === 'select') {
      const opts = (f.options || []).map(function (opt) {
        const parts = String(opt).split('|');
        const label = parts[0];
        const val = parts.length > 1 ? parts[1] : parts[0];
        return `<option value="${io.escHtml(val)}">${io.escHtml(label)}</option>`;
      }).join('');
      inputHtml = `<select name="${nameAttr}" ${reqAttr}>${opts}</select>`;
    } else {
      inputHtml = `<input type="${io.escHtml(f.type || 'text')}" name="${nameAttr}" ${reqAttr} placeholder="${io.escHtml(f.placeholder || '')}" />`;
    }
    return `<div class="form-group ${fullCls}"><label>${io.escHtml(f.label)}${star}</label>${inputHtml}</div>`;
  }

  function renderPPDBForm(container, state) {
    const { db, io, app } = getHelpers();
    const ppdb = state.ppdbConfig || {};
    const yearPrefix = String(ppdb.academicYear || '2026/2027').split('/')[0] || '2026';
    const nextReg = 'PPDB-' + yearPrefix + '-' + String(Number(ppdb.nextNumber) || 1).padStart(4, '0');

    if (ppdb.isOpen === false) {
      container.innerHTML = `<div class="alert alert-warning">Pendaftaran PPDB saat ini sedang ditutup oleh Admin Madrasah. Silakan hubungi panitia untuk informasi lebih lanjut.</div>`;
      return;
    }

    const rawFields = Array.isArray(ppdb.formFields) ? ppdb.formFields : db.getDefaultPpdbFormFields();
    const allFields = rawFields.filter(function (f) { return f && f.enabled !== false; });
    const studentFields = allFields.filter(function (f) { return f.section === 'student'; });
    const parentFields = allFields.filter(function (f) { return f.section === 'parents'; });
    const customFields = allFields.filter(function (f) { return f.section !== 'student' && f.section !== 'parents'; });
    const activeDocs = (Array.isArray(ppdb.requiredDocs) ? ppdb.requiredDocs : []).filter(function (d) { return d && d.enabled !== false; });
    const tracks = Array.isArray(ppdb.tracks) && ppdb.tracks.length ? ppdb.tracks : ['Reguler'];
    const contacts = Array.isArray(ppdb.contacts) ? ppdb.contacts : [];
    const requirements = Array.isArray(ppdb.requirements) ? ppdb.requirements : [];

    container.innerHTML = `
      <div class="ppdb-layout">
        <form id="ppdb-register-form" class="card form-stack">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;border-bottom:1px solid var(--border);padding-bottom:10px;">
            <div>
              <h3 style="margin:0;color:var(--primary-dark);">Formulir Pendaftaran Calon Siswa Baru</h3>
              <div class="text-xs text-muted">Perkiraan Nomor Pendaftaran Otomatis: <strong style="color:var(--primary);">${io.escHtml(nextReg)}</strong></div>
            </div>
            <span class="badge badge-accent">TA ${io.escHtml(ppdb.academicYear || '2026/2027')}</span>
          </div>

          <h4 style="margin:4px 0 0;color:var(--primary);">A. Identitas Calon Siswa</h4>
          <div class="form-grid">
            <div class="form-group">
              <label>Jalur Pendaftaran <span style="color:var(--danger);">*</span></label>
              <select name="track" required>
                ${tracks.map(function (t) { return `<option value="${io.escHtml(t)}">${io.escHtml(t)}</option>`; }).join('')}
              </select>
            </div>
            ${studentFields.map(function (f) { return renderDynamicPpdbField(f, io); }).join('')}
          </div>

          ${parentFields.length ? `
            <h4 style="margin:6px 0 0;color:var(--primary);">B. Identitas Orang Tua / Wali</h4>
            <div class="form-grid">
              ${parentFields.map(function (f) { return renderDynamicPpdbField(f, io); }).join('')}
            </div>
          ` : ''}

          ${customFields.length ? `
            <h4 style="margin:6px 0 0;color:var(--primary);">Informasi Tambahan</h4>
            <div class="form-grid">
              ${customFields.map(function (f) { return renderDynamicPpdbField(f, io); }).join('')}
            </div>
          ` : ''}

          ${activeDocs.length ? `
            <h4 style="margin:6px 0 0;color:var(--primary);">C. Unggah Dokumen Persyaratan</h4>
            <p class="text-xs text-muted" style="margin:0;">Unggah foto atau scan berkas (JPG, PNG, atau PDF). Gambar otomatis dikompresi agar cepat di HP Android.</p>
            <div class="form-grid">
              ${activeDocs.map(function (doc) {
                const existing = uploadedDocsDraft[doc.key];
                return `
                  <div class="upload-box">
                    <label style="font-size:.83rem;font-weight:700;display:block;margin-bottom:6px;">
                      ${io.escHtml(doc.label)} ${doc.required ? '<span style="color:var(--danger);">*</span>' : ''}
                    </label>
                    <input type="file" accept="image/*,.pdf" data-ppdb-doc="${io.escHtml(doc.key)}" />
                    <div class="upload-preview" id="prev-doc-${io.escHtml(doc.key)}">
                      ${existing ? `<img src="${io.escHtml(existing.dataUrl)}" alt="preview"/><span>${io.escHtml(existing.name)} ✓</span>` : '<span class="text-muted">Belum ada file dipilih</span>'}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : ''}

          <button type="submit" class="btn btn-primary" style="font-size:1rem;padding:12px;">✅ Kirim Formulir &amp; Dapatkan Nomor Pendaftaran</button>
        </form>

        <div class="form-stack">
          <div class="card">
            <h4 style="margin-top:0;color:var(--primary-dark);">📞 Pusat Informasi Pendaftaran</h4>
            <p class="text-xs text-muted">Jika mengalami kendala saat mengisi formulir atau mengunggah berkas, hubungi panitia PPDB:</p>
            <div class="form-stack">
              ${contacts.map(function (ct) {
                return `
                  <div style="padding:10px;border:1px solid var(--border);border-radius:9px;background:var(--surface-2);">
                    <strong style="font-size:.9rem;">${io.escHtml(ct.name)}</strong>
                    <div class="text-xs text-muted">${io.escHtml(ct.role)}</div>
                    <div class="mt-1 contact-row">
                      <span style="font-weight:700;color:var(--primary);">${io.escHtml(ct.phone)}</span>
                      <a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="${io.toWaLink(ct.phone, 'Assalamu\'alaikum, saya calon pendaftar PPDB MTs Tanwirul Qulub.')}">Chat WA</a>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card">
            <h4 style="margin-top:0;color:var(--primary-dark);">📋 Ringkasan Persyaratan</h4>
            <ul style="padding-left:18px;margin:0;font-size:.84rem;">
              ${requirements.map(function (r) { return `<li style="margin-bottom:5px;">${io.escHtml(r)}</li>`; }).join('')}
            </ul>
          </div>
        </div>
      </div>
    `;

    // Handle file uploads into draft
    container.querySelectorAll('[data-ppdb-doc]').forEach(function (input) {
      input.addEventListener('change', async function () {
        const key = input.getAttribute('data-ppdb-doc');
        const file = input.files && input.files[0];
        if (!file) return;
        const prevEl = container.querySelector('#prev-doc-' + key);
        if (prevEl) prevEl.innerHTML = '<span class="text-muted">Memproses file...</span>';
        try {
          const processed = await io.readAndCompressFile(file, 850, 0.68);
          uploadedDocsDraft[key] = processed;
          if (prevEl) {
            if (processed.dataUrl.startsWith('data:image/')) {
              prevEl.innerHTML = `<img src="${io.escHtml(processed.dataUrl)}" alt="Preview" /><span>${io.escHtml(processed.name)} ✓</span>`;
            } else {
              prevEl.innerHTML = `<span>📄 ${io.escHtml(processed.name)} ✓</span>`;
            }
          }
        } catch (err) {
          app.toast(err.message, 'error');
        }
      });
    });

    // Handle submission
    const form = container.querySelector('#ppdb-register-form');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      const missingDocs = activeDocs.filter(function (d) {
        return d.required && !uploadedDocsDraft[d.key];
      });
      if (missingDocs.length) {
        app.toast('Harap unggah berkas wajib: ' + missingDocs.map(function (d) { return d.label; }).join(', '), 'warning');
        return;
      }

      const fd = new FormData(form);
      const getVal = function (k) { return String(fd.get('field_' + k) || '').trim(); };
      const customAnswers = customFields.map(function (cf) {
        return { key: cf.key, label: cf.label, value: getVal(cf.key) };
      });

      const draftPhoto = uploadedDocsDraft.foto ? uploadedDocsDraft.foto.dataUrl : '';
      const rawApplicant = {
        createdAt: new Date().toISOString(),
        track: fd.get('track'),
        status: 'Menunggu Verifikasi',
        student: {
          fullName: getVal('fullName'),
          nisn: getVal('nisn'),
          nik: getVal('nik'),
          birthPlace: getVal('birthPlace'),
          birthDate: getVal('birthDate'),
          gender: getVal('gender') || 'L',
          childOrder: getVal('childOrder') || '1',
          originSchool: getVal('originSchool'),
          phone: getVal('phone'),
          address: getVal('address')
        },
        parents: {
          fatherName: getVal('fatherName'),
          fatherJob: getVal('fatherJob'),
          fatherPhone: getVal('fatherPhone'),
          motherName: getVal('motherName'),
          motherJob: getVal('motherJob'),
          motherPhone: getVal('motherPhone'),
          income: getVal('income'),
          guardianName: getVal('guardianName') || '-'
        },
        customAnswers: customAnswers
      };

      const applicant = await db.registerPPDBApplicant(rawApplicant, uploadedDocsDraft);
      const st = db.getState();
      uploadedDocsDraft = {};
      app.toast('Pendaftaran berhasil! Nomor Anda: ' + applicant.regNumber, 'success');
      renderPPDB();

      const showPhoto = st.ppdbConfig.showPhotoOnCard !== false;
      app.openModal('Pendaftaran Berhasil! 🎉', `
        <div class="alert alert-success mb-2">
          Selamat, data pendaftaran <strong>${io.escHtml(applicant.student.fullName)}</strong> telah tersimpan di database madrasah.
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:14px;background:var(--primary-soft);border-radius:12px;margin-bottom:14px;">
          <div style="display:flex;align-items:center;gap:10px;">
            <img src="${io.escHtml(st.school.logo)}" alt="Logo" style="width:46px;height:46px;border-radius:8px;" />
            <div>
              <div class="text-xs text-muted">NOMOR PENDAFTARAN OTOMATIS</div>
              <div style="font-size:1.45rem;font-weight:800;color:var(--primary);letter-spacing:1px;">${io.escHtml(applicant.regNumber)}</div>
              <div class="text-xs">Jalur: <strong>${io.escHtml(applicant.track)}</strong> • Status: <strong>${io.escHtml(applicant.status)}</strong></div>
            </div>
          </div>
          ${showPhoto && draftPhoto ? `<img src="${io.escHtml(draftPhoto)}" alt="Foto" style="width:62px;height:78px;object-fit:cover;border-radius:8px;border:2px solid var(--primary);" />` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-primary" id="modal-dl-card-pdf">📄 Cetak / Download Kartu (PDF)</button>
          <button class="btn btn-ghost" onclick="MTsApp.closeModal()">Tutup</button>
        </div>
      `);
      setTimeout(function () {
        const dlBtn = document.getElementById('modal-dl-card-pdf');
        if (dlBtn) {
          dlBtn.addEventListener('click', function () {
            io.exportPPDBCardPDF(applicant, st.school, {
              showPhoto: showPhoto,
              photoDataUrl: draftPhoto
            });
          });
        }
      }, 30);
    });
  }

  function renderPPDBInfo(container, state, trackCounts) {
    const { io } = getHelpers();
    const ppdb = state.ppdbConfig || {};
    const safeCounts = Array.isArray(trackCounts) ? trackCounts : [];
    const reqs = Array.isArray(ppdb.requirements) ? ppdb.requirements : [];
    const cts = Array.isArray(ppdb.contacts) ? ppdb.contacts : [];
    container.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Jadwal &amp; Jalur Penerimaan</h3>
          <div class="alert alert-info mb-2"><strong>Jadwal:</strong> ${io.escHtml(ppdb.scheduleText || '')}</div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Jalur Penerimaan</th><th>Jumlah Pendaftar</th></tr></thead>
              <tbody>
                ${safeCounts.map(function (tc) {
                  return `<tr><td><strong>${io.escHtml(tc.track)}</strong></td><td>${tc.count} Calon Siswa</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
          <h4 class="mt-3 mb-2">Persyaratan Pendaftaran</h4>
          <ol style="padding-left:18px;margin:0;font-size:.9rem;">
            ${reqs.map(function (r) { return `<li style="margin-bottom:6px;">${io.escHtml(r)}</li>`; }).join('')}
          </ol>
        </div>

        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Nomor Telepon Informasi Pendaftaran</h3>
          <p class="text-sm text-muted">Hubungi kontak panitia resmi di bawah ini via Telepon atau WhatsApp:</p>
          <div class="form-stack">
            ${cts.map(function (ct) {
              return `
                <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);display:flex;flex-direction:column;align-items:flex-start;gap:8px;">
                  <div>
                    <strong>${io.escHtml(ct.name)}</strong>
                    <div class="text-xs text-muted">${io.escHtml(ct.role)}</div>
                    <div style="font-weight:700;color:var(--primary);margin-top:2px;">📞 ${io.escHtml(ct.phone)}</div>
                  </div>
                  <div style="display:flex;gap:8px;width:100%;flex-wrap:wrap;">
                    <a class="btn btn-outline btn-sm" href="tel:${io.escHtml(ct.phone)}">Telepon</a>
                    <a class="btn btn-success btn-sm" target="_blank" rel="noopener" href="${io.toWaLink(ct.phone, 'Assalamu\'alaikum, saya ingin bertanya tentang PPDB MTs Tanwirul Qulub.')}">WhatsApp</a>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function renderPPDBStatus(container, state) {
    const { io } = getHelpers();
    container.innerHTML = `
      <div class="card">
        <h3 style="margin-top:0;color:var(--primary-dark);">Cek Status Pendaftaran &amp; Cetak Kartu</h3>
        <p class="text-sm text-muted">Masukkan <strong>Nomor Pendaftaran</strong> (contoh: <code>PPDB-2026-0001</code>) atau <strong>NISN / Nama</strong> calon siswa.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;">
          <input type="text" id="ppdb-check-input" placeholder="Masukkan Nomor Pendaftaran atau NISN..." style="flex:1;min-width:220px;padding:10px 12px;border:1px solid var(--border);border-radius:9px;" />
          <button class="btn btn-primary" id="ppdb-check-btn">Cari Data</button>
        </div>
        <div id="ppdb-check-result"></div>
      </div>
    `;

    const doCheck = function () {
      const q = (container.querySelector('#ppdb-check-input').value || '').trim().toLowerCase();
      const resEl = container.querySelector('#ppdb-check-result');
      if (!q) {
        resEl.innerHTML = '<div class="alert alert-warning">Masukkan nomor pendaftaran atau NISN terlebih dahulu.</div>';
        return;
      }
      const found = state.ppdbApplicants.filter(function (a) {
        return a.regNumber.toLowerCase().includes(q) ||
          (a.student.nisn || '').toLowerCase() === q ||
          a.student.fullName.toLowerCase().includes(q);
      });
      if (!found.length) {
        resEl.innerHTML = '<div class="alert alert-danger">Data pendaftar tidak ditemukan. Periksa kembali nomor pendaftaran atau NISN Anda.</div>';
        return;
      }
      resEl.innerHTML = found.map(function (a) {
        const badgeCls = a.status === 'Diterima' ? 'badge-success' : (a.status === 'Ditolak' ? 'badge-danger' : 'badge-warning');
        return `
          <div class="card card-compact mb-2" style="background:var(--surface-2);box-shadow:none;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
              <div>
                <div class="text-xs text-muted">${io.escHtml(a.regNumber)} • ${io.formatDate(a.createdAt)}</div>
                <strong style="font-size:1.05rem;">${io.escHtml(a.student.fullName)}</strong>
                <div class="text-xs text-muted">Asal Sekolah: ${io.escHtml(a.student.originSchool)} • Jalur: ${io.escHtml(a.track)}</div>
              </div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <span class="badge ${badgeCls}">${io.escHtml(a.status)}</span>
                <button class="btn btn-primary btn-sm" data-print-card="${io.escHtml(a.id)}">📄 Download Kartu PDF</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      resEl.querySelectorAll('[data-print-card]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const item = state.ppdbApplicants.find(function (x) { return x.id === btn.getAttribute('data-print-card'); });
          if (!item) return;
          let photoDataUrl = item.inlinePhoto || '';
          if (!photoDataUrl && item.documents && item.documents.foto && item.documents.foto.fileId) {
            const fObj = await db.getFile(item.documents.foto.fileId);
            if (fObj && fObj.dataUrl) photoDataUrl = fObj.dataUrl;
          }
          await io.exportPPDBCardPDF(item, state.school, {
            showPhoto: state.ppdbConfig.showPhotoOnCard !== false,
            photoDataUrl: photoDataUrl
          });
        });
      });
    };

    container.querySelector('#ppdb-check-btn').addEventListener('click', doCheck);
    container.querySelector('#ppdb-check-input').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') doCheck();
    });
  }

  function renderPPDBExport(container, state, isStaff) {
    const { io, app } = getHelpers();
    const rows = state.ppdbApplicants;

    if (!isStaff) {
      container.innerHTML = `
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Data Pendaftar &amp; Ekspor (Excel / Google Sheets / PDF)</h3>
          <div class="alert alert-info mb-3">
            Saat ini terdapat <strong>${rows.length} calon siswa</strong> yang telah mendaftar pada PPDB TA ${io.escHtml(state.ppdbConfig.academicYear)}.<br>
            Demi menjaga kerahasiaan data pribadi calon siswa (NIK, KK, Alamat, No. HP), daftar lengkap dan tombol ekspor <strong>Excel / Google Sheets / PDF</strong> hanya dibuka setelah login sebagai <strong>Admin / Panitia Guru</strong>.
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-primary" data-open-login="admin">⚙️ Login Admin / Panitia</button>
            <button class="btn btn-outline" data-open-login="teacher">👨‍🏫 Login Guru Panitia</button>
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;color:var(--primary-dark);">Rekap Data Pendaftar PPDB (${rows.length})</h3>
            <div class="text-xs text-muted">Ekspor data lengkap ke Excel, Google Sheets, atau PDF</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-success btn-sm" id="ppdb-exp-excel">📥 Ekspor Excel (.xlsx)</button>
            <button class="btn btn-outline btn-sm" id="ppdb-exp-sheets">📊 Ekspor Google Sheets</button>
            <button class="btn btn-accent btn-sm" id="ppdb-exp-pdf">📄 Ekspor PDF</button>
            <button class="btn btn-primary btn-sm" id="ppdb-exp-zip">🗜️ Ekspor Lengkap (.ZIP)</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>No. Daftar</th>
                <th>Nama Lengkap</th>
                <th>NISN / NIK</th>
                <th>L/P</th>
                <th>Asal Sekolah</th>
                <th>Jalur</th>
                <th>Orang Tua</th>
                <th>No. HP</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(function (a) {
                return `
                  <tr>
                    <td><strong>${io.escHtml(a.regNumber)}</strong></td>
                    <td>${io.escHtml(a.student.fullName)}</td>
                    <td>${io.escHtml(a.student.nisn || '-')} / ${io.escHtml(a.student.nik || '-')}</td>
                    <td>${io.escHtml(a.student.gender)}</td>
                    <td>${io.escHtml(a.student.originSchool)}</td>
                    <td>${io.escHtml(a.track)}</td>
                    <td>${io.escHtml(a.parents.fatherName)} / ${io.escHtml(a.parents.motherName)}</td>
                    <td>${io.escHtml(a.student.phone)}</td>
                    <td><span class="badge badge-primary">${io.escHtml(a.status)}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const headers = ['No Pendaftaran', 'Tanggal Daftar', 'Jalur', 'Status', 'Nama Lengkap', 'NISN', 'NIK', 'Tempat Lahir', 'Tanggal Lahir', 'JK', 'Asal Sekolah', 'No HP Siswa', 'Alamat', 'Nama Ayah', 'Pekerjaan Ayah', 'HP Ayah', 'Nama Ibu', 'Pekerjaan Ibu', 'Penghasilan'];
    const dataRows = rows.map(function (a) {
      return [
        a.regNumber, io.formatDate(a.createdAt), a.track, a.status,
        a.student.fullName, a.student.nisn, a.student.nik, a.student.birthPlace, a.student.birthDate,
        a.student.gender, a.student.originSchool, a.student.phone, a.student.address,
        a.parents.fatherName, a.parents.fatherJob, a.parents.fatherPhone,
        a.parents.motherName, a.parents.motherJob, a.parents.income
      ];
    });

    container.querySelector('#ppdb-exp-excel').addEventListener('click', function () {
      const fmt = io.exportExcel('Pendaftar PPDB', headers, dataRows, 'Data_PPDB_MTs_Tanwirul_Qulub');
      app.toast('Data pendaftar diekspor ke format ' + fmt.toUpperCase(), 'success');
    });

    container.querySelector('#ppdb-exp-sheets').addEventListener('click', async function () {
      const res = await io.exportGoogleSheets(headers, dataRows, 'Data_PPDB_MTs_Tanwirul_Qulub');
      app.toast(res.copied ? 'File CSV diunduh & data disalin ke clipboard — langsung Ctrl+V di Google Sheets!' : 'File CSV siap impor Google Sheets berhasil diunduh.', 'success');
    });

    container.querySelector('#ppdb-exp-pdf').addEventListener('click', async function () {
      const pdfHeaders = ['No. Daftar', 'Nama Lengkap', 'JK', 'Asal Sekolah', 'Jalur', 'Orang Tua', 'No. HP', 'Status'];
      const pdfRows = rows.map(function (a) {
        return [a.regNumber, a.student.fullName, a.student.gender, a.student.originSchool, a.track, a.parents.fatherName, a.student.phone, a.status];
      });
      await io.exportTablePDF('Data Pendaftar PPDB - ' + state.school.name, state.school.address + ' ' + state.school.postalCode, pdfHeaders, pdfRows, 'Rekap_PPDB_MTs_Tanwirul_Qulub', true);
      app.toast('Dokumen PDF pendaftar PPDB diproses.', 'success');
    });

    container.querySelector('#ppdb-exp-zip').addEventListener('click', async function () {
      const btn = container.querySelector('#ppdb-exp-zip');
      const { db } = getHelpers();
      btn.disabled = true;
      btn.textContent = '⏳ Mengemas ZIP...';
      try {
        const res = await io.exportPPDBZipBundle(state, db, function (msg) {
          btn.textContent = '⏳ ' + msg.slice(0, 28);
        });
        app.toast('Ekspor lengkap berhasil! (' + res.totalApplicants + ' pendaftar, ' + res.totalFiles + ' file)', 'success');
      } catch (err) {
        app.toast('Gagal membuat file ZIP: ' + err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = '🗜️ Ekspor Lengkap (.ZIP)';
      }
    });
  }

  global.MTsPublic = {
    renderHome: renderHome,
    renderProfile: renderProfile,
    renderInfo: renderInfo,
    renderGallery: renderGallery,
    renderPPDB: renderPPDB,
    openPostModal: openPostModal
  };
})(window);
