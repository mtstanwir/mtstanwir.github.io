/**
 * MTs Tanwirul Qulub - Admin Dashboard
 */
(function (global) {
  'use strict';

  let activeTab = 'overview';

  function h() {
    return { db: global.MTsDB, io: global.MTsIO, app: global.MTsApp };
  }

  function render() {
    const { db, io, app } = h();
    const user = app.getCurrentUser();
    const el = document.getElementById('view-admin');
    if (!el) return;
    if (!user || user.role !== 'admin') {
      el.innerHTML = `<div class="container section"><div class="alert alert-danger">Akses ditolak. Silakan login sebagai Admin Madrasah.</div></div>`;
      return;
    }

    const state = db.getState();
    const unreadCnt = typeof app.getUnreadPpdbCount === 'function' ? app.getUnreadPpdbCount() : 0;
    const tabs = [
      { id: 'overview', label: '📊 Ringkasan' },
      { id: 'school', label: '🏫 Profil, Logo & Warna' },
      { id: 'ppdb', label: '📝 PPDB & Pendaftar' + (unreadCnt ? ' (' + unreadCnt + ' Baru)' : '') },
      { id: 'posts', label: '📰 Postingan' },
      { id: 'gallery', label: '📸 Dokumentasi' },
      { id: 'teachers', label: '👨‍🏫 Guru & Wali Kelas' },
      { id: 'students', label: '🎓 Siswa, Kelas, Mapel & Ekskul' },
      { id: 'accounts', label: '🔑 Akun & Import Excel/Sheets' },
      { id: 'fees', label: '💰 Informasi Biaya' },
      { id: 'attendance', label: '📋 Edit Absensi' },
      { id: 'database', label: '🗄️ Agenda & Database' }
    ];

    el.innerHTML = `
      <div class="dash-header">
        <div class="container dash-header-inner">
          <div class="dash-user">
            <img class="dash-avatar" src="${io.escHtml(state.school.logo)}" alt="Admin" />
            <div>
              <h2 style="margin:0;font-size:1.18rem;">Panel Admin — ${io.escHtml(state.school.name)}</h2>
              <div class="text-xs" style="opacity:.9;">${io.escHtml(user.name)} • Kontrol Website &amp; Database</div>
            </div>
          </div>
        </div>
      </div>

      <div class="container">
        <div class="tab-strip">
          ${tabs.map(function (t) {
            return `<button class="tab-btn ${activeTab === t.id ? 'active' : ''}" data-adm-tab="${t.id}">${t.label}</button>`;
          }).join('')}
        </div>
        <div id="admin-tab-body"></div>
      </div>
    `;

    el.querySelectorAll('[data-adm-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-adm-tab');
        if (activeTab === 'ppdb' && typeof app.markAllPpdbSeen === 'function') {
          app.markAllPpdbSeen();
        }
        render();
      });
    });

    const body = el.querySelector('#admin-tab-body');
    switch (activeTab) {
      case 'overview': renderOverview(body, state); break;
      case 'school': renderSchoolSettings(body, state); break;
      case 'ppdb': renderPPDBAdmin(body, state); break;
      case 'posts': renderPostsAdmin(body, state); break;
      case 'gallery': renderGalleryAdmin(body, state); break;
      case 'teachers': renderTeachersAdmin(body, state); break;
      case 'students': renderStudentsMasterAdmin(body, state); break;
      case 'accounts': renderAccountsAdmin(body, state); break;
      case 'fees': renderFeesAdmin(body, state); break;
      case 'attendance': renderAttendanceAdmin(body, state); break;
      case 'database': renderDatabaseAdmin(body, state); break;
    }
  }

  function renderOverview(body, state) {
    const { io } = h();
    const totalFeeAmount = state.fees.reduce(function (s, f) { return s + (Number(f.amount) || 0); }, 0);
    const totalPaid = state.fees.reduce(function (s, f) { return s + (Number(f.paidAmount) || 0); }, 0);
    const waliCount = state.teachers.filter(function (t) { return t.isWaliKelas; }).length;

    body.innerHTML = `
      <div class="grid-4 mb-3">
        <div class="card card-compact"><div class="text-xs text-muted">Total Siswa</div><strong style="font-size:1.5rem;color:var(--primary);">${state.students.length}</strong></div>
        <div class="card card-compact"><div class="text-xs text-muted">Guru (${waliCount} Wali Kelas)</div><strong style="font-size:1.5rem;">${state.teachers.length}</strong></div>
        <div class="card card-compact"><div class="text-xs text-muted">Pendaftar PPDB</div><strong style="font-size:1.5rem;color:var(--accent);">${state.ppdbApplicants.length} / ${state.ppdbConfig.quota}</strong></div>
        <div class="card card-compact"><div class="text-xs text-muted">Akun Login Aktif</div><strong style="font-size:1.5rem;">${state.users.filter(function (u) { return u.active !== false; }).length}</strong></div>
      </div>
      <div class="grid-2">
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Ringkasan Keuangan Siswa</h3>
          <div class="table-wrap">
            <table>
              <tbody>
                <tr><th>Total Tagihan Terdaftar</th><td><strong>${io.formatCurrency(totalFeeAmount)}</strong></td></tr>
                <tr><th>Total Terbayar</th><td style="color:var(--success);"><strong>${io.formatCurrency(totalPaid)}</strong></td></tr>
                <tr><th>Sisa Belum Terbayar</th><td style="color:var(--danger);"><strong>${io.formatCurrency(Math.max(0, totalFeeAmount - totalPaid))}</strong></td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Aksi Cepat Admin</h3>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            <button class="btn btn-primary btn-sm" data-jump="ppdb">Kelola Pendaftar PPDB</button>
            <button class="btn btn-outline btn-sm" data-jump="accounts">Import Akun Excel / Sheets</button>
            <button class="btn btn-outline btn-sm" data-jump="fees">Upload Template Biaya</button>
            <button class="btn btn-outline btn-sm" data-jump="attendance">Edit Absensi Wali Kelas</button>
            <button class="btn btn-ghost btn-sm" data-jump="database">Backup Database (.JSON)</button>
          </div>
        </div>
      </div>
    `;
    body.querySelectorAll('[data-jump]').forEach(function (b) {
      b.addEventListener('click', function () {
        activeTab = b.getAttribute('data-jump');
        render();
      });
    });
  }

  function renderSchoolSettings(body, state) {
    const { db, io, app } = h();
    const sc = state.school;
    const th = Object.assign({}, db.DEFAULT_THEME, state.theme || {});
    const vis = state.visibility || db.DEFAULT_VISIBILITY;
    const visStu = Object.assign({}, db.DEFAULT_VISIBILITY.student, vis.student || {});
    const visTch = Object.assign({}, db.DEFAULT_VISIBILITY.teacher, vis.teacher || {});
    let draftLogo = sc.logo;
    let draftHeroBg = sc.heroBg != null ? sc.heroBg : 'assets/images/hero-bg.jpg';
    let draftBgMode = sc.heroBgDisplayMode || (sc.heroBg === '' ? 'color' : 'single');
    let draftBgSlides = Array.isArray(sc.heroBgSlides) ? sc.heroBgSlides.slice() : [];

    body.innerHTML = `
      <div class="form-stack">
        <form id="adm-school-form" class="card form-stack">
          <h3 style="margin:0;color:var(--primary-dark);">Pengaturan Identitas, Logo &amp; Background Madrasah</h3>
          <div class="grid-2">
            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:12px;background:var(--surface-2);border-radius:10px;border:1px solid var(--border);">
              <img id="adm-logo-prev" src="${io.escHtml(sc.logo)}" alt="Logo" style="width:68px;height:68px;border-radius:12px;object-fit:cover;border:1px solid var(--border);" />
              <div style="flex:1;min-width:150px;">
                <label style="font-weight:700;font-size:.86rem;display:block;margin-bottom:5px;">Upload / Ganti Logo Sekolah (Sekaligus Favicon Tab)</label>
                <input type="file" id="adm-logo-file" accept="image/*" />
              </div>
            </div>

            <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:12px;background:var(--surface-2);border-radius:10px;border:1px solid var(--border);">
              <img id="adm-bg-prev" src="${io.escHtml(draftHeroBg || sc.logo)}" alt="Background" style="width:104px;height:68px;border-radius:10px;object-fit:cover;border:1px solid var(--border);background:#0f5132;" />
              <div style="flex:1;min-width:150px;">
                <label style="font-weight:700;font-size:.86rem;display:block;margin-bottom:5px;">Gambar Utama Background Beranda (Hero)</label>
                <input type="file" id="adm-bg-file" accept="image/*" />
                <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-ghost btn-sm" id="adm-bg-reset">Reset Default</button>
                  <button type="button" class="btn btn-danger btn-sm" id="adm-bg-clear">Tanpa Foto</button>
                </div>
              </div>
            </div>
          </div>
          <div class="form-grid" style="padding:12px;background:var(--surface-2);border-radius:10px;border:1px solid var(--border);">
            <div class="form-group"><label>Tampilkan Slideshow Kegiatan (Mode Desktop)?</label>
              <select name="showHeroSlideshow">
                <option value="1" ${sc.showHeroSlideshow !== false ? 'selected' : ''}>Ya, Tampilkan di Desktop</option>
                <option value="0" ${sc.showHeroSlideshow === false ? 'selected' : ''}>Tidak, Sembunyikan</option>
              </select>
            </div>
            <div class="form-group"><label>Tampilkan Slideshow Kegiatan (Mode HP / Mobile)?</label>
              <select name="showHeroSlideshowMobile">
                <option value="1" ${sc.showHeroSlideshowMobile !== false ? 'selected' : ''}>Ya, Tampilkan di Bawah Hero HP</option>
                <option value="0" ${sc.showHeroSlideshowMobile === false ? 'selected' : ''}>Tidak, Sembunyikan di HP</option>
              </select>
            </div>
            <div class="form-group full"><label>Mode Background Beranda (Hero)</label>
              <select name="heroBgDisplayMode" id="adm-bg-display-mode">
                <option value="single" ${draftBgMode === 'single' ? 'selected' : ''}>1 Gambar Statis (Foto Sekolah)</option>
                <option value="slideshow" ${draftBgMode === 'slideshow' ? 'selected' : ''}>Slideshow (Gambar Background Berubah-ubah)</option>
                <option value="color" ${draftBgMode === 'color' ? 'selected' : ''}>Hanya Warna / Gradasi Saja (Tanpa Gambar)</option>
              </select>
            </div>
            <div id="adm-bg-slides-box" class="form-group full ${draftBgMode === 'slideshow' ? '' : 'hidden'}">
              <label>Daftar Gambar Background Slideshow (Berubah Otomatis Tiap 5 Detik)</label>
              <input type="file" id="adm-bg-slides-add" accept="image/*" multiple />
              <div id="adm-bg-slides-list" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;"></div>
            </div>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>Nama Sekolah</label><input name="name" value="${io.escHtml(sc.name)}" required /></div>
            <div class="form-group"><label>Tagline / Slogan (kosongkan jika tanpa tagline)</label><input name="tagline" value="${io.escHtml(sc.tagline)}" placeholder="Kosongkan agar alamat langsung di bawah nama sekolah" /></div>
            <div class="form-group"><label>Ukuran Nama Sekolah (px)</label><input type="number" name="nameSize" min="20" max="64" value="${Number(sc.nameSize) || 38}" /></div>
            <div class="form-group"><label>Ukuran Tagline (px)</label><input type="number" name="taglineSize" min="12" max="28" value="${Number(sc.taglineSize) || 16}" /></div>
            <div class="form-group"><label>Ukuran Alamat (px)</label><input type="number" name="addressSize" min="11" max="24" value="${Number(sc.addressSize) || 14}" /></div>
            <div class="form-group"><label>Tampilkan Alamat di Halaman Utama?</label>
              <select name="showAddressOnHome">
                <option value="1" ${sc.showAddressOnHome !== false ? 'selected' : ''}>Ya, Tampilkan di Beranda</option>
                <option value="0" ${sc.showAddressOnHome === false ? 'selected' : ''}>Sembunyikan di Beranda</option>
              </select>
            </div>
            <div class="form-group"><label>NPSN</label><input name="npsn" value="${io.escHtml(sc.npsn)}" /></div>
            <div class="form-group"><label>Akreditasi</label><input name="accreditation" value="${io.escHtml(sc.accreditation)}" /></div>
            <div class="form-group"><label>Kepala Madrasah</label><input name="headmaster" value="${io.escHtml(sc.headmaster)}" /></div>
            <div class="form-group"><label>Kode Pos</label><input name="postalCode" value="${io.escHtml(sc.postalCode)}" /></div>
            <div class="form-group full"><label>Alamat Lengkap</label><input name="address" value="${io.escHtml(sc.address)}" required /></div>
            <div class="form-group"><label>Telepon</label><input name="phone" value="${io.escHtml(sc.phone)}" /></div>
            <div class="form-group"><label>Email</label><input name="email" value="${io.escHtml(sc.email)}" /></div>
            <div class="form-group full"><label>Visi Madrasah</label><textarea name="vision">${io.escHtml(sc.vision)}</textarea></div>
            <div class="form-group full"><label>Misi Madrasah (1 baris per poin)</label><textarea name="missions">${io.escHtml((sc.missions || []).join('\n'))}</textarea></div>
            <div class="form-group full"><label>Sejarah Singkat</label><textarea name="history">${io.escHtml(sc.history)}</textarea></div>
            <div class="form-group full"><label>Fasilitas (pisahkan dengan koma)</label><input name="facilities" value="${io.escHtml((sc.facilities || []).join(', '))}" /></div>
          </div>
          <button type="submit" class="btn btn-primary">💾 Simpan Profil, Logo &amp; Background</button>
        </form>

        <form id="adm-theme-form" class="card form-stack">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <h3 style="margin:0;color:var(--primary-dark);">🎨 Pengaturan Warna Website</h3>
              <div class="text-xs text-muted">Atur warna header, tombol, aksen, latar, kartu, teks, dan footer sesuai selera madrasah.</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn-chip" data-theme-preset="emerald">Hijau Madrasah</button>
              <button type="button" class="btn-chip" data-theme-preset="navy">Biru Modern</button>
              <button type="button" class="btn-chip" data-theme-preset="maroon">Marun Elegan</button>
              <button type="button" class="btn-chip" data-theme-preset="teal">Toska Segar</button>
            </div>
          </div>
          <div class="grid-4">
            <div class="form-group"><label>Warna Utama (Tombol &amp; Tema)</label><input type="color" name="primary" value="${io.escHtml(th.primary)}" style="height:42px;padding:3px;" /></div>
            <div class="form-group"><label>Warna Gelap (Judul &amp; Banner)</label><input type="color" name="primaryDark" value="${io.escHtml(th.primaryDark)}" style="height:42px;padding:3px;" /></div>
            <div class="form-group"><label>Warna Aksen (Tombol Daftar)</label><input type="color" name="accent" value="${io.escHtml(th.accent)}" style="height:42px;padding:3px;" /></div>
            <div class="form-group"><label>Warna Kartu / Konten</label><input type="color" name="surface" value="${io.escHtml(th.surface)}" style="height:42px;padding:3px;" /></div>
            <div class="form-group"><label>Warna Teks Utama</label><input type="color" name="text" value="${io.escHtml(th.text)}" style="height:42px;padding:3px;" /></div>
            <div class="form-group"><label>Warna Header Atas</label><input type="color" name="headerBg" value="${io.escHtml(th.headerBg)}" style="height:42px;padding:3px;" /></div>
            <div class="form-group"><label>Warna Footer Bawah</label><input type="color" name="footerBg" value="${io.escHtml(th.footerBg)}" style="height:42px;padding:3px;" /></div>
          </div>

          <div class="grid-2" style="margin-top:4px;">
            <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
              <strong class="text-sm" style="color:var(--primary-dark);">🌈 Warna, Gradasi &amp; Transparansi Background Hero</strong>
              <div class="form-grid mt-2">
                <div class="form-group"><label>Mode Background Hero</label>
                  <select name="heroBgMode">
                    <option value="gradient" ${th.heroBgMode !== 'solid' ? 'selected' : ''}>Mode Gradasi (2 Warna)</option>
                    <option value="solid" ${th.heroBgMode === 'solid' ? 'selected' : ''}>Mode Warna Tunggal</option>
                  </select>
                </div>
                <div class="form-group"><label>Arah Gradasi</label>
                  <select name="heroBgAngle">
                    <option value="115" ${Number(th.heroBgAngle) === 115 ? 'selected' : ''}>Diagonal (115°)</option>
                    <option value="90" ${Number(th.heroBgAngle) === 90 ? 'selected' : ''}>Kiri ke Kanan (90°)</option>
                    <option value="180" ${Number(th.heroBgAngle) === 180 ? 'selected' : ''}>Atas ke Bawah (180°)</option>
                    <option value="45" ${Number(th.heroBgAngle) === 45 ? 'selected' : ''}>Miring (45°)</option>
                  </select>
                </div>
                <div class="form-group"><label>Warna Lapisan 1</label><input type="color" name="heroBgColor1" value="${io.escHtml(th.heroBgColor1 || '#0a3622')}" style="height:40px;padding:3px;" /></div>
                <div class="form-group"><label>Warna Lapisan 2 (Gradasi)</label><input type="color" name="heroBgColor2" value="${io.escHtml(th.heroBgColor2 || '#166534')}" style="height:40px;padding:3px;" /></div>
                <div class="form-group full">
                  <label>Tingkat Transparansi / Kepekatan Lapisan: <strong id="adm-hero-alpha-val">${Number(th.heroBgOpacity == null ? 78 : th.heroBgOpacity)}%</strong></label>
                  <input type="range" name="heroBgOpacity" id="adm-hero-alpha" min="0" max="100" value="${Number(th.heroBgOpacity == null ? 78 : th.heroBgOpacity)}" style="min-height:auto;padding:0;" />
                </div>
                <div class="form-group"><label>Efek Gambar Background</label>
                  <select name="heroBgBlurMode" id="adm-hero-blur-mode">
                    <option value="clear" ${th.heroBgBlurMode !== 'blur' ? 'selected' : ''}>Mode Jelas / Tajam (Tanpa Blur)</option>
                    <option value="blur" ${th.heroBgBlurMode === 'blur' ? 'selected' : ''}>Mode Blur</option>
                  </select>
                </div>
                <div class="form-group ${th.heroBgBlurMode === 'blur' ? '' : 'hidden'}" id="adm-hero-blur-wrap">
                  <label>Tingkat Blur: <strong id="adm-hero-blur-val">${Number(th.heroBgBlur || 4)}px</strong></label>
                  <input type="range" name="heroBgBlur" id="adm-hero-blur" min="1" max="20" value="${Math.max(1, Number(th.heroBgBlur || 4))}" style="min-height:auto;padding:0;" />
                </div>
              </div>
            </div>

            <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
              <strong class="text-sm" style="color:var(--primary-dark);">🖼️ Warna &amp; Mode Gradasi Latar Halaman</strong>
              <div class="form-grid mt-2">
                <div class="form-group"><label>Mode Latar Halaman</label>
                  <select name="bgMode">
                    <option value="solid" ${th.bgMode !== 'gradient' ? 'selected' : ''}>Warna Solid</option>
                    <option value="gradient" ${th.bgMode === 'gradient' ? 'selected' : ''}>Mode Gradasi (2 Warna)</option>
                  </select>
                </div>
                <div class="form-group"><label>Transparansi Latar: <strong id="adm-bg-alpha-val">${Number(th.bgOpacity == null ? 100 : th.bgOpacity)}%</strong></label>
                  <input type="range" name="bgOpacity" id="adm-bg-alpha" min="10" max="100" value="${Number(th.bgOpacity == null ? 100 : th.bgOpacity)}" style="min-height:auto;padding:0;" />
                </div>
                <div class="form-group"><label>Warna Latar 1</label><input type="color" name="bg" value="${io.escHtml(th.bg)}" style="height:40px;padding:3px;" /></div>
                <div class="form-group"><label>Warna Latar 2 (Gradasi)</label><input type="color" name="bgColor2" value="${io.escHtml(th.bgColor2 || '#dfece4')}" style="height:40px;padding:3px;" /></div>
              </div>
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary btn-sm">🎨 Terapkan Warna Website</button>
            <button type="button" class="btn btn-ghost btn-sm" id="adm-theme-reset">Reset Warna Bawaan</button>
          </div>
        </form>

        <form id="adm-vis-form" class="card form-stack">
          <h3 style="margin:0;color:var(--primary-dark);">👁️ Kontrol Informasi yang Ditampilkan di Akun Siswa &amp; Guru</h3>
          <p class="text-xs text-muted" style="margin:0;">Admin dapat menyembunyikan atau menampilkan menu tertentu (misalnya menyembunyikan Biaya atau Absensi) serta mengatur izin ubah foto profil.</p>
          <div class="grid-2">
            <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
              <strong class="text-sm" style="color:var(--primary-dark);">Menu Akun Siswa</strong>
              <div class="form-stack mt-2">
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="stu_fees" ${visStu.fees ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Informasi Biaya</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="stu_attendance" ${visStu.attendance ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Absensi Saya</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="stu_grades" ${visStu.grades ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Nilai &amp; Ekskul</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="stu_tasks" ${visStu.tasks ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Tugas Kelas</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="stu_card" ${visStu.card ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Kartu Pelajar / Profil</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="stu_allowProfileEdit" ${visStu.allowProfileEdit ? 'checked' : ''} style="width:auto;min-height:auto;" /> <strong>Izinkan Siswa Ubah Foto Profil Sendiri</strong></label>
              </div>
            </div>
            <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
              <strong class="text-sm" style="color:var(--primary-dark);">Menu Akun Guru</strong>
              <div class="form-stack mt-2">
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="tch_grades" ${visTch.grades ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Menu Nilai Siswa</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="tch_ekskul" ${visTch.ekskul ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Menu Nilai Ekstrakurikuler</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="tch_tasks" ${visTch.tasks ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Menu Tugas Siswa</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="tch_attendance" ${visTch.attendance ? 'checked' : ''} style="width:auto;min-height:auto;" /> Tampilkan Menu Absensi Wali Kelas</label>
                <label style="display:flex;align-items:center;gap:8px;font-size:.86rem;"><input type="checkbox" name="tch_allowProfileEdit" ${visTch.allowProfileEdit ? 'checked' : ''} style="width:auto;min-height:auto;" /> <strong>Izinkan Guru Edit Profil &amp; Foto Pribadi</strong></label>
              </div>
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-start;">💾 Simpan Pengaturan Tampilan Akun</button>
        </form>
      </div>
    `;

    function renderBgSlidesList() {
      const box = body.querySelector('#adm-bg-slides-list');
      if (!box) return;
      if (!draftBgSlides.length) {
        box.innerHTML = '<span class="text-xs text-muted">Belum ada foto tambahan. Upload beberapa gambar di atas agar background berubah-ubah otomatis (atau akan memakai gambar utama).</span>';
        return;
      }
      box.innerHTML = draftBgSlides.map(function (s, idx) {
        const src = typeof s === 'string' ? s : (s && s.image);
        return `
          <div style="position:relative;width:96px;height:60px;border-radius:8px;overflow:hidden;border:1px solid var(--border);">
            <img src="${io.escHtml(src)}" alt="Slide BG ${idx + 1}" style="width:100%;height:100%;object-fit:cover;" />
            <button type="button" data-del-bg-slide="${idx}" style="position:absolute;top:2px;right:2px;background:rgba(180,30,30,0.9);color:#fff;border:none;border-radius:999px;width:20px;height:20px;font-size:12px;cursor:pointer;line-height:1;">&times;</button>
          </div>
        `;
      }).join('');
      box.querySelectorAll('[data-del-bg-slide]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const i = Number(btn.getAttribute('data-del-bg-slide'));
          draftBgSlides.splice(i, 1);
          renderBgSlidesList();
        });
      });
    }
    renderBgSlidesList();

    const bgModeSel = body.querySelector('#adm-bg-display-mode');
    const bgSlidesBox = body.querySelector('#adm-bg-slides-box');
    if (bgModeSel && bgSlidesBox) {
      bgModeSel.addEventListener('change', function () {
        draftBgMode = bgModeSel.value;
        bgSlidesBox.classList.toggle('hidden', draftBgMode !== 'slideshow');
      });
    }

    body.querySelector('#adm-bg-slides-add').addEventListener('change', async function (e) {
      const files = Array.from(e.target.files || []);
      for (let i = 0; i < files.length; i++) {
        const res = await io.readAndCompressFile(files[i], 1920, 0.86);
        draftBgSlides.push({ id: db.uid('BG'), image: res.dataUrl });
      }
      renderBgSlidesList();
      if (files.length) app.toast(files.length + ' foto background ditambahkan. Klik Simpan untuk menerapkan.', 'info');
    });

    body.querySelector('#adm-logo-file').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const res = await io.readAndCompressFile(f, 260, 0.85);
      draftLogo = res.dataUrl;
      body.querySelector('#adm-logo-prev').src = draftLogo;
    });

    body.querySelector('#adm-bg-file').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const res = await io.readAndCompressFile(f, 1920, 0.86);
      draftHeroBg = res.dataUrl;
      body.querySelector('#adm-bg-prev').src = draftHeroBg;
      if (bgModeSel && bgModeSel.value === 'color') {
        bgModeSel.value = 'single';
        draftBgMode = 'single';
      }
      app.toast('Pratinjau background diperbarui. Klik "Simpan Profil, Logo & Background" untuk menerapkan.', 'info');
    });

    body.querySelector('#adm-bg-reset').addEventListener('click', function () {
      draftHeroBg = 'assets/images/hero-bg.jpg';
      body.querySelector('#adm-bg-prev').src = draftHeroBg;
      if (bgModeSel) { bgModeSel.value = 'single'; draftBgMode = 'single'; bgSlidesBox.classList.add('hidden'); }
      app.toast('Background dikembalikan ke gambar bawaan. Klik Simpan untuk menerapkan.', 'info');
    });

    body.querySelector('#adm-bg-clear').addEventListener('click', function () {
      draftHeroBg = '';
      body.querySelector('#adm-bg-prev').src = sc.logo;
      if (bgModeSel) { bgModeSel.value = 'color'; draftBgMode = 'color'; bgSlidesBox.classList.add('hidden'); }
      app.toast('Mode warna/gradasi saja dipilih. Klik Simpan untuk menerapkan.', 'info');
    });

    body.querySelector('#adm-school-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      st.school.logo = draftLogo;
      st.school.heroBg = draftHeroBg;
      st.school.showHeroSlideshow = fd.get('showHeroSlideshow') !== '0';
      st.school.showHeroSlideshowMobile = fd.get('showHeroSlideshowMobile') !== '0';
      st.school.heroBgDisplayMode = fd.get('heroBgDisplayMode') || draftBgMode || 'single';
      st.school.heroBgSlides = draftBgSlides;
      st.school.name = String(fd.get('name') || '').trim();
      st.school.tagline = String(fd.get('tagline') || '').trim();
      st.school.nameSize = Math.max(20, Math.min(64, Number(fd.get('nameSize')) || 38));
      st.school.taglineSize = Math.max(12, Math.min(28, Number(fd.get('taglineSize')) || 16));
      st.school.addressSize = Math.max(11, Math.min(24, Number(fd.get('addressSize')) || 14));
      st.school.showAddressOnHome = fd.get('showAddressOnHome') !== '0';
      st.school.npsn = String(fd.get('npsn') || '').trim();
      st.school.accreditation = String(fd.get('accreditation') || '').trim();
      st.school.headmaster = String(fd.get('headmaster') || '').trim();
      st.school.postalCode = String(fd.get('postalCode') || '').trim();
      st.school.address = String(fd.get('address') || '').trim();
      st.school.phone = String(fd.get('phone') || '').trim();
      st.school.email = String(fd.get('email') || '').trim();
      st.school.vision = String(fd.get('vision') || '').trim();
      st.school.missions = String(fd.get('missions') || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      st.school.history = String(fd.get('history') || '').trim();
      st.school.facilities = String(fd.get('facilities') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      await db.saveState(st, { immediateCloud: true });
      app.syncChrome();
      app.toast('Identitas, logo & background madrasah berhasil diperbarui!', 'success');
      render();
    });

    const themePresets = {
      emerald: { primary: '#0f5132', primaryDark: '#0a3622', accent: '#d97706', bg: '#f3f7f4', bgColor2: '#dfece4', surface: '#ffffff', text: '#16241d', headerBg: '#ffffff', footerBg: '#0d2b1d', heroBgColor1: '#0a3622', heroBgColor2: '#166534' },
      navy: { primary: '#1d4ed8', primaryDark: '#1e3a8a', accent: '#f59e0b', bg: '#f1f5f9', bgColor2: '#dbeafe', surface: '#ffffff', text: '#0f172a', headerBg: '#ffffff', footerBg: '#0f172a', heroBgColor1: '#1e3a8a', heroBgColor2: '#1d4ed8' },
      maroon: { primary: '#881337', primaryDark: '#4c0519', accent: '#d97706', bg: '#fdf2f4', bgColor2: '#fce7f3', surface: '#ffffff', text: '#2a1218', headerBg: '#ffffff', footerBg: '#4c0519', heroBgColor1: '#4c0519', heroBgColor2: '#9f1239' },
      teal: { primary: '#0f766e', primaryDark: '#134e4a', accent: '#ea580c', bg: '#f0fdfa', bgColor2: '#ccfbf1', surface: '#ffffff', text: '#132a28', headerBg: '#ffffff', footerBg: '#134e4a', heroBgColor1: '#134e4a', heroBgColor2: '#0f766e' }
    };
    const themeForm = body.querySelector('#adm-theme-form');
    const heroAlphaSlider = body.querySelector('#adm-hero-alpha');
    const heroAlphaVal = body.querySelector('#adm-hero-alpha-val');
    if (heroAlphaSlider && heroAlphaVal) {
      heroAlphaSlider.addEventListener('input', function () { heroAlphaVal.textContent = heroAlphaSlider.value + '%'; });
    }
    const heroBlurModeSel = body.querySelector('#adm-hero-blur-mode');
    const heroBlurWrap = body.querySelector('#adm-hero-blur-wrap');
    const heroBlurSlider = body.querySelector('#adm-hero-blur');
    const heroBlurVal = body.querySelector('#adm-hero-blur-val');
    if (heroBlurModeSel && heroBlurWrap) {
      heroBlurModeSel.addEventListener('change', function () {
        heroBlurWrap.classList.toggle('hidden', heroBlurModeSel.value !== 'blur');
      });
    }
    if (heroBlurSlider && heroBlurVal) {
      heroBlurSlider.addEventListener('input', function () { heroBlurVal.textContent = heroBlurSlider.value + 'px'; });
    }
    const bgAlphaSlider = body.querySelector('#adm-bg-alpha');
    const bgAlphaVal = body.querySelector('#adm-bg-alpha-val');
    if (bgAlphaSlider && bgAlphaVal) {
      bgAlphaSlider.addEventListener('input', function () { bgAlphaVal.textContent = bgAlphaSlider.value + '%'; });
    }
    body.querySelectorAll('[data-theme-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const p = themePresets[btn.getAttribute('data-theme-preset')];
        if (!p) return;
        Object.keys(p).forEach(function (k) {
          if (themeForm.elements[k]) themeForm.elements[k].value = p[k];
        });
      });
    });
    body.querySelector('#adm-theme-reset').addEventListener('click', async function () {
      const st = db.getState();
      st.theme = Object.assign({}, db.DEFAULT_THEME);
      await db.saveState(st, { immediateCloud: true });
      app.syncChrome();
      app.toast('Warna website dikembalikan ke tema awal.', 'success');
      render();
    });
    themeForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(themeForm);
      const st = db.getState();
      st.theme = {
        primary: fd.get('primary'),
        primaryDark: fd.get('primaryDark'),
        accent: fd.get('accent'),
        bg: fd.get('bg'),
        bgMode: fd.get('bgMode') || 'solid',
        bgColor2: fd.get('bgColor2') || '#dfece4',
        bgOpacity: Number(fd.get('bgOpacity') == null ? 100 : fd.get('bgOpacity')),
        surface: fd.get('surface'),
        text: fd.get('text'),
        headerBg: fd.get('headerBg'),
        footerBg: fd.get('footerBg'),
        heroBgMode: fd.get('heroBgMode') || 'gradient',
        heroBgColor1: fd.get('heroBgColor1') || '#0a3622',
        heroBgColor2: fd.get('heroBgColor2') || '#166534',
        heroBgAngle: Number(fd.get('heroBgAngle') || 115),
        heroBgOpacity: Number(fd.get('heroBgOpacity') == null ? 78 : fd.get('heroBgOpacity')),
        heroBgBlurMode: fd.get('heroBgBlurMode') || 'clear',
        heroBgBlur: fd.get('heroBgBlurMode') === 'blur' ? Math.max(1, Number(fd.get('heroBgBlur') || 4)) : 0
      };
      await db.saveState(st, { immediateCloud: true });
      app.syncChrome();
      app.toast('Warna & gradasi website berhasil diperbarui!', 'success');
      render();
    });

    body.querySelector('#adm-vis-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      st.visibility = {
        student: {
          fees: fd.get('stu_fees') === 'on',
          attendance: fd.get('stu_attendance') === 'on',
          grades: fd.get('stu_grades') === 'on',
          tasks: fd.get('stu_tasks') === 'on',
          card: fd.get('stu_card') === 'on',
          allowProfileEdit: fd.get('stu_allowProfileEdit') === 'on'
        },
        teacher: {
          grades: fd.get('tch_grades') === 'on',
          ekskul: fd.get('tch_ekskul') === 'on',
          tasks: fd.get('tch_tasks') === 'on',
          attendance: fd.get('tch_attendance') === 'on',
          allowProfileEdit: fd.get('tch_allowProfileEdit') === 'on'
        }
      };
      await db.saveState(st, { immediateCloud: true });
      app.toast('Pengaturan tampilan menu akun Guru & Siswa disimpan!', 'success');
      render();
    });
  }

  function renderPPDBAdmin(body, state) {
    const { db, io, app } = h();
    const ppdb = state.ppdbConfig;
    const formFields = ppdb.formFields || db.getDefaultPpdbFormFields();
    const reqDocs = ppdb.requiredDocs || [];

    body.innerHTML = `
      <div class="form-stack">
        <form id="adm-ppdb-cfg" class="card form-stack">
          <h3 style="margin:0;color:var(--primary-dark);">Pengaturan Judul, Jadwal, Kuota, Jalur, Kartu &amp; Panitia PPDB</h3>
          <div class="form-grid">
            <div class="form-group full"><label>Judul Halaman PPDB Online</label><input name="pageTitle" value="${io.escHtml(ppdb.pageTitle || ('PPDB Online ' + state.school.name))}" placeholder="Contoh: PPDB Online MTs Tanwirul Qulub" /></div>
            <div class="form-group"><label>Tahun Ajaran</label><input name="academicYear" value="${io.escHtml(ppdb.academicYear)}" /></div>
            <div class="form-group"><label>Status Pendaftaran</label>
              <select name="isOpen">
                <option value="1" ${ppdb.isOpen ? 'selected' : ''}>Dibuka</option>
                <option value="0" ${!ppdb.isOpen ? 'selected' : ''}>Ditutup</option>
              </select>
            </div>
            <div class="form-group"><label>Kuota Penerimaan</label><input type="number" name="quota" value="${ppdb.quota}" min="1" /></div>
            <div class="form-group"><label>Foto Siswa di Kartu Pendaftaran PDF?</label>
              <select name="showPhotoOnCard">
                <option value="1" ${ppdb.showPhotoOnCard !== false ? 'selected' : ''}>Ya, Sertakan Foto Siswa &amp; Logo</option>
                <option value="0" ${ppdb.showPhotoOnCard === false ? 'selected' : ''}>Tidak (Logo Madrasah Saja)</option>
              </select>
            </div>
            <div class="form-group"><label>Tampilkan Ringkasan Pendaftar di Halaman Umum?</label>
              <select name="showSummaryOnPublic">
                <option value="1" ${ppdb.showSummaryOnPublic !== false ? 'selected' : ''}>Ya, Tampilkan di Halaman PPDB</option>
                <option value="0" ${ppdb.showSummaryOnPublic === false ? 'selected' : ''}>Sembunyikan dari Halaman Umum</option>
              </select>
            </div>
            <div class="form-group full"><label>Jadwal Pendaftaran</label><input name="scheduleText" value="${io.escHtml(ppdb.scheduleText)}" /></div>
            <div class="form-group full"><label>Jalur Penerimaan (pisahkan koma)</label><input name="tracks" value="${io.escHtml(ppdb.tracks.join(', '))}" /></div>
            <div class="form-group full"><label>Persyaratan Pendaftaran (1 baris per syarat)</label><textarea name="requirements">${io.escHtml(ppdb.requirements.join('\n'))}</textarea></div>
            <div class="form-group full">
              <label>Kontak Panitia PPDB (Format per baris: Nama | Jabatan | No HP)</label>
              <textarea name="contacts">${io.escHtml(ppdb.contacts.map(function (c) { return c.name + ' | ' + c.role + ' | ' + c.phone; }).join('\n'))}</textarea>
            </div>
          </div>
          <button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-start;">💾 Simpan Pengaturan PPDB</button>
        </form>

        <div class="card form-stack">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <h3 style="margin:0;color:var(--primary-dark);">🧩 Pengaturan Pertanyaan Formulir PPDB</h3>
              <div class="text-xs text-muted">Ubah label pertanyaan, atur wajib/opsional, sembunyikan, atau tambah pertanyaan baru.</div>
            </div>
            <button class="btn btn-primary btn-sm" id="adm-add-ppdb-field">+ Tambah Pertanyaan</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Label Pertanyaan</th><th>Bagian</th><th>Tipe</th><th>Tampil</th><th>Wajib Diisi</th><th>Aksi</th></tr></thead>
              <tbody>
                ${formFields.map(function (f, idx) {
                  return `
                    <tr>
                      <td><input type="text" data-ff-label="${idx}" value="${io.escHtml(f.label)}" style="width:100%;min-width:170px;padding:6px 8px;border:1px solid var(--border);border-radius:7px;" /></td>
                      <td class="text-xs">${f.section === 'student' ? 'Calon Siswa' : (f.section === 'parents' ? 'Orang Tua' : 'Tambahan')}</td>
                      <td class="text-xs">${io.escHtml(f.type)}</td>
                      <td><input type="checkbox" data-ff-enabled="${idx}" ${f.enabled !== false ? 'checked' : ''} /></td>
                      <td><input type="checkbox" data-ff-req="${idx}" ${f.required ? 'checked' : ''} /></td>
                      <td>${!f.system ? `<button class="btn btn-danger btn-sm" data-ff-del="${idx}">Hapus</button>` : '<span class="text-xs text-muted">Bawaan</span>'}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <button class="btn btn-outline btn-sm" id="adm-save-ppdb-fields" style="align-self:flex-start;">💾 Simpan Pertanyaan Formulir</button>
        </div>

        <div class="card form-stack">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <h3 style="margin:0;color:var(--primary-dark);">📎 Pengaturan File / Dokumen Upload PPDB</h3>
              <div class="text-xs text-muted">Atur dokumen apa saja yang harus diunggah pendaftar dan status wajibnya.</div>
            </div>
            <button class="btn btn-primary btn-sm" id="adm-add-ppdb-doc">+ Tambah Dokumen Upload</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nama Dokumen Upload</th><th>Tampil</th><th>Wajib Upload</th><th>Aksi</th></tr></thead>
              <tbody>
                ${reqDocs.map(function (d, idx) {
                  return `
                    <tr>
                      <td><input type="text" data-rd-label="${idx}" value="${io.escHtml(d.label)}" style="width:100%;min-width:200px;padding:6px 8px;border:1px solid var(--border);border-radius:7px;" /></td>
                      <td><input type="checkbox" data-rd-enabled="${idx}" ${d.enabled !== false ? 'checked' : ''} /></td>
                      <td><input type="checkbox" data-rd-req="${idx}" ${d.required ? 'checked' : ''} /></td>
                      <td>${d.key !== 'foto' ? `<button class="btn btn-danger btn-sm" data-rd-del="${idx}">Hapus</button>` : '<span class="text-xs text-muted">Foto Kartu</span>'}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <button class="btn btn-outline btn-sm" id="adm-save-ppdb-docs" style="align-self:flex-start;">💾 Simpan Pengaturan Dokumen</button>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <h3 style="margin:0;color:var(--primary-dark);">Daftar Pendaftar PPDB (${state.ppdbApplicants.length})</h3>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-success btn-sm" id="adm-ppdb-xlsx">📥 Excel (.xlsx)</button>
              <button class="btn btn-outline btn-sm" id="adm-ppdb-sheets">📊 Google Sheets</button>
              <button class="btn btn-accent btn-sm" id="adm-ppdb-pdf">📄 PDF</button>
              <button class="btn btn-primary btn-sm" id="adm-ppdb-zip">🗜️ Ekspor Lengkap (.ZIP + Berkas &amp; Kartu)</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>No. Daftar</th><th>Nama Calon Siswa</th><th>Asal Sekolah</th><th>Jalur</th><th>Status</th><th>Aksi</th></tr>
              </thead>
              <tbody>
                ${state.ppdbApplicants.map(function (a) {
                  return `
                    <tr>
                      <td><strong>${io.escHtml(a.regNumber)}</strong></td>
                      <td>${io.escHtml(a.student.fullName)}<div class="text-xs text-muted">HP: ${io.escHtml(a.student.phone)}</div></td>
                      <td>${io.escHtml(a.student.originSchool)}</td>
                      <td>${io.escHtml(a.track)}</td>
                      <td>
                        <select data-ppdb-status="${io.escHtml(a.id)}" style="padding:5px;border-radius:6px;border:1px solid var(--border);">
                          ${['Menunggu Verifikasi', 'Diterima', 'Cadangan', 'Ditolak'].map(function (stOpt) {
                            return `<option value="${stOpt}" ${a.status === stOpt ? 'selected' : ''}>${stOpt}</option>`;
                          }).join('')}
                        </select>
                      </td>
                      <td>
                        <div style="display:flex;gap:5px;flex-wrap:wrap;">
                          <button class="btn btn-ghost btn-sm" data-view-app="${io.escHtml(a.id)}">Berkas</button>
                          <button class="btn btn-outline btn-sm" data-card-app="${io.escHtml(a.id)}">Kartu PDF</button>
                          <button class="btn btn-primary btn-sm" data-enroll-app="${io.escHtml(a.id)}" title="Masukkan ke data Siswa & buat akun login">Jadikan Siswa</button>
                          <button class="btn btn-danger btn-sm" data-del-app="${io.escHtml(a.id)}">Hapus</button>
                        </div>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    body.querySelector('#adm-ppdb-cfg').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      st.ppdbConfig.pageTitle = String(fd.get('pageTitle') || '').trim() || ('PPDB Online ' + st.school.name);
      st.ppdbConfig.academicYear = String(fd.get('academicYear') || '').trim();
      st.ppdbConfig.isOpen = fd.get('isOpen') === '1';
      st.ppdbConfig.showPhotoOnCard = fd.get('showPhotoOnCard') === '1';
      st.ppdbConfig.showSummaryOnPublic = fd.get('showSummaryOnPublic') === '1';
      st.ppdbConfig.quota = Math.max(1, Number(fd.get('quota')) || 100);
      st.ppdbConfig.scheduleText = String(fd.get('scheduleText') || '').trim();
      st.ppdbConfig.tracks = String(fd.get('tracks') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      st.ppdbConfig.requirements = String(fd.get('requirements') || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      const contactLines = String(fd.get('contacts') || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      st.ppdbConfig.contacts = contactLines.map(function (line, idx) {
        const parts = line.split('|').map(function (p) { return p.trim(); });
        return { id: 'C' + (idx + 1), name: parts[0] || 'Panitia', role: parts[1] || 'Panitia PPDB', phone: parts[2] || '' };
      });
      await db.saveState(st, { immediateCloud: true });
      app.syncChrome();
      app.toast('Pengaturan PPDB disimpan.', 'success');
      render();
    });

    body.querySelector('#adm-save-ppdb-fields').addEventListener('click', async function () {
      const st = db.getState();
      const list = (st.ppdbConfig.formFields || db.getDefaultPpdbFormFields()).slice();
      list.forEach(function (f, idx) {
        const lbl = body.querySelector('[data-ff-label="' + idx + '"]');
        const en = body.querySelector('[data-ff-enabled="' + idx + '"]');
        const rq = body.querySelector('[data-ff-req="' + idx + '"]');
        if (lbl) f.label = lbl.value.trim() || f.label;
        if (en) f.enabled = en.checked;
        if (rq) f.required = rq.checked;
      });
      st.ppdbConfig.formFields = list;
      await db.saveState(st, { immediateCloud: true });
      app.toast('Pertanyaan formulir PPDB disimpan!', 'success');
      render();
    });

    body.querySelector('#adm-add-ppdb-field').addEventListener('click', function () {
      app.openModal('Tambah Pertanyaan Formulir PPDB', `
        <form id="new-ff-form" class="form-stack">
          <div class="form-group"><label>Label Pertanyaan *</label><input name="label" required placeholder="Contoh: Prestasi yang Pernah Diraih / Ukuran Seragam" /></div>
          <div class="form-grid">
            <div class="form-group"><label>Kelompok Bagian</label>
              <select name="section"><option value="custom">Informasi Tambahan</option><option value="student">Identitas Calon Siswa</option><option value="parents">Identitas Orang Tua</option></select>
            </div>
            <div class="form-group"><label>Tipe Isian</label>
              <select name="type"><option value="text">Teks Singkat</option><option value="textarea">Teks Panjang</option><option value="number">Angka</option><option value="date">Tanggal</option><option value="select">Pilihan Dropdown</option></select>
            </div>
          </div>
          <div class="form-group"><label>Opsi Pilihan (khusus dropdown, pisahkan koma)</label><input name="options" placeholder="Contoh: S, M, L, XL" /></div>
          <label style="display:flex;align-items:center;gap:8px;font-size:.88rem;"><input type="checkbox" name="required" style="width:auto;min-height:auto;" /> Wajib Diisi</label>
          <button type="submit" class="btn btn-primary">Tambah Pertanyaan</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('new-ff-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          st.ppdbConfig.formFields = st.ppdbConfig.formFields || db.getDefaultPpdbFormFields();
          st.ppdbConfig.formFields.push({
            key: 'custom_' + Date.now().toString(36),
            label: String(fd.get('label')).trim(),
            section: fd.get('section'),
            type: fd.get('type'),
            options: String(fd.get('options') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
            required: fd.get('required') === 'on',
            enabled: true,
            placeholder: '',
            system: false
          });
          await db.saveState(st);
          app.closeModal();
          app.toast('Pertanyaan baru ditambahkan ke form PPDB.', 'success');
          render();
        });
      }, 30);
    });

    body.querySelectorAll('[data-ff-del]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const idx = Number(btn.getAttribute('data-ff-del'));
        const st = db.getState();
        st.ppdbConfig.formFields.splice(idx, 1);
        await db.saveState(st);
        render();
      });
    });

    body.querySelector('#adm-save-ppdb-docs').addEventListener('click', async function () {
      const st = db.getState();
      st.ppdbConfig.requiredDocs.forEach(function (d, idx) {
        const lbl = body.querySelector('[data-rd-label="' + idx + '"]');
        const en = body.querySelector('[data-rd-enabled="' + idx + '"]');
        const rq = body.querySelector('[data-rd-req="' + idx + '"]');
        if (lbl) d.label = lbl.value.trim() || d.label;
        if (en) d.enabled = en.checked;
        if (rq) d.required = rq.checked;
      });
      await db.saveState(st, { immediateCloud: true });
      app.toast('Pengaturan dokumen upload PPDB disimpan!', 'success');
      render();
    });

    body.querySelector('#adm-add-ppdb-doc').addEventListener('click', async function () {
      const label = prompt('Nama Dokumen Upload Baru (misal: Foto / Scan KIP / PKH):');
      if (!label) return;
      const isReq = confirm('Apakah dokumen ini WAJIB diunggah oleh calon siswa? (OK = Wajib, Cancel = Opsional)');
      const st = db.getState();
      st.ppdbConfig.requiredDocs.push({
        key: 'doc_' + Date.now().toString(36),
        label: label.trim(),
        required: isReq,
        enabled: true
      });
      await db.saveState(st);
      render();
    });

    body.querySelectorAll('[data-rd-del]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const idx = Number(btn.getAttribute('data-rd-del'));
        const st = db.getState();
        st.ppdbConfig.requiredDocs.splice(idx, 1);
        await db.saveState(st);
        render();
      });
    });

    body.querySelectorAll('[data-card-app]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const st = db.getState();
        const a = st.ppdbApplicants.find(function (x) { return x.id === btn.getAttribute('data-card-app'); });
        if (!a) return;
        let photoDataUrl = a.inlinePhoto || '';
        if (!photoDataUrl && a.documents && a.documents.foto && a.documents.foto.fileId) {
          const fObj = await db.getFile(a.documents.foto.fileId);
          if (fObj && fObj.dataUrl) photoDataUrl = fObj.dataUrl;
        }
        await io.exportPPDBCardPDF(a, st.school, {
          showPhoto: st.ppdbConfig.showPhotoOnCard !== false,
          photoDataUrl: photoDataUrl
        });
      });
    });

    body.querySelectorAll('[data-ppdb-status]').forEach(function (sel) {
      sel.addEventListener('change', async function () {
        const id = sel.getAttribute('data-ppdb-status');
        const st = db.getState();
        const item = st.ppdbApplicants.find(function (x) { return x.id === id; });
        if (item) {
          item.status = sel.value;
          await db.saveState(st, { immediateCloud: true });
          app.toast('Status ' + item.regNumber + ' diubah menjadi ' + sel.value, 'success');
        }
      });
    });

    body.querySelectorAll('[data-view-app]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const a = db.getState().ppdbApplicants.find(function (x) { return x.id === btn.getAttribute('data-view-app'); });
        if (!a) return;
        const docEntries = Object.entries(a.documents || {});
        let docsHtml = '<p class="text-sm text-muted">Tidak ada dokumen terunggah (data awal/demo).</p>';
        if (docEntries.length) {
          const loaded = await Promise.all(docEntries.map(async function (pair) {
            const fileObj = await db.getFile(pair[1].fileId);
            return { key: pair[0], meta: pair[1], fileObj: fileObj };
          }));
          docsHtml = '<div class="grid-2">' + loaded.map(function (d) {
            const url = d.fileObj && d.fileObj.dataUrl;
            const isImg = url && url.startsWith('data:image/');
            return `
              <div class="card card-compact" style="box-shadow:none;">
                <strong class="text-xs">${io.escHtml(d.key.toUpperCase())}: ${io.escHtml(d.meta.name)}</strong>
                ${isImg ? `<img src="${io.escHtml(url)}" style="margin-top:6px;border-radius:8px;max-height:200px;object-fit:contain;" />` : (url ? `<div class="mt-2"><a class="btn btn-outline btn-sm" href="${io.escHtml(url)}" download="${io.escHtml(d.meta.name)}">Unduh Dokumen</a></div>` : '<div class="text-xs text-danger">File tidak ditemukan</div>')}
              </div>
            `;
          }).join('') + '</div>';
        }
        app.openModal('Detail & Berkas: ' + a.student.fullName, `
          <div class="text-sm mb-2">
            <strong>No. Daftar:</strong> ${io.escHtml(a.regNumber)} • <strong>NIK:</strong> ${io.escHtml(a.student.nik)} • <strong>NISN:</strong> ${io.escHtml(a.student.nisn)}<br>
            <strong>TTL:</strong> ${io.escHtml(a.student.birthPlace)}, ${io.formatDate(a.student.birthDate)}<br>
            <strong>Alamat:</strong> ${io.escHtml(a.student.address)}<br>
            <strong>Orang Tua:</strong> Ayah ${io.escHtml(a.parents.fatherName)} (${io.escHtml(a.parents.fatherPhone)}), Ibu ${io.escHtml(a.parents.motherName)}
          </div>
          <h4 class="mb-2">Dokumen Persyaratan</h4>
          ${docsHtml}
        `);
      });
    });

    body.querySelectorAll('[data-enroll-app]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const st = db.getState();
        const a = st.ppdbApplicants.find(function (x) { return x.id === btn.getAttribute('data-enroll-app'); });
        if (!a) return;
        const firstClass = st.classes[0] ? st.classes[0].id : '';
        const newStudentId = db.uid('S');
        const username = a.student.nisn || a.regNumber.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (st.users.some(function (u) { return u.username === username; })) {
          app.toast('Akun dengan username/NISN ' + username + ' sudah ada.', 'warning');
          return;
        }
        st.students.push({
          id: newStudentId,
          nisn: a.student.nisn || username,
          nis: a.regNumber,
          name: a.student.fullName,
          gender: a.student.gender,
          birthPlace: a.student.birthPlace,
          birthDate: a.student.birthDate,
          classId: firstClass,
          parentName: a.parents.fatherName,
          parentPhone: a.parents.fatherPhone || a.student.phone,
          address: a.student.address,
          extracurricularIds: [],
          photo: db.makeAvatarSvg(a.student.fullName.slice(0, 2).toUpperCase(), '#0f5132')
        });
        st.users.push({
          id: db.uid('U'),
          username: username,
          passwordHash: db.hashPassword('siswa123'),
          role: 'student',
          name: a.student.fullName,
          refId: newStudentId,
          active: true,
          createdAt: new Date().toISOString().slice(0, 10)
        });
        a.status = 'Diterima';
        await db.saveState(st);
        app.toast('Siswa & akun login (' + username + ' / siswa123) berhasil dibuat!', 'success');
        render();
      });
    });

    body.querySelectorAll('[data-del-app]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Hapus data pendaftar ini?')) return;
        const st = db.getState();
        st.ppdbApplicants = st.ppdbApplicants.filter(function (x) { return x.id !== btn.getAttribute('data-del-app'); });
        await db.saveState(st, { immediateCloud: true, authoritativeApplicants: true });
        app.toast('Pendaftar dihapus.', 'success');
        render();
      });
    });

    const headers = ['No Pendaftaran', 'Tanggal Daftar', 'Jalur', 'Status', 'Nama Lengkap', 'NISN', 'NIK', 'Tempat Lahir', 'Tanggal Lahir', 'JK', 'Asal Sekolah', 'No HP Siswa', 'Alamat', 'Nama Ayah', 'Pekerjaan Ayah', 'HP Ayah', 'Nama Ibu', 'Pekerjaan Ibu', 'Penghasilan'];
    const rows = state.ppdbApplicants.map(function (a) {
      const st = a.student || {};
      const pr = a.parents || {};
      return [
        a.regNumber, io.formatDate(a.createdAt), a.track, a.status,
        st.fullName, st.nisn, st.nik, st.birthPlace, st.birthDate,
        st.gender, st.originSchool, st.phone, st.address,
        pr.fatherName, pr.fatherJob, pr.fatherPhone,
        pr.motherName, pr.motherJob, pr.income
      ];
    });
    body.querySelector('#adm-ppdb-xlsx').addEventListener('click', function () {
      io.exportExcel('PPDB', headers, rows, 'Rekap_PPDB_MTs_Tanwirul_Qulub');
    });
    body.querySelector('#adm-ppdb-sheets').addEventListener('click', async function () {
      await io.exportGoogleSheets(headers, rows, 'Rekap_PPDB_MTs_Tanwirul_Qulub');
      app.toast('CSV Google Sheets diunduh & disalin ke clipboard.', 'success');
    });
    body.querySelector('#adm-ppdb-pdf').addEventListener('click', function () {
      const pdfHeaders = ['No Pendaftaran', 'Nama', 'NISN', 'NIK', 'JK', 'Asal Sekolah', 'Jalur', 'HP', 'Orang Tua', 'Status'];
      const pdfRows = state.ppdbApplicants.map(function (a) {
        return [a.regNumber, a.student.fullName, a.student.nisn, a.student.nik, a.student.gender, a.student.originSchool, a.track, a.student.phone, a.parents.fatherName, a.status];
      });
      io.exportTablePDF('Rekap Pendaftar PPDB - ' + state.school.name, state.school.address, pdfHeaders, pdfRows, 'Rekap_PPDB_MTs_Tanwirul_Qulub', true);
    });
    body.querySelector('#adm-ppdb-zip').addEventListener('click', async function () {
      const btn = body.querySelector('#adm-ppdb-zip');
      btn.disabled = true;
      btn.textContent = '⏳ Mengemas ZIP...';
      try {
        const res = await io.exportPPDBZipBundle(db.getState(), db, function (msg) {
          btn.textContent = '⏳ ' + msg.slice(0, 32);
        });
        app.toast('Ekspor ZIP lengkap berhasil! (' + res.totalApplicants + ' pendaftar, ' + res.totalFiles + ' file)', 'success');
      } catch (err) {
        app.toast('Gagal mengekspor ZIP: ' + err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = '🗜️ Ekspor Lengkap (.ZIP + Berkas & Kartu)';
      }
    });
  }

  function renderPostsAdmin(body, state) {
    const { db, io, app } = h();
    body.innerHTML = `
      <div class="card mb-3">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3 style="margin:0;color:var(--primary-dark);">Pusat Informasi &amp; Postingan</h3>
          <button class="btn btn-primary btn-sm" id="adm-add-post">+ Tambah Postingan</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Judul</th><th>Media</th><th>Kategori</th><th>Tanggal</th><th>Pin</th><th>Aksi</th></tr></thead>
            <tbody>
              ${state.posts.map(function (p) {
                return `
                  <tr>
                    <td><strong>${io.escHtml(p.title)}</strong></td>
                    <td><span class="badge ${p.mediaType === 'video' ? 'badge-accent' : 'badge-info'}">${p.mediaType === 'video' ? '▶ Video' : '🖼️ Gambar'}</span></td>
                    <td><span class="badge badge-primary">${io.escHtml(p.category)}</span></td>
                    <td>${io.formatDate(p.date)}</td>
                    <td>${p.pinned ? '📌 Ya' : '-'}</td>
                    <td>
                      <button class="btn btn-ghost btn-sm" data-edit-post="${io.escHtml(p.id)}">Edit</button>
                      <button class="btn btn-danger btn-sm" data-del-post="${io.escHtml(p.id)}">Hapus</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    function openPostEditor(existing) {
      let imgData = existing ? existing.image : state.posts[0] && state.posts[0].image || '';
      let videoFilePayload = null;
      let existingVideoFileId = existing ? (existing.videoFileId || '') : '';
      const initType = existing && existing.mediaType === 'video' ? 'video' : 'image';
      let focusX = existing && existing.imageFocus && existing.imageFocus.x != null ? Number(existing.imageFocus.x) : 50;
      let focusY = existing && existing.imageFocus && existing.imageFocus.y != null ? Number(existing.imageFocus.y) : 50;
      let focusZoom = existing && existing.imageFocus && existing.imageFocus.zoom != null ? Number(existing.imageFocus.zoom) : 100;

      app.openModal(existing ? 'Edit Postingan' : 'Tambah Postingan Baru', `
        <form id="post-edit-form" class="form-stack">
          <div class="form-group"><label>Judul Postingan *</label><input name="title" value="${io.escHtml(existing ? existing.title : '')}" required /></div>
          <div class="form-grid">
            <div class="form-group"><label>Kategori</label><input name="category" value="${io.escHtml(existing ? existing.category : 'Pengumuman')}" required /></div>
            <div class="form-group"><label>Tanggal</label><input type="date" name="date" value="${io.escHtml(existing ? existing.date : new Date().toISOString().slice(0, 10))}" required /></div>
          </div>
          <div class="form-grid">
            <div class="form-group"><label>Penulis</label><input name="author" value="${io.escHtml(existing ? existing.author : 'Admin Madrasah')}" /></div>
            <div class="form-group"><label>Sematkan (Pin di Atas)?</label>
              <select name="pinned"><option value="0" ${existing && !existing.pinned ? 'selected' : ''}>Tidak</option><option value="1" ${existing && existing.pinned ? 'selected' : ''}>Ya</option></select>
            </div>
          </div>
          <div class="form-group"><label>Tipe Media Postingan</label>
            <select name="mediaType" id="post-media-type">
              <option value="image" ${initType === 'image' ? 'selected' : ''}>Gambar / Foto</option>
              <option value="video" ${initType === 'video' ? 'selected' : ''}>Video (Upload MP4 atau Link YouTube)</option>
            </select>
          </div>
          <div id="post-video-fields" class="form-stack ${initType === 'video' ? '' : 'hidden'}" style="padding:10px;background:var(--surface-2);border-radius:9px;border:1px solid var(--border);">
            <div class="form-group"><label>Link Video YouTube / URL Video MP4</label><input type="url" name="videoUrl" value="${io.escHtml(existing ? (existing.videoUrl || '') : '')}" placeholder="https://www.youtube.com/watch?v=... atau https://.../video.mp4" /></div>
            <div class="form-group"><label>Atau Upload File Video (.mp4 / .webm)</label><input type="file" id="post-video-file" accept="video/*" /></div>
          </div>
          <div class="form-group"><label>Gambar Sampul / Thumbnail Video</label><input type="file" id="post-img-file" accept="image/*" /></div>
          <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong class="text-xs" style="color:var(--primary-dark);">🖼️ Area Tampilan Sekilas (Geser Gambar Sebelum Publish)</strong>
              <button type="button" class="btn btn-ghost btn-sm" id="crop-reset" style="min-height:28px;padding:3px 9px;font-size:.74rem;">Reset Tengah</button>
            </div>
            <div class="post-crop-stage" id="post-crop-stage">
              <img id="post-crop-img" src="${io.escHtml(imgData || 'assets/images/kegiatan-1.jpg')}" alt="Preview Area" style="object-position:${focusX}% ${focusY}%;transform:scale(${(focusZoom / 100).toFixed(2)});transform-origin:${focusX}% ${focusY}%;" />
              <span class="post-crop-hint">✋ Geser gambar di kotak ini</span>
            </div>
            <div class="form-grid mt-2" style="gap:8px;">
              <div class="form-group"><label class="text-xs">Posisi Horizontal (X: <span id="crop-x-val">${focusX}%</span>)</label><input type="range" id="crop-x" min="0" max="100" value="${focusX}" style="min-height:auto;padding:0;" /></div>
              <div class="form-group"><label class="text-xs">Posisi Vertikal (Y: <span id="crop-y-val">${focusY}%</span>)</label><input type="range" id="crop-y" min="0" max="100" value="${focusY}" style="min-height:auto;padding:0;" /></div>
              <div class="form-group full"><label class="text-xs">Zoom Tampilan (<span id="crop-zoom-val">${focusZoom}%</span>)</label><input type="range" id="crop-zoom" min="100" max="200" value="${focusZoom}" style="min-height:auto;padding:0;" /></div>
            </div>
          </div>
          <div class="form-group"><label>Ringkasan Singkat</label><input name="summary" value="${io.escHtml(existing ? existing.summary : '')}" /></div>
          <div class="form-group"><label>Isi Lengkap *</label><textarea name="content" style="min-height:110px;" required>${io.escHtml(existing ? existing.content : '')}</textarea></div>
          <button type="submit" class="btn btn-primary">Simpan Postingan</button>
        </form>
      `);
      setTimeout(function () {
        const typeSel = document.getElementById('post-media-type');
        const vidBox = document.getElementById('post-video-fields');
        const cropStage = document.getElementById('post-crop-stage');
        const cropImg = document.getElementById('post-crop-img');
        const rx = document.getElementById('crop-x');
        const ry = document.getElementById('crop-y');
        const rz = document.getElementById('crop-zoom');

        function applyCropPreview() {
          cropImg.style.objectPosition = focusX + '% ' + focusY + '%';
          cropImg.style.transformOrigin = focusX + '% ' + focusY + '%';
          cropImg.style.transform = 'scale(' + (focusZoom / 100).toFixed(2) + ')';
          document.getElementById('crop-x-val').textContent = focusX + '%';
          document.getElementById('crop-y-val').textContent = focusY + '%';
          document.getElementById('crop-zoom-val').textContent = focusZoom + '%';
          rx.value = focusX;
          ry.value = focusY;
          rz.value = focusZoom;
        }

        rx.addEventListener('input', function () { focusX = Number(rx.value); applyCropPreview(); });
        ry.addEventListener('input', function () { focusY = Number(ry.value); applyCropPreview(); });
        rz.addEventListener('input', function () { focusZoom = Number(rz.value); applyCropPreview(); });
        document.getElementById('crop-reset').addEventListener('click', function () {
          focusX = 50; focusY = 50; focusZoom = 100;
          applyCropPreview();
        });

        let dragging = false, startX = 0, startY = 0, origX = 50, origY = 50;
        cropStage.addEventListener('pointerdown', function (ev) {
          dragging = true;
          startX = ev.clientX;
          startY = ev.clientY;
          origX = focusX;
          origY = focusY;
          if (cropStage.setPointerCapture) cropStage.setPointerCapture(ev.pointerId);
        });
        cropStage.addEventListener('pointermove', function (ev) {
          if (!dragging) return;
          const dx = ev.clientX - startX;
          const dy = ev.clientY - startY;
          focusX = Math.round(Math.max(0, Math.min(100, origX - dx * 0.45)));
          focusY = Math.round(Math.max(0, Math.min(100, origY - dy * 0.45)));
          applyCropPreview();
        });
        cropStage.addEventListener('pointerup', function () { dragging = false; });
        cropStage.addEventListener('pointercancel', function () { dragging = false; });

        typeSel.addEventListener('change', function () {
          vidBox.classList.toggle('hidden', typeSel.value !== 'video');
        });
        document.getElementById('post-img-file').addEventListener('change', async function (e) {
          if (e.target.files[0]) {
            const res = await io.readAndCompressFile(e.target.files[0], 960, 0.74);
            imgData = res.dataUrl;
            cropImg.src = imgData;
          }
        });
        document.getElementById('post-video-file').addEventListener('change', async function (e) {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          if (f.size > 25 * 1024 * 1024) {
            app.toast('Ukuran video maksimal 25MB agar cepat di perangkat Android. Untuk video besar, gunakan Link YouTube.', 'warning');
            return;
          }
          videoFilePayload = await io.readAndCompressFile(f);
          app.toast('Video ' + f.name + ' siap disimpan.', 'info');
        });
        document.getElementById('post-edit-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          const postId = existing ? existing.id : db.uid('POST');
          let savedVidId = existingVideoFileId;
          if (videoFilePayload) {
            savedVidId = 'POSTVID_' + postId;
            await db.saveFile(savedVidId, videoFilePayload);
          }
          const payload = {
            id: postId,
            title: String(fd.get('title')).trim(),
            category: String(fd.get('category')).trim(),
            date: fd.get('date'),
            author: String(fd.get('author')).trim(),
            pinned: fd.get('pinned') === '1',
            mediaType: fd.get('mediaType') || 'image',
            videoUrl: String(fd.get('videoUrl') || '').trim(),
            videoFileId: savedVidId,
            summary: String(fd.get('summary') || '').trim(),
            content: String(fd.get('content')).trim(),
            image: imgData || state.school.logo,
            imageFocus: { x: focusX, y: focusY, zoom: focusZoom }
          };
          if (existing) {
            const idx = st.posts.findIndex(function (x) { return x.id === existing.id; });
            if (idx >= 0) st.posts[idx] = payload;
          } else {
            st.posts.unshift(payload);
          }
          await db.saveState(st, { immediateCloud: true });
          app.closeModal();
          app.toast('Postingan tersimpan.', 'success');
          render();
        });
      }, 30);
    }

    body.querySelector('#adm-add-post').addEventListener('click', function () { openPostEditor(null); });
    body.querySelectorAll('[data-edit-post]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const p = db.getState().posts.find(function (x) { return x.id === btn.getAttribute('data-edit-post'); });
        if (p) openPostEditor(p);
      });
    });
    body.querySelectorAll('[data-del-post]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Hapus postingan ini?')) return;
        const st = db.getState();
        st.posts = st.posts.filter(function (x) { return x.id !== btn.getAttribute('data-del-post'); });
        await db.saveState(st);
        render();
      });
    });
  }

  function renderGalleryAdmin(body, state) {
    const { db, io, app } = h();
    body.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <h3 style="margin:0;color:var(--primary-dark);">Dokumentasi Kegiatan Madrasah</h3>
          <button class="btn btn-primary btn-sm" id="adm-add-gal">+ Tambah Dokumentasi</button>
        </div>
        <div class="grid-3">
          ${state.gallery.map(function (g) {
            return `
              <div class="card card-compact" style="box-shadow:none;">
                <img src="${io.escHtml(g.image)}" style="width:100%;height:130px;object-fit:cover;border-radius:8px;" />
                <strong class="mt-1" style="display:block;font-size:.9rem;">${io.escHtml(g.title)}</strong>
                <div class="text-xs text-muted mb-2">${io.escHtml(g.category)} • ${io.formatDate(g.date)}</div>
                <div style="display:flex;gap:6px;">
                  <button class="btn btn-ghost btn-sm" data-edit-gal="${io.escHtml(g.id)}">Edit</button>
                  <button class="btn btn-danger btn-sm" data-del-gal="${io.escHtml(g.id)}">Hapus</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    function openGalModal(existing) {
      let imgUrl = existing ? existing.image : '';
      app.openModal(existing ? 'Edit Dokumentasi' : 'Tambah Dokumentasi Kegiatan', `
        <form id="gal-form" class="form-stack">
          <div class="form-group"><label>Judul Kegiatan *</label><input name="title" value="${io.escHtml(existing ? existing.title : '')}" required /></div>
          <div class="form-grid">
            <div class="form-group"><label>Kategori</label><input name="category" value="${io.escHtml(existing ? existing.category : 'Kegiatan')}" required /></div>
            <div class="form-group"><label>Tanggal</label><input type="date" name="date" value="${io.escHtml(existing ? existing.date : new Date().toISOString().slice(0, 10))}" required /></div>
          </div>
          <div class="form-group"><label>Deskripsi</label><textarea name="description">${io.escHtml(existing ? existing.description : '')}</textarea></div>
          <div class="form-group"><label>Upload Foto Kegiatan ${existing ? '(Opsional jika tidak ganti)' : '*'}</label><input type="file" id="gal-img-input" accept="image/*" ${existing ? '' : 'required'} /></div>
          <button type="submit" class="btn btn-primary">Simpan Dokumentasi</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('gal-img-input').addEventListener('change', async function (e) {
          if (e.target.files[0]) {
            const res = await io.readAndCompressFile(e.target.files[0], 1000, 0.78);
            imgUrl = res.dataUrl;
          }
        });
        document.getElementById('gal-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          const item = {
            id: existing ? existing.id : db.uid('GAL'),
            title: String(fd.get('title')).trim(),
            category: String(fd.get('category')).trim(),
            date: fd.get('date'),
            description: String(fd.get('description')).trim(),
            image: imgUrl || state.school.logo
          };
          if (existing) {
            const idx = st.gallery.findIndex(function (x) { return x.id === existing.id; });
            if (idx >= 0) st.gallery[idx] = item;
          } else {
            st.gallery.unshift(item);
          }
          await db.saveState(st);
          app.closeModal();
          app.toast('Dokumentasi berhasil disimpan.', 'success');
          render();
        });
      }, 30);
    }

    body.querySelector('#adm-add-gal').addEventListener('click', function () { openGalModal(null); });
    body.querySelectorAll('[data-edit-gal]').forEach(function (b) {
      b.addEventListener('click', function () {
        const g = db.getState().gallery.find(function (x) { return x.id === b.getAttribute('data-edit-gal'); });
        if (g) openGalModal(g);
      });
    });
    body.querySelectorAll('[data-del-gal]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Hapus dokumentasi ini?')) return;
        const st = db.getState();
        st.gallery = st.gallery.filter(function (x) { return x.id !== b.getAttribute('data-del-gal'); });
        await db.saveState(st);
        render();
      });
    });
  }

  function renderTeachersAdmin(body, state) {
    const { db, io, app } = h();
    body.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div>
            <h3 style="margin:0;color:var(--primary-dark);">Data Guru, Jabatan &amp; Akses Wali Kelas</h3>
            <div class="text-xs text-muted">Guru yang diberi akses Wali Kelas otomatis mendapat fitur Absensi Siswa di akun loginnya.</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" id="adm-tpl-teacher">📄 Template Excel</button>
            <label class="btn btn-success btn-sm" style="cursor:pointer;">📥 Upload Excel Guru<input type="file" id="adm-imp-teacher" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
            <button class="btn btn-primary btn-sm" id="adm-add-teacher">+ Tambah Guru</button>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Foto</th><th>Nama &amp; NIP</th><th>Jabatan</th><th>Wali Kelas</th><th>Mapel Diampu</th><th>Aksi</th></tr></thead>
            <tbody>
              ${state.teachers.map(function (t) {
                const cls = state.classes.find(function (c) { return c.id === t.waliKelasId; });
                const subNames = (t.subjectIds || []).map(function (sid) {
                  const s = state.subjects.find(function (x) { return x.id === sid; });
                  return s ? s.name : '';
                }).filter(Boolean).join(', ');
                return `
                  <tr>
                    <td><img class="avatar-sm" src="${io.escHtml(t.photo || db.makeAvatarSvg('GR', '#0f5132'))}" alt="" /></td>
                    <td><strong>${io.escHtml(t.name)}</strong><div class="text-xs text-muted">NIP: ${io.escHtml(t.nip || '-')}</div></td>
                    <td>${io.escHtml(t.position)}</td>
                    <td>${t.isWaliKelas && cls ? `<span class="badge badge-accent">Wali ${io.escHtml(cls.name)}</span>` : '<span class="text-muted text-xs">Bukan Wali</span>'}</td>
                    <td class="text-xs">${io.escHtml(subNames || '-')}</td>
                    <td>
                      <button class="btn btn-ghost btn-sm" data-edit-teacher="${io.escHtml(t.id)}">Edit</button>
                      <button class="btn btn-danger btn-sm" data-del-teacher="${io.escHtml(t.id)}">Hapus</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    function openTeacherModal(existing) {
      let photoUrl = existing ? existing.photo : '';
      app.openModal(existing ? 'Edit Data & Jabatan Guru' : 'Tambah Guru Baru', `
        <form id="teacher-form" class="form-stack">
          <div class="form-grid">
            <div class="form-group"><label>Nama Lengkap &amp; Gelar *</label><input name="name" value="${io.escHtml(existing ? existing.name : '')}" required /></div>
            <div class="form-group"><label>NIP / NUPTK</label><input name="nip" value="${io.escHtml(existing ? existing.nip : '')}" /></div>
            <div class="form-group"><label>Jabatan *</label><input name="position" value="${io.escHtml(existing ? existing.position : 'Guru Mapel')}" required /></div>
            <div class="form-group"><label>No. HP / WA</label><input name="phone" value="${io.escHtml(existing ? existing.phone : '')}" /></div>
            <div class="form-group"><label>Akses Wali Kelas?</label>
              <select name="isWaliKelas" id="t-wali-toggle">
                <option value="0" ${existing && !existing.isWaliKelas ? 'selected' : ''}>Tidak (Guru Mapel Biasa)</option>
                <option value="1" ${existing && existing.isWaliKelas ? 'selected' : ''}>Ya (Beri Akses Absensi Wali Kelas)</option>
              </select>
            </div>
            <div class="form-group"><label>Kelas Perwalian</label>
              <select name="waliKelasId">
                <option value="">-- Pilih Kelas --</option>
                ${state.classes.map(function (c) {
                  return `<option value="${io.escHtml(c.id)}" ${existing && existing.waliKelasId === c.id ? 'selected' : ''}>${io.escHtml(c.name)}</option>`;
                }).join('')}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Mata Pelajaran yang Diampu</label>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${state.subjects.map(function (s) {
                const checked = existing && (existing.subjectIds || []).includes(s.id);
                return `<label style="font-weight:500;font-size:.82rem;display:flex;align-items:center;gap:4px;"><input type="checkbox" name="subjectIds" value="${io.escHtml(s.id)}" ${checked ? 'checked' : ''} style="width:auto;min-height:auto;" /> ${io.escHtml(s.name)}</label>`;
              }).join('')}
            </div>
          </div>
          <div class="form-group"><label>Bio / Keterangan Singkat</label><input name="bio" value="${io.escHtml(existing ? existing.bio : '')}" /></div>
          <div class="form-group"><label>Foto Profil Guru</label><input type="file" id="t-photo-file" accept="image/*" /></div>
          <button type="submit" class="btn btn-primary">Simpan Data Guru</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('t-photo-file').addEventListener('change', async function (e) {
          if (e.target.files[0]) {
            const res = await io.readAndCompressFile(e.target.files[0], 400, 0.8);
            photoUrl = res.dataUrl;
          }
        });
        document.getElementById('teacher-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          const name = String(fd.get('name')).trim();
          const isWali = fd.get('isWaliKelas') === '1';
          const payload = {
            id: existing ? existing.id : db.uid('T'),
            nip: String(fd.get('nip') || '').trim(),
            name: name,
            position: String(fd.get('position') || '').trim(),
            isWaliKelas: isWali,
            waliKelasId: isWali ? String(fd.get('waliKelasId') || '') : '',
            subjectIds: fd.getAll('subjectIds'),
            phone: String(fd.get('phone') || '').trim(),
            email: existing ? existing.email : '',
            education: existing ? existing.education : '',
            bio: String(fd.get('bio') || '').trim(),
            photo: photoUrl || db.makeAvatarSvg(name.slice(0, 2).toUpperCase(), '#0f5132')
          };
          if (existing) {
            const idx = st.teachers.findIndex(function (x) { return x.id === existing.id; });
            if (idx >= 0) st.teachers[idx] = payload;
            const u = st.users.find(function (u) { return u.refId === existing.id; });
            if (u) u.name = name;
          } else {
            st.teachers.push(payload);
          }
          await db.saveState(st);
          app.closeModal();
          app.toast('Data guru tersimpan.', 'success');
          render();
        });
      }, 30);
    }

    body.querySelector('#adm-add-teacher').addEventListener('click', function () { openTeacherModal(null); });
    body.querySelector('#adm-tpl-teacher').addEventListener('click', function () {
      io.exportExcel('Template Guru', ['nip', 'name', 'position', 'wali_kelas_name', 'phone', 'email', 'bio'], [
        ['198501012015011001', 'Bpk. Ahmad Fauzi, S.Pd', 'Guru Mapel', '', '085700001234', 'fauzi@madrasah.sch.id', 'Guru Bahasa Arab'],
        ['199002022018012002', 'Ibu Siti Aminah, S.Pd.I', 'Wali Kelas', 'VII-A', '085700005678', 'aminah@madrasah.sch.id', 'Wali kelas dan pengajar Fiqih']
      ], 'Template_Data_Guru_MTsTQ');
    });
    body.querySelector('#adm-imp-teacher').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let added = 0;
        rows.forEach(function (r) {
          const name = String(r.name || r.nama || '').trim();
          if (!name) return;
          const waliName = String(r.wali_kelas_name || r.wali_kelas || '').trim();
          const cls = waliName ? st.classes.find(function (c) { return c.name.toLowerCase() === waliName.toLowerCase(); }) : null;
          st.teachers.push({
            id: db.uid('T'),
            nip: String(r.nip || '').trim(),
            name: name,
            position: String(r.position || r.jabatan || 'Guru Mapel').trim(),
            isWaliKelas: Boolean(cls),
            waliKelasId: cls ? cls.id : '',
            subjectIds: [],
            phone: String(r.phone || r.hp || '').trim(),
            email: String(r.email || '').trim(),
            education: '',
            bio: String(r.bio || '').trim(),
            photo: db.makeAvatarSvg(name.slice(0, 2).toUpperCase(), '#0f5132')
          });
          added++;
        });
        await db.saveState(st);
        app.toast(added + ' data guru berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelectorAll('[data-edit-teacher]').forEach(function (b) {
      b.addEventListener('click', function () {
        const t = db.getState().teachers.find(function (x) { return x.id === b.getAttribute('data-edit-teacher'); });
        if (t) openTeacherModal(t);
      });
    });
    body.querySelectorAll('[data-del-teacher]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Hapus data guru ini?')) return;
        const id = b.getAttribute('data-del-teacher');
        const st = db.getState();
        st.teachers = st.teachers.filter(function (x) { return x.id !== id; });
        await db.saveState(st);
        render();
      });
    });
  }

  function renderStudentsMasterAdmin(body, state) {
    const { db, io, app } = h();
    body.innerHTML = `
      <div class="form-stack">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <h3 style="margin:0;color:var(--primary-dark);">Data Siswa &amp; Penempatan Kelas (${state.students.length})</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-outline btn-sm" id="adm-tpl-student">📄 Template Excel</button>
              <label class="btn btn-success btn-sm" style="cursor:pointer;">📥 Upload Excel Siswa<input type="file" id="adm-imp-student" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
              <button class="btn btn-primary btn-sm" id="adm-add-student">+ Tambah Siswa</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Foto</th><th>Nama &amp; NISN</th><th>Kelas</th><th>Orang Tua</th><th>Ekstrakurikuler</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.students.map(function (s) {
                  const cls = state.classes.find(function (c) { return c.id === s.classId; });
                  const eksNames = (s.extracurricularIds || []).map(function (eid) {
                    const ek = state.extracurriculars.find(function (x) { return x.id === eid; });
                    return ek ? ek.name : '';
                  }).filter(Boolean).join(', ');
                  return `
                    <tr>
                      <td><img class="avatar-sm" src="${io.escHtml(s.photo || db.makeAvatarSvg('SW', '#0d9488'))}" alt="" /></td>
                      <td><strong>${io.escHtml(s.name)}</strong><div class="text-xs text-muted">NISN: ${io.escHtml(s.nisn)}</div></td>
                      <td><span class="badge badge-primary">${io.escHtml(cls ? cls.name : 'Belum Diatur')}</span></td>
                      <td class="text-xs">${io.escHtml(s.parentName)}<br>${io.escHtml(s.parentPhone)}</td>
                      <td class="text-xs">${io.escHtml(eksNames || '-')}</td>
                      <td>
                        <button class="btn btn-ghost btn-sm" data-edit-stu="${io.escHtml(s.id)}">Edit</button>
                        <button class="btn btn-danger btn-sm" data-del-stu="${io.escHtml(s.id)}">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-3">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <h4 style="margin:0;color:var(--primary-dark);">Daftar Kelas</h4>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button class="btn btn-ghost btn-sm" id="adm-tpl-cls" title="Download Template Excel Kelas">📄</button>
                <label class="btn btn-success btn-sm" style="cursor:pointer;" title="Upload Excel Kelas">📥 Excel<input type="file" id="adm-imp-cls" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
                <button class="btn btn-outline btn-sm" id="adm-add-class">+ Kelas</button>
              </div>
            </div>
            <div class="form-stack">
              ${state.classes.map(function (c) {
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--surface-2);border-radius:8px;border:1px solid var(--border);">
                    <div><strong>${io.escHtml(c.name)}</strong> <span class="text-xs text-muted">(${io.escHtml(c.room || '-')})</span></div>
                    <button class="btn btn-danger btn-sm" data-del-cls="${io.escHtml(c.id)}">×</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <h4 style="margin:0;color:var(--primary-dark);">Mata Pelajaran</h4>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button class="btn btn-ghost btn-sm" id="adm-tpl-sub" title="Download Template Excel Mapel">📄</button>
                <label class="btn btn-success btn-sm" style="cursor:pointer;" title="Upload Excel Mapel">📥 Excel<input type="file" id="adm-imp-sub" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
                <button class="btn btn-outline btn-sm" id="adm-add-sub">+ Mapel</button>
              </div>
            </div>
            <div class="form-stack">
              ${state.subjects.map(function (s) {
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;background:var(--surface-2);border-radius:8px;border:1px solid var(--border);">
                    <div><strong>${io.escHtml(s.name)}</strong> <span class="text-xs text-muted">(${io.escHtml(s.code)})</span></div>
                    <button class="btn btn-danger btn-sm" data-del-sub="${io.escHtml(s.id)}">×</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
              <h4 style="margin:0;color:var(--primary-dark);">Ekstrakurikuler</h4>
              <div style="display:flex;gap:4px;flex-wrap:wrap;">
                <button class="btn btn-ghost btn-sm" id="adm-tpl-eks" title="Download Template Excel Ekskul">📄</button>
                <label class="btn btn-success btn-sm" style="cursor:pointer;" title="Upload Excel Ekskul">📥 Excel<input type="file" id="adm-imp-eks" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
                <button class="btn btn-outline btn-sm" id="adm-add-eks">+ Ekskul</button>
              </div>
            </div>
            <div class="form-stack">
              ${state.extracurriculars.map(function (e) {
                const coach = state.teachers.find(function (t) { return t.id === e.coachTeacherId; });
                return `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding:8px 10px;background:var(--surface-2);border-radius:8px;border:1px solid var(--border);">
                    <div><strong>${io.escHtml(e.name)}</strong><div class="text-xs text-muted">${io.escHtml(e.schedule)} • ${io.escHtml(coach ? coach.name : '-')}</div></div>
                    <button class="btn btn-danger btn-sm" data-del-eks="${io.escHtml(e.id)}">×</button>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    function openStudentModal(existing) {
      let photoUrl = existing ? existing.photo : '';
      app.openModal(existing ? 'Edit Data Siswa' : 'Tambah Siswa Baru', `
        <form id="stu-form" class="form-stack">
          <div class="form-grid">
            <div class="form-group"><label>Nama Lengkap *</label><input name="name" value="${io.escHtml(existing ? existing.name : '')}" required /></div>
            <div class="form-group"><label>NISN *</label><input name="nisn" value="${io.escHtml(existing ? existing.nisn : '')}" required /></div>
            <div class="form-group"><label>Kelas *</label>
              <select name="classId" required>
                ${state.classes.map(function (c) {
                  return `<option value="${io.escHtml(c.id)}" ${existing && existing.classId === c.id ? 'selected' : ''}>${io.escHtml(c.name)}</option>`;
                }).join('')}
              </select>
            </div>
            <div class="form-group"><label>Jenis Kelamin</label>
              <select name="gender"><option value="L" ${existing && existing.gender === 'L' ? 'selected' : ''}>Laki-laki</option><option value="P" ${existing && existing.gender === 'P' ? 'selected' : ''}>Perempuan</option></select>
            </div>
            <div class="form-group"><label>Nama Orang Tua / Wali</label><input name="parentName" value="${io.escHtml(existing ? existing.parentName : '')}" /></div>
            <div class="form-group"><label>No. HP Orang Tua</label><input name="parentPhone" value="${io.escHtml(existing ? existing.parentPhone : '')}" /></div>
          </div>
          <div class="form-group"><label>Alamat</label><input name="address" value="${io.escHtml(existing ? existing.address : '')}" /></div>
          <div class="form-group">
            <label>Ekstrakurikuler Diikuti</label>
            <div style="display:flex;flex-wrap:wrap;gap:8px;">
              ${state.extracurriculars.map(function (e) {
                const checked = existing && (existing.extracurricularIds || []).includes(e.id);
                return `<label style="font-size:.82rem;display:flex;align-items:center;gap:4px;"><input type="checkbox" name="ekskulIds" value="${io.escHtml(e.id)}" ${checked ? 'checked' : ''} style="width:auto;min-height:auto;" /> ${io.escHtml(e.name)}</label>`;
              }).join('')}
            </div>
          </div>
          <div class="form-group"><label>Foto Siswa</label><input type="file" id="stu-photo-file" accept="image/*" /></div>
          <button type="submit" class="btn btn-primary">Simpan Data Siswa</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('stu-photo-file').addEventListener('change', async function (e) {
          if (e.target.files[0]) {
            const res = await io.readAndCompressFile(e.target.files[0], 400, 0.8);
            photoUrl = res.dataUrl;
          }
        });
        document.getElementById('stu-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          const name = String(fd.get('name')).trim();
          const payload = {
            id: existing ? existing.id : db.uid('S'),
            nisn: String(fd.get('nisn')).trim(),
            nis: existing ? existing.nis : String(Date.now()).slice(-6),
            name: name,
            gender: fd.get('gender'),
            birthPlace: existing ? existing.birthPlace : 'Lamongan',
            birthDate: existing ? existing.birthDate : '2013-01-01',
            classId: fd.get('classId'),
            parentName: String(fd.get('parentName') || '').trim(),
            parentPhone: String(fd.get('parentPhone') || '').trim(),
            address: String(fd.get('address') || '').trim(),
            extracurricularIds: fd.getAll('ekskulIds'),
            photo: photoUrl || db.makeAvatarSvg(name.slice(0, 2).toUpperCase(), '#0d9488')
          };
          if (existing) {
            const idx = st.students.findIndex(function (x) { return x.id === existing.id; });
            if (idx >= 0) st.students[idx] = payload;
            const u = st.users.find(function (u) { return u.refId === existing.id; });
            if (u) u.name = name;
          } else {
            st.students.push(payload);
          }
          await db.saveState(st);
          app.closeModal();
          app.toast('Data siswa tersimpan.', 'success');
          render();
        });
      }, 30);
    }

    body.querySelector('#adm-add-student').addEventListener('click', function () { openStudentModal(null); });
    body.querySelector('#adm-tpl-student').addEventListener('click', function () {
      io.exportExcel('Template Siswa', ['nisn', 'name', 'class_name', 'gender', 'parent_name', 'parent_phone', 'address'], [
        ['0091234520', 'Ahmad Zaki', 'VII-A', 'L', 'Bpk. Ahmad', '085711112222', 'Desa Sungelebak'],
        ['0091234521', 'Fatimah Az-Zahra', 'VII-B', 'P', 'Ibu Aminah', '085733334444', 'Desa Karanggeneng']
      ], 'Template_Data_Siswa_MTsTQ');
    });
    body.querySelector('#adm-imp-student').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let added = 0;
        rows.forEach(function (r) {
          const name = String(r.name || r.nama || '').trim();
          const nisn = String(r.nisn || '').trim();
          if (!name) return;
          const clsName = String(r.class_name || r.kelas || '').trim();
          const cls = (clsName ? st.classes.find(function (c) { return c.name.toLowerCase() === clsName.toLowerCase(); }) : null) || st.classes[0];
          st.students.push({
            id: db.uid('S'),
            nisn: nisn || String(Date.now()).slice(-10),
            nis: nisn || String(Date.now()).slice(-6),
            name: name,
            gender: String(r.gender || r.jk || 'L').toUpperCase() === 'P' ? 'P' : 'L',
            birthPlace: 'Lamongan',
            birthDate: '2013-01-01',
            classId: cls ? cls.id : '',
            parentName: String(r.parent_name || r.orang_tua || '').trim(),
            parentPhone: String(r.parent_phone || r.hp_ortu || '').trim(),
            address: String(r.address || r.alamat || '').trim(),
            extracurricularIds: [],
            photo: db.makeAvatarSvg(name.slice(0, 2).toUpperCase(), '#0d9488')
          });
          added++;
        });
        await db.saveState(st);
        app.toast(added + ' data siswa berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelectorAll('[data-edit-stu]').forEach(function (b) {
      b.addEventListener('click', function () {
        const s = db.getState().students.find(function (x) { return x.id === b.getAttribute('data-edit-stu'); });
        if (s) openStudentModal(s);
      });
    });
    body.querySelectorAll('[data-del-stu]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Hapus siswa ini?')) return;
        const st = db.getState();
        st.students = st.students.filter(function (x) { return x.id !== b.getAttribute('data-del-stu'); });
        await db.saveState(st);
        render();
      });
    });

    body.querySelector('#adm-add-class').addEventListener('click', async function () {
      const name = prompt('Nama Kelas Baru (misal: VII-C atau IX-B):');
      if (!name) return;
      const room = prompt('Ruang / Gedung:', 'Gedung A') || '';
      const st = db.getState();
      st.classes.push({ id: db.uid('CLS'), name: name.trim(), level: name.split('-')[0] || 'VII', room: room });
      await db.saveState(st);
      render();
    });
    body.querySelector('#adm-tpl-cls').addEventListener('click', function () {
      io.exportExcel('Template Kelas', ['name', 'level', 'room'], [['VII-C', 'VII', 'Gedung A Lt. 2'], ['VIII-B', 'VIII', 'Gedung B Lt. 1']], 'Template_Kelas_MTsTQ');
    });
    body.querySelector('#adm-imp-cls').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let added = 0;
        rows.forEach(function (r) {
          const name = String(r.name || r.kelas || '').trim();
          if (!name) return;
          st.classes.push({ id: db.uid('CLS'), name: name, level: String(r.level || name.split('-')[0] || 'VII').trim(), room: String(r.room || r.ruang || '').trim() });
          added++;
        });
        await db.saveState(st);
        app.toast(added + ' kelas berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelectorAll('[data-del-cls]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Hapus kelas ini?')) return;
        const st = db.getState();
        st.classes = st.classes.filter(function (c) { return c.id !== b.getAttribute('data-del-cls'); });
        await db.saveState(st);
        render();
      });
    });

    body.querySelector('#adm-add-sub').addEventListener('click', async function () {
      const name = prompt('Nama Mata Pelajaran:');
      if (!name) return;
      const code = prompt('Kode Singkat Mapel (misal: SKI, BING):', name.slice(0, 3).toUpperCase()) || 'MPL';
      const st = db.getState();
      st.subjects.push({ id: db.uid('SUB'), name: name.trim(), code: code.trim().toUpperCase() });
      await db.saveState(st);
      render();
    });
    body.querySelector('#adm-tpl-sub').addEventListener('click', function () {
      io.exportExcel('Template Mapel', ['code', 'name'], [['SKI', 'Sejarah Kebudayaan Islam'], ['PJOK', 'Pendidikan Jasmani & Olahraga']], 'Template_Mata_Pelajaran_MTsTQ');
    });
    body.querySelector('#adm-imp-sub').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let added = 0;
        rows.forEach(function (r) {
          const name = String(r.name || r.mapel || r.mata_pelajaran || '').trim();
          if (!name) return;
          const code = String(r.code || r.kode || name.slice(0, 3)).trim().toUpperCase();
          st.subjects.push({ id: db.uid('SUB'), code: code, name: name });
          added++;
        });
        await db.saveState(st);
        app.toast(added + ' mata pelajaran berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelectorAll('[data-del-sub]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const st = db.getState();
        st.subjects = st.subjects.filter(function (s) { return s.id !== b.getAttribute('data-del-sub'); });
        await db.saveState(st);
        render();
      });
    });

    body.querySelector('#adm-add-eks').addEventListener('click', function () {
      app.openModal('Tambah Ekstrakurikuler', `
        <form id="eks-form" class="form-stack">
          <div class="form-group"><label>Nama Ekstrakurikuler *</label><input name="name" required /></div>
          <div class="form-group"><label>Jadwal Latihan *</label><input name="schedule" placeholder="Contoh: Sabtu, 14.00 WIB" required /></div>
          <div class="form-group"><label>Guru Pembina</label>
            <select name="coachTeacherId">${state.teachers.map(function (t) { return `<option value="${io.escHtml(t.id)}">${io.escHtml(t.name)}</option>`; }).join('')}</select>
          </div>
          <div class="form-group"><label>Deskripsi</label><textarea name="description"></textarea></div>
          <button type="submit" class="btn btn-primary">Simpan Ekskul</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('eks-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          st.extracurriculars.push({
            id: db.uid('EKS'),
            name: String(fd.get('name')).trim(),
            schedule: String(fd.get('schedule')).trim(),
            coachTeacherId: fd.get('coachTeacherId'),
            description: String(fd.get('description')).trim()
          });
          await db.saveState(st);
          app.closeModal();
          render();
        });
      }, 30);
    });
    body.querySelector('#adm-tpl-eks').addEventListener('click', function () {
      io.exportExcel('Template Ekskul', ['name', 'schedule', 'description'], [['Kaligrafi', 'Sabtu, 15.00 WIB', 'Seni menulis huruf Arab'], ['Futsal', 'Minggu, 08.00 WIB', 'Latihan olahraga futsal']], 'Template_Ekstrakurikuler_MTsTQ');
    });
    body.querySelector('#adm-imp-eks').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let added = 0;
        rows.forEach(function (r) {
          const name = String(r.name || r.nama || '').trim();
          if (!name) return;
          st.extracurriculars.push({
            id: db.uid('EKS'),
            name: name,
            schedule: String(r.schedule || r.jadwal || '-').trim(),
            coachTeacherId: (st.teachers[0] && st.teachers[0].id) || '',
            description: String(r.description || r.deskripsi || '').trim()
          });
          added++;
        });
        await db.saveState(st);
        app.toast(added + ' ekstrakurikuler berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelectorAll('[data-del-eks]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const st = db.getState();
        st.extracurriculars = st.extracurriculars.filter(function (e) { return e.id !== b.getAttribute('data-del-eks'); });
        await db.saveState(st);
        render();
      });
    });
  }

  function renderAccountsAdmin(body, state) {
    const { db, io, app } = h();

    body.innerHTML = `
      <div class="form-stack">
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Import Data Login Massal (Excel / Google Sheets)</h3>
          <p class="text-sm text-muted">Admin dapat mengunggah data login Guru dan Siswa secara massal melalui file Excel (<code>.xlsx/.csv</code>) atau tautan/paste Google Sheets. Kolom template: <code>role</code> (student/teacher/admin), <code>username</code>, <code>password</code>, <code>name</code>, <code>nisn_or_nip</code>, <code>class_name</code>.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
            <button class="btn btn-outline btn-sm" id="adm-dl-acc-tpl">📥 Download Template Excel Akun</button>
          </div>
          <div class="grid-2">
            <div class="upload-box">
              <strong class="text-sm">1. Upload File Excel (.xlsx / .csv)</strong>
              <input type="file" id="adm-acc-file" accept=".xlsx,.xls,.csv" class="mt-1" />
            </div>
            <div class="upload-box">
              <strong class="text-sm">2. Import dari Link Google Sheets</strong>
              <div style="display:flex;gap:6px;margin-top:6px;">
                <input type="url" id="adm-acc-gs-url" placeholder="https://docs.google.com/spreadsheets/d/..." style="flex:1;padding:7px 10px;border:1px solid var(--border);border-radius:7px;" />
                <button class="btn btn-primary btn-sm" id="adm-acc-gs-btn">Impor</button>
              </div>
            </div>
          </div>
          <div class="mt-2">
            <label class="text-xs" style="font-weight:700;">Atau Paste Langsung Baris dari Google Sheets / Excel:</label>
            <div style="display:flex;gap:8px;margin-top:4px;flex-wrap:wrap;">
              <textarea id="adm-acc-paste" placeholder="role&#9;username&#9;password&#9;name&#9;nisn_or_nip&#9;class_name&#10;student&#9;0091234599&#9;123456&#9;Budi Santoso&#9;0091234599&#9;VII-A" style="flex:1;min-height:70px;padding:8px;border:1px solid var(--border);border-radius:8px;"></textarea>
              <button class="btn btn-outline btn-sm" id="adm-acc-paste-btn" style="align-self:flex-start;">Proses Paste</button>
            </div>
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <h3 style="margin:0;color:var(--primary-dark);">Daftar Akun Login (${state.users.length})</h3>
            <button class="btn btn-primary btn-sm" id="adm-add-user">+ Buat Akun Manual</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Username</th><th>Nama Pemilik</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.users.map(function (u) {
                  return `
                    <tr>
                      <td><strong>${io.escHtml(u.username)}</strong></td>
                      <td>${io.escHtml(u.name)}</td>
                      <td><span class="badge ${u.role === 'admin' ? 'badge-danger' : (u.role === 'teacher' ? 'badge-accent' : 'badge-primary')}">${io.escHtml(u.role.toUpperCase())}</span></td>
                      <td><span class="badge ${u.active !== false ? 'badge-success' : 'badge-warning'}">${u.active !== false ? 'Aktif' : 'Nonaktif'}</span></td>
                      <td>
                        <button class="btn btn-ghost btn-sm" data-reset-pw="${io.escHtml(u.id)}">Reset PW</button>
                        <button class="btn btn-outline btn-sm" data-toggle-user="${io.escHtml(u.id)}">${u.active !== false ? 'Nonaktifkan' : 'Aktifkan'}</button>
                        ${u.role !== 'admin' ? `<button class="btn btn-danger btn-sm" data-del-user="${io.escHtml(u.id)}">Hapus</button>` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    async function processImportedAccounts(rows) {
      if (!rows || !rows.length) {
        app.toast('Tidak ada baris data yang terbaca.', 'warning');
        return;
      }
      const st = db.getState();
      let added = 0;
      let updated = 0;
      rows.forEach(function (r) {
        const username = String(r.username || r.nisn_or_nip || '').trim();
        const roleRaw = String(r.role || 'student').trim().toLowerCase();
        const role = (roleRaw === 'guru' || roleRaw === 'teacher') ? 'teacher' : (roleRaw === 'admin' ? 'admin' : 'student');
        const name = String(r.name || r.nama || username).trim();
        const pw = String(r.password || '123456').trim();
        if (!username) return;

        let refId = '';
        if (role === 'student') {
          const nisn = String(r.nisn_or_nip || username).trim();
          let stu = st.students.find(function (s) { return s.nisn === nisn || s.name.toLowerCase() === name.toLowerCase(); });
          if (!stu) {
            const cls = st.classes.find(function (c) { return c.name.toLowerCase() === String(r.class_name || '').toLowerCase(); }) || st.classes[0];
            stu = {
              id: db.uid('S'),
              nisn: nisn,
              nis: nisn,
              name: name,
              gender: 'L',
              birthPlace: 'Lamongan',
              birthDate: '2013-01-01',
              classId: cls ? cls.id : '',
              parentName: '',
              parentPhone: '',
              address: '',
              extracurricularIds: [],
              photo: db.makeAvatarSvg(name.slice(0, 2).toUpperCase(), '#0d9488')
            };
            st.students.push(stu);
          }
          refId = stu.id;
        } else if (role === 'teacher') {
          const nip = String(r.nisn_or_nip || '').trim();
          let tch = st.teachers.find(function (t) { return (nip && t.nip === nip) || t.name.toLowerCase() === name.toLowerCase(); });
          if (!tch) {
            tch = {
              id: db.uid('T'),
              nip: nip,
              name: name,
              position: 'Guru Mapel',
              isWaliKelas: false,
              waliKelasId: '',
              subjectIds: [],
              phone: '',
              email: '',
              education: '',
              bio: '',
              photo: db.makeAvatarSvg(name.slice(0, 2).toUpperCase(), '#0f5132')
            };
            st.teachers.push(tch);
          }
          refId = tch.id;
        }

        const existingUser = st.users.find(function (u) { return u.username.toLowerCase() === username.toLowerCase(); });
        if (existingUser) {
          existingUser.name = name;
          existingUser.role = role;
          existingUser.passwordHash = db.hashPassword(pw);
          if (refId) existingUser.refId = refId;
          updated++;
        } else {
          st.users.push({
            id: db.uid('U'),
            username: username,
            passwordHash: db.hashPassword(pw),
            role: role,
            name: name,
            refId: refId,
            active: true,
            createdAt: new Date().toISOString().slice(0, 10)
          });
          added++;
        }
      });
      await db.saveState(st);
      app.toast('Import selesai: ' + added + ' akun baru, ' + updated + ' diperbarui.', 'success');
      render();
    }

    body.querySelector('#adm-dl-acc-tpl').addEventListener('click', function () {
      io.exportExcel(
        'Template Akun',
        ['role', 'username', 'password', 'name', 'nisn_or_nip', 'class_name'],
        [
          ['student', '0091234510', 'siswa123', 'Contoh Siswa Baru', '0091234510', 'VII-A'],
          ['teacher', 'guru_baru', 'guru123', 'Bpk. Contoh Guru, S.Pd', '198801012015011001', '']
        ],
        'Template_Akun_Login_MTsTQ'
      );
    });

    body.querySelector('#adm-acc-file').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const objs = await io.parseSpreadsheetFile(f);
        await processImportedAccounts(objs);
      } catch (err) {
        app.toast(err.message, 'error');
      }
    });

    body.querySelector('#adm-acc-gs-btn').addEventListener('click', async function () {
      try {
        const url = body.querySelector('#adm-acc-gs-url').value;
        const objs = await io.importFromGoogleSheetsUrl(url);
        await processImportedAccounts(objs);
      } catch (err) {
        app.toast(err.message, 'error');
      }
    });

    body.querySelector('#adm-acc-paste-btn').addEventListener('click', async function () {
      const txt = body.querySelector('#adm-acc-paste').value;
      const objs = io.importFromPastedSheet(txt);
      await processImportedAccounts(objs);
    });

    body.querySelector('#adm-add-user').addEventListener('click', function () {
      app.openModal('Buat Akun Login Baru', `
        <form id="user-add-form" class="form-stack">
          <div class="form-group"><label>Peran Akun</label>
            <select name="role" id="new-user-role">
              <option value="student">Siswa</option>
              <option value="teacher">Guru / Wali Kelas</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div class="form-group"><label>Hubungkan ke Data Guru/Siswa (Opsional)</label>
            <select name="refId">
              <option value="">-- Buat otomatis / Tanpa tautan --</option>
              ${state.students.map(function (s) { return `<option value="${io.escHtml(s.id)}">Siswa: ${io.escHtml(s.name)} (${io.escHtml(s.nisn)})</option>`; }).join('')}
              ${state.teachers.map(function (t) { return `<option value="${io.escHtml(t.id)}">Guru: ${io.escHtml(t.name)}</option>`; }).join('')}
            </select>
          </div>
          <div class="form-group"><label>Nama Lengkap *</label><input name="name" required /></div>
          <div class="form-group"><label>Username / NISN *</label><input name="username" required /></div>
          <div class="form-group"><label>Password *</label><input name="password" value="123456" required /></div>
          <button type="submit" class="btn btn-primary">Simpan Akun</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('user-add-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          const uname = String(fd.get('username')).trim();
          if (st.users.some(function (u) { return u.username.toLowerCase() === uname.toLowerCase(); })) {
            app.toast('Username sudah digunakan!', 'error');
            return;
          }
          st.users.push({
            id: db.uid('U'),
            username: uname,
            passwordHash: db.hashPassword(fd.get('password')),
            role: fd.get('role'),
            name: String(fd.get('name')).trim(),
            refId: fd.get('refId') || '',
            active: true,
            createdAt: new Date().toISOString().slice(0, 10)
          });
          await db.saveState(st);
          app.closeModal();
          app.toast('Akun login berhasil dibuat.', 'success');
          render();
        });
      }, 30);
    });

    body.querySelectorAll('[data-reset-pw]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const newPw = prompt('Masukkan password baru untuk akun ini:', '123456');
        if (!newPw) return;
        const st = db.getState();
        const u = st.users.find(function (x) { return x.id === b.getAttribute('data-reset-pw'); });
        if (u) {
          u.passwordHash = db.hashPassword(newPw);
          await db.saveState(st);
          app.toast('Password ' + u.username + ' berhasil direset.', 'success');
        }
      });
    });

    body.querySelectorAll('[data-toggle-user]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const st = db.getState();
        const u = st.users.find(function (x) { return x.id === b.getAttribute('data-toggle-user'); });
        if (u) {
          u.active = u.active === false;
          await db.saveState(st);
          render();
        }
      });
    });

    body.querySelectorAll('[data-del-user]').forEach(function (b) {
      b.addEventListener('click', async function () {
        if (!confirm('Hapus akun login ini?')) return;
        const st = db.getState();
        st.users = st.users.filter(function (x) { return x.id !== b.getAttribute('data-del-user'); });
        await db.saveState(st);
        render();
      });
    });
  }

  function renderFeesAdmin(body, state) {
    const { db, io, app } = h();
    body.innerHTML = `
      <div class="form-stack">
        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Unggah Informasi Biaya Siswa (Excel / Google Sheets)</h3>
          <p class="text-sm text-muted">Setiap siswa hanya akan melihat rincian tagihan miliknya sendiri saat login. Gunakan kolom template: <code>nisn_or_username, title, category, amount, paid_amount, status, due_date, notes</code>.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
            <button class="btn btn-outline btn-sm" id="adm-dl-fee-tpl">📥 Download Template Excel Biaya</button>
            <button class="btn btn-primary btn-sm" id="adm-add-fee">+ Tambah Tagihan Manual</button>
          </div>
          <div class="grid-2">
            <div class="upload-box">
              <strong class="text-sm">Upload File Excel / CSV Biaya</strong>
              <input type="file" id="adm-fee-file" accept=".xlsx,.xls,.csv" class="mt-1" />
            </div>
            <div class="upload-box">
              <strong class="text-sm">Import Link Google Sheets Biaya</strong>
              <div style="display:flex;gap:6px;margin-top:6px;">
                <input type="url" id="adm-fee-gs-url" placeholder="https://docs.google.com/spreadsheets/d/..." style="flex:1;padding:7px 10px;border:1px solid var(--border);border-radius:7px;" />
                <button class="btn btn-primary btn-sm" id="adm-fee-gs-btn">Impor</button>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 style="margin-top:0;color:var(--primary-dark);">Daftar Tagihan Biaya Siswa (${state.fees.length})</h3>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Siswa</th><th>Nama Tagihan</th><th>Nominal</th><th>Terbayar</th><th>Status</th><th>Jatuh Tempo</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.fees.map(function (f) {
                  const stu = state.students.find(function (s) { return s.id === f.studentId; });
                  return `
                    <tr>
                      <td><strong>${io.escHtml(stu ? stu.name : f.studentId)}</strong><div class="text-xs text-muted">${io.escHtml(stu ? stu.nisn : '')}</div></td>
                      <td>${io.escHtml(f.title)}<div class="text-xs text-muted">${io.escHtml(f.notes || '')}</div></td>
                      <td>${io.formatCurrency(f.amount)}</td>
                      <td>${io.formatCurrency(f.paidAmount)}</td>
                      <td><span class="badge ${f.status === 'Lunas' ? 'badge-success' : (f.status === 'Cicilan' ? 'badge-warning' : 'badge-danger')}">${io.escHtml(f.status)}</span></td>
                      <td>${io.formatDate(f.dueDate)}</td>
                      <td>
                        <button class="btn btn-ghost btn-sm" data-mark-paid="${io.escHtml(f.id)}">Lunaskan</button>
                        <button class="btn btn-danger btn-sm" data-del-fee="${io.escHtml(f.id)}">Hapus</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    async function importFees(rows) {
      const st = db.getState();
      let count = 0;
      rows.forEach(function (r) {
        const key = String(r.nisn_or_username || r.nisn || r.username || '').trim();
        if (!key) return;
        const userMatch = st.users.find(function (u) { return u.username === key; });
        const stu = st.students.find(function (s) {
          return s.nisn === key || (userMatch && userMatch.refId === s.id);
        });
        if (!stu) return;
        const amt = Number(r.amount || r.nominal || 0);
        const paid = Number(r.paid_amount || r.terbayar || 0);
        st.fees.push({
          id: db.uid('FEE'),
          studentId: stu.id,
          title: String(r.title || r.tagihan || 'Biaya Sekolah').trim(),
          category: String(r.category || 'Umum').trim(),
          amount: amt,
          paidAmount: paid,
          status: String(r.status || (paid >= amt ? 'Lunas' : (paid > 0 ? 'Cicilan' : 'Belum Lunas'))).trim(),
          dueDate: String(r.due_date || new Date().toISOString().slice(0, 10)).trim(),
          notes: String(r.notes || '').trim()
        });
        count++;
      });
      await db.saveState(st);
      app.toast(count + ' data biaya siswa berhasil diimpor.', 'success');
      render();
    }

    body.querySelector('#adm-dl-fee-tpl').addEventListener('click', function () {
      io.exportExcel(
        'Template Biaya',
        ['nisn_or_username', 'title', 'category', 'amount', 'paid_amount', 'status', 'due_date', 'notes'],
        [
          ['0091234501', 'SPP Januari 2027', 'SPP', 125000, 0, 'Belum Lunas', '2027-01-10', 'Pembayaran ke bendahara'],
          ['0091234502', 'SPP Januari 2027', 'SPP', 125000, 125000, 'Lunas', '2027-01-10', 'Sudah lunas']
        ],
        'Template_Biaya_Siswa_MTsTQ'
      );
    });

    body.querySelector('#adm-fee-file').addEventListener('change', async function (e) {
      if (!e.target.files[0]) return;
      try {
        const rows = await io.parseSpreadsheetFile(e.target.files[0]);
        await importFees(rows);
      } catch (err) { app.toast(err.message, 'error'); }
    });

    body.querySelector('#adm-fee-gs-btn').addEventListener('click', async function () {
      try {
        const rows = await io.importFromGoogleSheetsUrl(body.querySelector('#adm-fee-gs-url').value);
        await importFees(rows);
      } catch (err) { app.toast(err.message, 'error'); }
    });

    body.querySelector('#adm-add-fee').addEventListener('click', function () {
      app.openModal('Tambah Tagihan Biaya Siswa', `
        <form id="fee-add-form" class="form-stack">
          <div class="form-group"><label>Pilih Siswa *</label>
            <select name="studentId" required>
              ${state.students.map(function (s) { return `<option value="${io.escHtml(s.id)}">${io.escHtml(s.name)} (${io.escHtml(s.nisn)})</option>`; }).join('')}
            </select>
          </div>
          <div class="form-group"><label>Judul Tagihan *</label><input name="title" placeholder="Contoh: SPP Januari 2027" required /></div>
          <div class="form-grid">
            <div class="form-group"><label>Kategori</label><input name="category" value="SPP" /></div>
            <div class="form-group"><label>Nominal (Rp) *</label><input type="number" name="amount" value="125000" required /></div>
            <div class="form-group"><label>Sudah Dibayar (Rp)</label><input type="number" name="paidAmount" value="0" /></div>
            <div class="form-group"><label>Jatuh Tempo</label><input type="date" name="dueDate" value="${new Date().toISOString().slice(0, 10)}" /></div>
          </div>
          <div class="form-group"><label>Catatan</label><input name="notes" /></div>
          <button type="submit" class="btn btn-primary">Simpan Tagihan</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('fee-add-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amt = Number(fd.get('amount')) || 0;
          const paid = Number(fd.get('paidAmount')) || 0;
          const st = db.getState();
          st.fees.push({
            id: db.uid('FEE'),
            studentId: fd.get('studentId'),
            title: String(fd.get('title')).trim(),
            category: String(fd.get('category')).trim(),
            amount: amt,
            paidAmount: paid,
            status: paid >= amt ? 'Lunas' : (paid > 0 ? 'Cicilan' : 'Belum Lunas'),
            dueDate: fd.get('dueDate'),
            notes: String(fd.get('notes') || '').trim()
          });
          await db.saveState(st);
          app.closeModal();
          app.toast('Tagihan ditambahkan.', 'success');
          render();
        });
      }, 30);
    });

    body.querySelectorAll('[data-mark-paid]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const st = db.getState();
        const f = st.fees.find(function (x) { return x.id === b.getAttribute('data-mark-paid'); });
        if (f) {
          f.paidAmount = f.amount;
          f.status = 'Lunas';
          await db.saveState(st);
          render();
        }
      });
    });
    body.querySelectorAll('[data-del-fee]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const st = db.getState();
        st.fees = st.fees.filter(function (x) { return x.id !== b.getAttribute('data-del-fee'); });
        await db.saveState(st);
        render();
      });
    });
  }

  let attFilterClass = '';
  let attFilterDate = new Date().toISOString().slice(0, 10);

  function renderAttendanceAdmin(body, state) {
    const { db, io, app } = h();
    if (!attFilterClass && state.classes[0]) attFilterClass = state.classes[0].id;
    const classStudents = state.students.filter(function (s) { return s.classId === attFilterClass; });

    body.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;color:var(--primary-dark);">Edit Data Absensi Siswa (Otoritas Admin)</h3>
            <div class="text-xs text-muted">Admin dapat meninjau dan mengoreksi absensi yang diinput oleh Wali Kelas.</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="adm-att-cls" style="padding:8px;border:1px solid var(--border);border-radius:8px;">
              ${state.classes.map(function (c) { return `<option value="${io.escHtml(c.id)}" ${c.id === attFilterClass ? 'selected' : ''}>${io.escHtml(c.name)}</option>`; }).join('')}
            </select>
            <input type="date" id="adm-att-date" value="${io.escHtml(attFilterDate)}" style="padding:8px;border:1px solid var(--border);border-radius:8px;" />
            <button class="btn btn-success btn-sm" id="adm-att-exp-xlsx">📥 Ekspor Excel</button>
          </div>
        </div>

        <form id="adm-att-form">
          <div class="table-wrap">
            <table>
              <thead><tr><th>NISN</th><th>Nama Siswa</th><th>Status Kehadiran</th><th>Catatan</th></tr></thead>
              <tbody>
                ${classStudents.length ? classStudents.map(function (s) {
                  const rec = state.attendance.find(function (a) { return a.date === attFilterDate && a.studentId === s.id; });
                  const curStatus = rec ? rec.status : 'Hadir';
                  const curNote = rec ? rec.note : '';
                  return `
                    <tr>
                      <td>${io.escHtml(s.nisn)}</td>
                      <td><strong>${io.escHtml(s.name)}</strong></td>
                      <td>
                        <select name="status_${io.escHtml(s.id)}" style="padding:6px;border-radius:7px;border:1px solid var(--border);">
                          ${['Hadir', 'Sakit', 'Izin', 'Alpa'].map(function (opt) {
                            return `<option value="${opt}" ${curStatus === opt ? 'selected' : ''}>${opt}</option>`;
                          }).join('')}
                        </select>
                      </td>
                      <td><input type="text" name="note_${io.escHtml(s.id)}" value="${io.escHtml(curNote)}" placeholder="Keterangan..." style="width:100%;padding:6px 8px;border:1px solid var(--border);border-radius:7px;" /></td>
                    </tr>
                  `;
                }).join('') : '<tr><td colspan="4" class="text-muted text-center">Belum ada siswa di kelas ini.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${classStudents.length ? '<button type="submit" class="btn btn-primary mt-2">💾 Simpan Perubahan Absensi</button>' : ''}
        </form>
      </div>
    `;

    body.querySelector('#adm-att-cls').addEventListener('change', function (e) { attFilterClass = e.target.value; render(); });
    body.querySelector('#adm-att-date').addEventListener('change', function (e) { attFilterDate = e.target.value; render(); });
    body.querySelector('#adm-att-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      classStudents.forEach(function (s) {
        const status = fd.get('status_' + s.id);
        const note = String(fd.get('note_' + s.id) || '').trim();
        const existing = st.attendance.find(function (a) { return a.date === attFilterDate && a.studentId === s.id; });
        if (existing) {
          existing.status = status;
          existing.note = note;
          existing.updatedBy = 'ADMIN';
        } else {
          st.attendance.push({
            id: db.uid('ATT'),
            date: attFilterDate,
            classId: attFilterClass,
            studentId: s.id,
            status: status,
            note: note,
            updatedBy: 'ADMIN'
          });
        }
      });
      await db.saveState(st);
      app.toast('Perubahan absensi oleh Admin berhasil disimpan!', 'success');
      render();
    });

    body.querySelector('#adm-att-exp-xlsx').addEventListener('click', function () {
      const rows = state.attendance.filter(function (a) { return a.classId === attFilterClass; }).map(function (a) {
        const stu = state.students.find(function (s) { return s.id === a.studentId; });
        return [a.date, stu ? stu.nisn : '-', stu ? stu.name : '-', a.status, a.note || '-'];
      });
      io.exportExcel('Absensi', ['Tanggal', 'NISN', 'Nama Siswa', 'Status', 'Catatan'], rows, 'Rekap_Absensi_MTsTQ');
    });
  }

  function renderDatabaseAdmin(body, state) {
    const { db, io, app } = h();
    const sync = state.meta.cloudSync || {};

    body.innerHTML = `
      <div class="form-stack">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
            <h3 style="margin:0;color:var(--primary-dark);">Kalender &amp; Agenda Akademik</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-outline btn-sm" id="adm-tpl-cal">📄 Template</button>
              <label class="btn btn-success btn-sm" style="cursor:pointer;">📥 Excel<input type="file" id="adm-imp-cal" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
              <button class="btn btn-primary btn-sm" id="adm-add-cal">+ Tambah Agenda</button>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Tanggal</th><th>Agenda</th><th>Kategori</th><th>Aksi</th></tr></thead>
              <tbody>
                ${state.calendar.map(function (c) {
                  return `<tr><td>${io.formatDate(c.date)}</td><td><strong>${io.escHtml(c.title)}</strong></td><td>${io.escHtml(c.category)}</td><td><button class="btn btn-danger btn-sm" data-del-cal="${io.escHtml(c.id)}">Hapus</button></td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2">
          <div class="card form-stack">
            <h3 style="margin:0;color:var(--primary-dark);">Backup &amp; Restore Database Lokal (IndexedDB)</h3>
            <p class="text-sm text-muted">Semua data sekolah, akun, absensi, biaya, nilai, dan dokumen PPDB tersimpan di IndexedDB perangkat. Lakukan backup berkala ke file <code>.json</code> untuk keamanan ganda.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm" id="adm-db-backup">💾 Download Backup (.JSON)</button>
              <button class="btn btn-success btn-sm" id="adm-db-github">🌐 Ekspor Data GitHub (school-data.json)</button>
              <label class="btn btn-outline btn-sm" style="cursor:pointer;">
                📂 Restore dari Backup
                <input type="file" id="adm-db-restore" accept=".json" style="display:none;" />
              </label>
              <button class="btn btn-danger btn-sm" id="adm-db-reset">🔄 Reset Data Awal</button>
            </div>
            <div class="text-xs text-muted">Tip Publish GitHub: Klik <strong>Ekspor Data GitHub</strong> lalu taruh file <code>school-data.json</code> ke dalam folder <code>data/</code> di repositori GitHub Anda agar seluruh pengunjung &amp; aplikasi Android otomatis melihat perubahan foto, background, dan data Excel terbaru.</div>
          </div>

          <form id="adm-sync-form" class="card form-stack">
            <h3 style="margin:0;color:var(--primary-dark);">🔄 Sinkronisasi Real-Time Antar Perangkat</h3>
            <p class="text-xs text-muted" style="margin:0;">Website ini sudah terhubung otomatis ke <strong>Firebase Realtime Database MTs Tanwirul Qulub</strong> (<code>mtstanwir-default-rtdb.firebaseio.com</code>), sehingga setiap pengunjung dari HP mana pun langsung terhubung &amp; memicu notifikasi Admin secara real-time tanpa perlu membagikan file konfigurasi.</p>
            <div class="form-grid">
              <div class="form-group"><label>Aktifkan Real-Time Sync</label>
                <select name="enabled"><option value="0" ${!sync.enabled ? 'selected' : ''}>Tidak (Lokal Perangkat)</option><option value="1" ${sync.enabled ? 'selected' : ''}>Ya, Aktifkan Real-Time</option></select>
              </div>
              <div class="form-group"><label>Server Database Cloud</label>
                <select name="provider">
                  <option value="firebase" ${sync.provider === 'firebase' ? 'selected' : ''}>Firebase Realtime DB (Tercepat / SSE)</option>
                  <option value="gas" ${sync.provider === 'gas' ? 'selected' : ''}>Google Apps Script (Google Sheets)</option>
                  <option value="supabase" ${sync.provider === 'supabase' ? 'selected' : ''}>Supabase REST API</option>
                </select>
              </div>
              <div class="form-group full"><label>URL Database / Endpoint</label><input name="endpointUrl" value="${io.escHtml(sync.endpointUrl || '')}" placeholder="Contoh Firebase: https://namaprojek-default-rtdb.firebaseio.com" /></div>
              <div class="form-group full"><label>Secret / API Key (Opsional untuk Firebase, wajib untuk Supabase)</label><input name="apiKey" value="${io.escHtml(sync.apiKey || '')}" /></div>
            </div>
            <label style="display:flex;align-items:center;gap:8px;font-size:.85rem;"><input type="checkbox" name="autoSync" ${sync.autoSync !== false ? 'checked' : ''} style="width:auto;min-height:auto;" /> Sinkron otomatis setiap ada pendaftaran PPDB / perubahan data</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary btn-sm">💾 Simpan &amp; Aktifkan Real-Time</button>
              <button type="button" class="btn btn-outline btn-sm" id="adm-sync-push">⬆ Push Sekarang</button>
              <button type="button" class="btn btn-outline btn-sm" id="adm-sync-pull">⬇ Pull Sekarang</button>
              <button type="button" class="btn btn-accent btn-sm" id="adm-notif-perm">🔔 Aktifkan Notifikasi HP/Browser</button>
              <button type="button" class="btn btn-ghost btn-sm" id="adm-copy-gas">📋 Salin Script GAS</button>
            </div>
            ${sync.lastSyncAt ? `<div class="text-xs text-muted">Terakhir sinkron: ${io.formatDate(sync.lastSyncAt)}</div>` : ''}
            <div class="alert alert-info" style="font-size:.78rem;">
              <strong>Status Koneksi Otomatis:</strong><br>
              • <strong>Firebase Realtime Database (Aktif Bawaan):</strong> Semua pengunjung &amp; HP yang membuka website ini otomatis tersinkron ke <code>https://mtstanwir-default-rtdb.firebaseio.com</code> termasuk berkas dokumen PPDB tanpa perlu membagi konfigurasi.<br>
              • <strong>Catatan Rules Firebase:</strong> Jika Anda memilih <em>Start in test mode</em> saat membuat database, pastikan masa berlaku Rules di <em>Firebase Console → Realtime Database → Rules</em> belum kedaluwarsa (perpanjang/atur <code>.read</code> dan <code>.write</code> sesuai kebutuhan sekolah).
            </div>
          </form>
        </div>
      </div>
    `;

    body.querySelector('#adm-add-cal').addEventListener('click', async function () {
      const title = prompt('Nama Agenda:');
      if (!title) return;
      const date = prompt('Tanggal (YYYY-MM-DD):', new Date().toISOString().slice(0, 10)) || new Date().toISOString().slice(0, 10);
      const category = prompt('Kategori (Akademik/PPDB/Keagamaan):', 'Akademik') || 'Akademik';
      const st = db.getState();
      st.calendar.push({ id: db.uid('CAL'), title: title.trim(), date: date.trim(), category: category.trim() });
      await db.saveState(st);
      render();
    });
    body.querySelector('#adm-tpl-cal').addEventListener('click', function () {
      io.exportExcel('Template Agenda', ['date', 'title', 'category'], [['2027-03-10', 'Ujian Tengah Semester Genap', 'Akademik']], 'Template_Agenda_MTsTQ');
    });
    body.querySelector('#adm-imp-cal').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let added = 0;
        rows.forEach(function (r) {
          const title = String(r.title || r.agenda || '').trim();
          if (!title) return;
          st.calendar.push({
            id: db.uid('CAL'),
            date: String(r.date || r.tanggal || new Date().toISOString().slice(0, 10)).trim(),
            title: title,
            category: String(r.category || r.kategori || 'Akademik').trim()
          });
          added++;
        });
        await db.saveState(st);
        app.toast(added + ' agenda berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelectorAll('[data-del-cal]').forEach(function (b) {
      b.addEventListener('click', async function () {
        const st = db.getState();
        st.calendar = st.calendar.filter(function (c) { return c.id !== b.getAttribute('data-del-cal'); });
        await db.saveState(st);
        render();
      });
    });

    body.querySelector('#adm-db-backup').addEventListener('click', async function () {
      const bundle = await db.exportFullBackup();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      io.downloadBlob(blob, 'Backup_Database_MTs_Tanwirul_Qulub_' + new Date().toISOString().slice(0, 10) + '.json');
      app.toast('Backup database berhasil diunduh.', 'success');
    });

    body.querySelector('#adm-db-github').addEventListener('click', async function () {
      const bundle = await db.exportFullBackup();
      const blob = new Blob([JSON.stringify(bundle)], { type: 'application/json' });
      io.downloadBlob(blob, 'school-data.json');
      app.toast('File school-data.json diunduh! Upload ke folder data/school-data.json di GitHub.', 'success');
    });

    body.querySelector('#adm-db-restore').addEventListener('change', function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = async function (ev) {
        try {
          const bundle = JSON.parse(ev.target.result);
          await db.restoreFullBackup(bundle);
          app.syncChrome();
          app.toast('Database berhasil di-restore!', 'success');
          render();
        } catch (err) { app.toast(err.message, 'error'); }
      };
      r.readAsText(f, 'UTF-8');
    });

    body.querySelector('#adm-db-reset').addEventListener('click', async function () {
      if (!confirm('Reset seluruh database ke data awal? Semua perubahan yang belum dibackup akan hilang.')) return;
      await db.resetToSeed();
      app.toast('Database direset ke kondisi awal. Silakan login kembali.', 'warning');
      app.navigate('home');
    });

    body.querySelector('#adm-sync-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      st.meta.cloudSync = {
        enabled: fd.get('enabled') === '1',
        provider: fd.get('provider'),
        endpointUrl: String(fd.get('endpointUrl') || '').trim(),
        apiKey: String(fd.get('apiKey') || '').trim(),
        autoSync: fd.get('autoSync') === 'on',
        lastSyncAt: sync.lastSyncAt || ''
      };
      await db.saveState(st, { skipCloud: true });
      db.startRealtimeSync();
      if (st.meta.cloudSync.enabled && st.meta.cloudSync.endpointUrl) {
        try {
          await db.syncToCloud();
          app.toast('Real-Time Sync aktif & database awal berhasil dikirim ke Cloud!', 'success');
        } catch (err) {
          app.toast('Config disimpan, namun gagal push awal: ' + err.message, 'warning');
        }
      } else {
        app.toast('Konfigurasi sinkronisasi cloud disimpan.', 'success');
      }
      render();
    });

    body.querySelector('#adm-notif-perm').addEventListener('click', function () {
      if (typeof app.requestNotifPermission === 'function') app.requestNotifPermission();
    });

    body.querySelector('#adm-copy-gas').addEventListener('click', async function () {
      const gasCode = [
        'function doGet(e) {',
        '  var props = PropertiesService.getScriptProperties();',
        '  var raw = props.getProperty("MTSTQ_STATE") || "{}";',
        '  return ContentService.createTextOutput(raw).setMimeType(ContentService.MimeType.JSON);',
        '}',
        'function doPost(e) {',
        '  var body = JSON.parse(e.postData.contents);',
        '  var props = PropertiesService.getScriptProperties();',
        '  if (body && body.state) {',
        '    props.setProperty("MTSTQ_STATE", JSON.stringify(body.state));',
        '  }',
        '  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);',
        '}'
      ].join('\n');
      try {
        await navigator.clipboard.writeText(gasCode);
        app.toast('Kode Google Apps Script disalin ke clipboard!', 'success');
      } catch (err) {
        app.openModal('Salin Kode Google Apps Script', `<pre style="white-space:pre-wrap;font-size:.8rem;background:#f8fafc;padding:10px;border-radius:8px;">${io.escHtml(gasCode)}</pre>`);
      }
    });

    body.querySelector('#adm-sync-push').addEventListener('click', async function () {
      try { await db.syncToCloud(); app.toast('Push database ke Cloud berhasil!', 'success'); render(); }
      catch (err) { app.toast(err.message, 'error'); }
    });
    body.querySelector('#adm-sync-pull').addEventListener('click', async function () {
      try { await db.pullFromCloud(); app.syncChrome(); app.toast('Pull database dari Cloud berhasil!', 'success'); render(); }
      catch (err) { app.toast(err.message, 'error'); }
    });
  }

  global.MTsAdmin = {
    render: render,
    setActiveTab: function (tabId) { activeTab = tabId; }
  };
})(window);
