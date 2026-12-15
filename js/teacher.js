/**
 * MTs Tanwirul Qulub - Teacher & Wali Kelas Dashboard
 */
(function (global) {
  'use strict';

  let activeTab = 'grades';
  let selClassId = '';
  let selSubjectId = '';
  let selEkskulId = '';
  let attDate = new Date().toISOString().slice(0, 10);

  function h() {
    return { db: global.MTsDB, io: global.MTsIO, app: global.MTsApp };
  }

  function calcFinalAndPred(tugas, pts, pas) {
    const t = Number(tugas) || 0;
    const m = Number(pts) || 0;
    const f = Number(pas) || 0;
    const avg = Math.round((t * 0.3) + (m * 0.3) + (f * 0.4));
    let pred = 'D';
    if (avg >= 90) pred = 'A';
    else if (avg >= 83) pred = 'B+';
    else if (avg >= 75) pred = 'B';
    else if (avg >= 65) pred = 'C';
    return { avg: avg, pred: pred };
  }

  function render() {
    const { db, io, app } = h();
    const user = app.getCurrentUser();
    const el = document.getElementById('view-teacher');
    if (!el) return;

    if (!user || user.role !== 'teacher') {
      el.innerHTML = `<div class="container section"><div class="alert alert-danger">Akses ditolak. Silakan login sebagai Guru.</div></div>`;
      return;
    }

    const state = db.getState();
    const vis = (state.visibility && state.visibility.teacher) || db.DEFAULT_VISIBILITY.teacher;
    const teacher = state.teachers.find(function (t) { return t.id === user.refId; }) || {
      id: user.id,
      name: user.name,
      nip: '',
      position: 'Guru Mapel',
      isWaliKelas: false,
      waliKelasId: '',
      subjectIds: state.subjects.map(function (s) { return s.id; }),
      phone: '',
      email: '',
      education: '',
      bio: '',
      photo: db.makeAvatarSvg(user.name.slice(0, 2).toUpperCase(), '#0f5132')
    };

    const waliClass = teacher.isWaliKelas ? state.classes.find(function (c) { return c.id === teacher.waliKelasId; }) : null;
    if (!selClassId && state.classes[0]) selClassId = state.classes[0].id;
    const allowedSubjects = (teacher.subjectIds && teacher.subjectIds.length)
      ? state.subjects.filter(function (s) { return teacher.subjectIds.includes(s.id); })
      : state.subjects;
    if (!selSubjectId && allowedSubjects[0]) selSubjectId = allowedSubjects[0].id;
    if (!selEkskulId && state.extracurriculars[0]) selEkskulId = state.extracurriculars[0].id;

    const tabs = [];
    if (vis.grades !== false) tabs.push({ id: 'grades', label: '📝 Nilai Siswa' });
    if (vis.ekskul !== false) tabs.push({ id: 'ekskul', label: '🏅 Nilai Ekskul' });
    if (vis.tasks !== false) tabs.push({ id: 'tasks', label: '📚 Tugas Siswa' });
    if (vis.attendance !== false) {
      if (teacher.isWaliKelas && waliClass) {
        tabs.push({ id: 'attendance', label: '✅ Absensi (' + waliClass.name + ')' });
      } else {
        tabs.push({ id: 'attendance_locked', label: '🔒 Absensi Wali' });
      }
    }
    if (vis.allowProfileEdit !== false) {
      tabs.push({ id: 'profile', label: '👤 Profil Saya' });
    }

    if (!tabs.length) {
      el.innerHTML = `<div class="container section"><div class="alert alert-warning">Semua menu akun Guru sedang disembunyikan oleh Admin Madrasah.</div></div>`;
      return;
    }
    if (!tabs.some(function (t) { return t.id === activeTab; })) {
      activeTab = tabs[0].id;
    }

    el.innerHTML = `
      <div class="dash-header">
        <div class="container dash-header-inner">
          <div class="dash-user">
            <img class="dash-avatar" src="${io.escHtml(teacher.photo || db.makeAvatarSvg('GR', '#0f5132'))}" alt="" />
            <div>
              <h2 style="margin:0;font-size:1.18rem;">${io.escHtml(teacher.name)}</h2>
              <div class="text-xs" style="opacity:.92;">
                ${io.escHtml(teacher.position)}
                ${waliClass ? ` • <span class="badge badge-accent">Wali Kelas ${io.escHtml(waliClass.name)}</span>` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="container">
        <div class="tab-strip">
          ${tabs.map(function (t) {
            return `<button class="tab-btn ${activeTab === t.id ? 'active' : ''}" data-tch-tab="${t.id}">${io.escHtml(t.label)}</button>`;
          }).join('')}
        </div>
        <div id="teacher-tab-body"></div>
      </div>
    `;

    el.querySelectorAll('[data-tch-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-tch-tab');
        render();
      });
    });

    const body = el.querySelector('#teacher-tab-body');
    if (activeTab === 'grades') renderGradesTab(body, state, teacher, allowedSubjects);
    else if (activeTab === 'ekskul') renderEkskulTab(body, state, teacher);
    else if (activeTab === 'tasks') renderTasksTab(body, state, teacher, allowedSubjects);
    else if (activeTab === 'attendance' && waliClass) renderAttendanceTab(body, state, teacher, waliClass);
    else if (activeTab === 'profile') renderProfileTab(body, state, teacher, user);
    else {
      body.innerHTML = `
        <div class="card">
          <div class="alert alert-warning">
            <strong>Akses Absensi Siswa Terbatas untuk Wali Kelas</strong><br>
            Saat ini jabatan Anda tercatat sebagai <strong>${io.escHtml(teacher.position)}</strong> dan belum ditugaskan sebagai Wali Kelas oleh Admin Madrasah. Jika Anda adalah Wali Kelas, silakan hubungi Admin untuk mengaktifkan akses Wali Kelas pada profil Anda.
          </div>
        </div>
      `;
    }
  }

  function renderProfileTab(body, state, teacher, user) {
    const { db, io, app } = h();
    let draftPhoto = teacher.photo || '';
    body.innerHTML = `
      <form id="tch-prof-form" class="card form-stack" style="max-width:680px;">
        <h3 style="margin:0;color:var(--primary-dark);">Profil &amp; Informasi Pribadi Guru</h3>
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:12px;background:var(--surface-2);border-radius:10px;border:1px solid var(--border);">
          <img id="tch-prof-prev" class="avatar-lg" src="${io.escHtml(draftPhoto || db.makeAvatarSvg('GR', '#0f5132'))}" alt="Foto Guru" />
          <div style="flex:1;min-width:170px;">
            <label style="font-weight:700;font-size:.86rem;display:block;margin-bottom:5px;">Ubah Foto Profil</label>
            <input type="file" id="tch-prof-photo" accept="image/*" />
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group"><label>Nama Lengkap &amp; Gelar *</label><input name="name" value="${io.escHtml(teacher.name)}" required /></div>
          <div class="form-group"><label>NIP / NUPTK</label><input name="nip" value="${io.escHtml(teacher.nip || '')}" /></div>
          <div class="form-group"><label>No. HP / WhatsApp</label><input name="phone" value="${io.escHtml(teacher.phone || '')}" /></div>
          <div class="form-group"><label>Email</label><input type="email" name="email" value="${io.escHtml(teacher.email || '')}" /></div>
          <div class="form-group"><label>Pendidikan Terakhir</label><input name="education" value="${io.escHtml(teacher.education || '')}" /></div>
          <div class="form-group"><label>Ganti Password Login (Opsional)</label><input type="password" name="newPassword" placeholder="Kosongkan jika tidak ganti" /></div>
          <div class="form-group full"><label>Bio / Deskripsi Singkat</label><textarea name="bio">${io.escHtml(teacher.bio || '')}</textarea></div>
        </div>
        <button type="submit" class="btn btn-primary">💾 Simpan Profil Saya</button>
      </form>
    `;

    body.querySelector('#tch-prof-photo').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const res = await io.readAndCompressFile(f, 500, 0.82);
      draftPhoto = res.dataUrl;
      body.querySelector('#tch-prof-prev').src = draftPhoto;
    });

    body.querySelector('#tch-prof-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      const tTarget = st.teachers.find(function (t) { return t.id === teacher.id; });
      const newName = String(fd.get('name') || '').trim();
      if (tTarget) {
        tTarget.name = newName;
        tTarget.nip = String(fd.get('nip') || '').trim();
        tTarget.phone = String(fd.get('phone') || '').trim();
        tTarget.email = String(fd.get('email') || '').trim();
        tTarget.education = String(fd.get('education') || '').trim();
        tTarget.bio = String(fd.get('bio') || '').trim();
        if (draftPhoto) tTarget.photo = draftPhoto;
      }
      const uTarget = st.users.find(function (u) { return u.id === user.id; });
      if (uTarget) {
        uTarget.name = newName;
        const npw = String(fd.get('newPassword') || '');
        if (npw.trim()) uTarget.passwordHash = db.hashPassword(npw.trim());
      }
      await db.saveState(st);
      app.toast('Profil pribadi & foto guru berhasil diperbarui!', 'success');
      render();
    });
  }

  function renderGradesTab(body, state, teacher, allowedSubjects) {
    const { db, io, app } = h();
    const classStudents = state.students.filter(function (s) { return s.classId === selClassId; });
    const curSub = allowedSubjects.find(function (s) { return s.id === selSubjectId; }) || allowedSubjects[0];

    body.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;color:var(--primary-dark);">Kelola Nilai Akademik Siswa</h3>
            <div class="text-xs text-muted">Bobot Nilai Akhir: 30% Tugas + 30% PTS + 40% PAS</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <select id="tch-grd-cls" style="padding:8px;border:1px solid var(--border);border-radius:8px;">
              ${state.classes.map(function (c) { return `<option value="${io.escHtml(c.id)}" ${c.id === selClassId ? 'selected' : ''}>Kelas ${io.escHtml(c.name)}</option>`; }).join('')}
            </select>
            <select id="tch-grd-sub" style="padding:8px;border:1px solid var(--border);border-radius:8px;">
              ${allowedSubjects.map(function (s) { return `<option value="${io.escHtml(s.id)}" ${s.id === selSubjectId ? 'selected' : ''}>${io.escHtml(s.name)}</option>`; }).join('')}
            </select>
            <label class="btn btn-outline btn-sm" style="cursor:pointer;">📤 Upload Excel Nilai<input type="file" id="tch-grd-imp" accept=".xlsx,.xls,.csv" style="display:none;" /></label>
            <button class="btn btn-success btn-sm" id="tch-grd-exp">📥 Ekspor Excel</button>
          </div>
        </div>

        <form id="tch-grades-form">
          <div class="table-wrap">
            <table>
              <thead><tr><th>NISN</th><th>Nama Siswa</th><th>Tugas</th><th>PTS</th><th>PAS</th><th>Nilai Akhir</th><th>Catatan Guru</th></tr></thead>
              <tbody>
                ${classStudents.length ? classStudents.map(function (s) {
                  const rec = state.grades.find(function (g) { return g.studentId === s.id && g.subjectId === selSubjectId; });
                  return `
                    <tr>
                      <td>${io.escHtml(s.nisn)}</td>
                      <td><strong>${io.escHtml(s.name)}</strong></td>
                      <td><input type="number" min="0" max="100" name="tugas_${io.escHtml(s.id)}" value="${rec ? rec.tugas : 0}" style="width:72px;padding:6px;border:1px solid var(--border);border-radius:6px;" /></td>
                      <td><input type="number" min="0" max="100" name="pts_${io.escHtml(s.id)}" value="${rec ? rec.pts : 0}" style="width:72px;padding:6px;border:1px solid var(--border);border-radius:6px;" /></td>
                      <td><input type="number" min="0" max="100" name="pas_${io.escHtml(s.id)}" value="${rec ? rec.pas : 0}" style="width:72px;padding:6px;border:1px solid var(--border);border-radius:6px;" /></td>
                      <td><strong>${rec ? rec.finalScore + ' (' + rec.predicate + ')' : '-'}</strong></td>
                      <td><input type="text" name="note_${io.escHtml(s.id)}" value="${io.escHtml(rec ? rec.note : '')}" placeholder="Catatan..." style="width:100%;min-width:140px;padding:6px;border:1px solid var(--border);border-radius:6px;" /></td>
                    </tr>
                  `;
                }).join('') : '<tr><td colspan="7" class="text-center text-muted">Tidak ada siswa di kelas ini.</td></tr>'}
              </tbody>
            </table>
          </div>
          ${classStudents.length ? '<button type="submit" class="btn btn-primary mt-2">💾 Simpan Semua Nilai</button>' : ''}
        </form>
      </div>
    `;

    body.querySelector('#tch-grd-cls').addEventListener('change', function (e) { selClassId = e.target.value; render(); });
    body.querySelector('#tch-grd-sub').addEventListener('change', function (e) { selSubjectId = e.target.value; render(); });

    body.querySelector('#tch-grades-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      classStudents.forEach(function (s) {
        const tugas = Number(fd.get('tugas_' + s.id)) || 0;
        const pts = Number(fd.get('pts_' + s.id)) || 0;
        const pas = Number(fd.get('pas_' + s.id)) || 0;
        const note = String(fd.get('note_' + s.id) || '').trim();
        const calc = calcFinalAndPred(tugas, pts, pas);
        const existing = st.grades.find(function (g) { return g.studentId === s.id && g.subjectId === selSubjectId; });
        if (existing) {
          existing.tugas = tugas; existing.pts = pts; existing.pas = pas;
          existing.finalScore = calc.avg; existing.predicate = calc.pred;
          existing.note = note; existing.teacherId = teacher.id;
        } else {
          st.grades.push({
            id: db.uid('GRD'),
            studentId: s.id,
            subjectId: selSubjectId,
            classId: selClassId,
            tugas: tugas, pts: pts, pas: pas,
            finalScore: calc.avg, predicate: calc.pred,
            note: note, teacherId: teacher.id
          });
        }
      });
      await db.saveState(st);
      app.toast('Nilai mata pelajaran ' + (curSub ? curSub.name : '') + ' tersimpan!', 'success');
      render();
    });

    body.querySelector('#tch-grd-exp').addEventListener('click', function () {
      const rows = classStudents.map(function (s) {
        const rec = state.grades.find(function (g) { return g.studentId === s.id && g.subjectId === selSubjectId; });
        return [s.nisn, s.name, rec ? rec.tugas : 0, rec ? rec.pts : 0, rec ? rec.pas : 0, rec ? rec.finalScore : 0, rec ? rec.predicate : '-', rec ? rec.note : ''];
      });
      io.exportExcel('Nilai', ['NISN', 'Nama Siswa', 'Tugas', 'PTS', 'PAS', 'Nilai Akhir', 'Predikat', 'Catatan'], rows, 'Nilai_' + (curSub ? curSub.code : 'Mapel'));
    });

    body.querySelector('#tch-grd-imp').addEventListener('change', async function (e) {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        const rows = await io.parseSpreadsheetFile(f);
        const st = db.getState();
        let cnt = 0;
        rows.forEach(function (r) {
          const nisn = String(r.nisn || '').trim();
          const nama = String(r.nama_siswa || r.name || '').trim().toLowerCase();
          const stu = classStudents.find(function (s) { return (nisn && s.nisn === nisn) || (nama && s.name.toLowerCase() === nama); });
          if (!stu) return;
          const tugas = Number(r.tugas || 0);
          const pts = Number(r.pts || 0);
          const pas = Number(r.pas || 0);
          const note = String(r.catatan || r.note || '').trim();
          const calc = calcFinalAndPred(tugas, pts, pas);
          const existing = st.grades.find(function (g) { return g.studentId === stu.id && g.subjectId === selSubjectId; });
          if (existing) {
            existing.tugas = tugas; existing.pts = pts; existing.pas = pas;
            existing.finalScore = calc.avg; existing.predicate = calc.pred;
            existing.note = note; existing.teacherId = teacher.id;
          } else {
            st.grades.push({
              id: db.uid('GRD'), studentId: stu.id, subjectId: selSubjectId, classId: selClassId,
              tugas: tugas, pts: pts, pas: pas, finalScore: calc.avg, predicate: calc.pred,
              note: note, teacherId: teacher.id
            });
          }
          cnt++;
        });
        await db.saveState(st);
        app.toast(cnt + ' nilai siswa berhasil diunggah dari Excel!', 'success');
        render();
      } catch (err) { app.toast(err.message, 'error'); }
    });
  }

  function renderEkskulTab(body, state, teacher) {
    const { db, io, app } = h();
    const enrolled = state.students.filter(function (s) {
      return (s.extracurricularIds || []).includes(selEkskulId);
    });
    const listStudents = enrolled.length ? enrolled : state.students;

    body.innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;color:var(--primary-dark);">Nilai Ekstrakurikuler Siswa</h3>
            <div class="text-xs text-muted">${enrolled.length ? 'Menampilkan peserta terdaftar ekskul ini' : 'Menampilkan semua siswa (belum ada anggota spesifik)'}</div>
          </div>
          <select id="tch-eks-sel" style="padding:8px;border:1px solid var(--border);border-radius:8px;">
            ${state.extracurriculars.map(function (e) { return `<option value="${io.escHtml(e.id)}" ${e.id === selEkskulId ? 'selected' : ''}>${io.escHtml(e.name)}</option>`; }).join('')}
          </select>
        </div>

        <form id="tch-eks-form">
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nama Siswa</th><th>Kelas</th><th>Predikat Nilai</th><th>Catatan Pembina</th></tr></thead>
              <tbody>
                ${listStudents.map(function (s) {
                  const cls = state.classes.find(function (c) { return c.id === s.classId; });
                  const rec = state.ekskulGrades.find(function (eg) { return eg.studentId === s.id && eg.ekskulId === selEkskulId; });
                  const sc = rec ? rec.score : 'A';
                  return `
                    <tr>
                      <td><strong>${io.escHtml(s.name)}</strong><div class="text-xs text-muted">${io.escHtml(s.nisn)}</div></td>
                      <td>${io.escHtml(cls ? cls.name : '-')}</td>
                      <td>
                        <select name="score_${io.escHtml(s.id)}" style="padding:6px;border-radius:7px;border:1px solid var(--border);">
                          ${['A', 'B', 'C', 'D'].map(function (opt) { return `<option value="${opt}" ${sc === opt ? 'selected' : ''}>${opt}</option>`; }).join('')}
                        </select>
                      </td>
                      <td><input type="text" name="note_${io.escHtml(s.id)}" value="${io.escHtml(rec ? rec.note : '')}" placeholder="Keterangan keaktifan..." style="width:100%;padding:6px;border:1px solid var(--border);border-radius:7px;" /></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          <button type="submit" class="btn btn-primary mt-2">💾 Simpan Nilai Ekstrakurikuler</button>
        </form>
      </div>
    `;

    body.querySelector('#tch-eks-sel').addEventListener('change', function (e) { selEkskulId = e.target.value; render(); });
    body.querySelector('#tch-eks-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      listStudents.forEach(function (s) {
        const score = fd.get('score_' + s.id);
        const note = String(fd.get('note_' + s.id) || '').trim();
        const ex = st.ekskulGrades.find(function (eg) { return eg.studentId === s.id && eg.ekskulId === selEkskulId; });
        if (ex) {
          ex.score = score; ex.note = note; ex.teacherId = teacher.id;
        } else {
          st.ekskulGrades.push({ id: db.uid('EGR'), studentId: s.id, ekskulId: selEkskulId, score: score, note: note, teacherId: teacher.id });
        }
      });
      await db.saveState(st);
      app.toast('Nilai ekstrakurikuler disimpan!', 'success');
      render();
    });
  }

  function renderTasksTab(body, state, teacher, allowedSubjects) {
    const { db, io, app } = h();
    body.innerHTML = `
      <div class="form-stack">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <h3 style="margin:0;color:var(--primary-dark);">Daftar Tugas Siswa</h3>
            <button class="btn btn-primary btn-sm" id="tch-add-task">+ Buat Tugas Baru</button>
          </div>
          <div class="form-stack">
            ${state.tasks.map(function (t) {
              const sub = state.subjects.find(function (s) { return s.id === t.subjectId; });
              const cls = state.classes.find(function (c) { return c.id === t.classId; });
              const subs = state.taskSubmissions.filter(function (sb) { return sb.taskId === t.id; });
              return `
                <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                    <div>
                      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                        <span class="badge badge-primary">${io.escHtml(sub ? sub.name : '-')}</span>
                        <span class="badge badge-accent">Kelas ${io.escHtml(cls ? cls.name : '-')}</span>
                        <span class="badge badge-warning">Tenggat: ${io.formatDate(t.dueDate)}</span>
                      </div>
                      <strong style="font-size:1rem;">${io.escHtml(t.title)}</strong>
                      <p class="text-sm text-muted mt-1 mb-1">${io.escHtml(t.description)}</p>
                    </div>
                    <div style="display:flex;gap:6px;">
                      <button class="btn btn-outline btn-sm" data-view-subm="${io.escHtml(t.id)}">Pengumpulan (${subs.length})</button>
                      <button class="btn btn-danger btn-sm" data-del-task="${io.escHtml(t.id)}">Hapus</button>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    body.querySelector('#tch-add-task').addEventListener('click', function () {
      app.openModal('Buat Tugas Baru untuk Siswa', `
        <form id="tch-task-form" class="form-stack">
          <div class="form-group"><label>Judul Tugas *</label><input name="title" required /></div>
          <div class="form-grid">
            <div class="form-group"><label>Mata Pelajaran</label>
              <select name="subjectId">${allowedSubjects.map(function (s) { return `<option value="${io.escHtml(s.id)}">${io.escHtml(s.name)}</option>`; }).join('')}</select>
            </div>
            <div class="form-group"><label>Kelas Target</label>
              <select name="classId">${state.classes.map(function (c) { return `<option value="${io.escHtml(c.id)}">${io.escHtml(c.name)}</option>`; }).join('')}</select>
            </div>
          </div>
          <div class="form-group"><label>Batas Waktu (Deadline) *</label><input type="date" name="dueDate" value="${new Date().toISOString().slice(0, 10)}" required /></div>
          <div class="form-group"><label>Instruksi / Deskripsi Tugas *</label><textarea name="description" required></textarea></div>
          <div class="form-group"><label>Link Lampiran Materi / Soal (Opsional)</label><input type="url" name="attachmentUrl" placeholder="https://..." /></div>
          <button type="submit" class="btn btn-primary">Publikasikan Tugas</button>
        </form>
      `);
      setTimeout(function () {
        document.getElementById('tch-task-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          st.tasks.unshift({
            id: db.uid('TSK'),
            title: String(fd.get('title')).trim(),
            subjectId: fd.get('subjectId'),
            classId: fd.get('classId'),
            teacherId: teacher.id,
            dueDate: fd.get('dueDate'),
            description: String(fd.get('description')).trim(),
            attachmentUrl: String(fd.get('attachmentUrl') || '').trim(),
            createdAt: new Date().toISOString().slice(0, 10)
          });
          await db.saveState(st);
          app.closeModal();
          app.toast('Tugas baru berhasil dipublikasikan!', 'success');
          render();
        });
      }, 30);
    });

    body.querySelectorAll('[data-view-subm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const tid = btn.getAttribute('data-view-subm');
        const t = db.getState().tasks.find(function (x) { return x.id === tid; });
        const subs = db.getState().taskSubmissions.filter(function (s) { return s.taskId === tid; });
        app.openModal('Pengumpulan Tugas: ' + (t ? t.title : ''), subs.length ? `
          <form id="subm-grade-form" class="form-stack">
            ${subs.map(function (sb) {
              const stu = state.students.find(function (x) { return x.id === sb.studentId; });
              return `
                <div class="card card-compact" style="box-shadow:none;background:var(--surface-2);">
                  <strong>${io.escHtml(stu ? stu.name : sb.studentId)}</strong> <span class="text-xs text-muted">(${io.formatDate(sb.submittedAt)})</span>
                  <p class="text-sm mt-1 mb-1">${io.escHtml(sb.answerText)}</p>
                  ${sb.linkUrl ? `<a class="text-xs" href="${io.escHtml(sb.linkUrl)}" target="_blank" rel="noopener">Buka Lampiran →</a>` : ''}
                  <div class="form-grid mt-2">
                    <div class="form-group"><label>Nilai (0-100)</label><input type="number" min="0" max="100" name="score_${io.escHtml(sb.id)}" value="${sb.score != null ? sb.score : ''}" /></div>
                    <div class="form-group"><label>Catatan / Feedback</label><input type="text" name="fb_${io.escHtml(sb.id)}" value="${io.escHtml(sb.feedback || '')}" /></div>
                  </div>
                </div>
              `;
            }).join('')}
            <button type="submit" class="btn btn-primary">Simpan Nilai Pengumpulan</button>
          </form>
        ` : '<p class="text-muted">Belum ada siswa yang mengumpulkan tugas ini.</p>');

        setTimeout(function () {
          const f = document.getElementById('subm-grade-form');
          if (!f) return;
          f.addEventListener('submit', async function (e) {
            e.preventDefault();
            const fd = new FormData(f);
            const st = db.getState();
            subs.forEach(function (sb) {
              const target = st.taskSubmissions.find(function (x) { return x.id === sb.id; });
              if (target) {
                const sc = fd.get('score_' + sb.id);
                target.score = sc !== '' ? Number(sc) : null;
                target.feedback = String(fd.get('fb_' + sb.id) || '').trim();
              }
            });
            await db.saveState(st);
            app.closeModal();
            app.toast('Nilai pengumpulan tugas tersimpan.', 'success');
            render();
          });
        }, 30);
      });
    });

    body.querySelectorAll('[data-del-task]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Hapus tugas ini?')) return;
        const st = db.getState();
        st.tasks = st.tasks.filter(function (x) { return x.id !== btn.getAttribute('data-del-task'); });
        await db.saveState(st);
        render();
      });
    });
  }

  function renderAttendanceTab(body, state, teacher, waliClass) {
    const { db, io, app } = h();
    const classStudents = state.students.filter(function (s) { return s.classId === waliClass.id; });

    body.innerHTML = `
      <div class="form-stack">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">
            <div>
              <h3 style="margin:0;color:var(--primary-dark);">Absensi Siswa Kelas ${io.escHtml(waliClass.name)}</h3>
              <div class="text-xs text-muted">Diisi oleh Wali Kelas: ${io.escHtml(teacher.name)} (dapat dikoreksi juga oleh Admin jika perlu)</div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <input type="date" id="tch-att-date" value="${io.escHtml(attDate)}" style="padding:8px;border:1px solid var(--border);border-radius:8px;" />
              <button class="btn btn-success btn-sm" id="tch-att-xlsx">📥 Ekspor Excel</button>
              <button class="btn btn-accent btn-sm" id="tch-att-pdf">📄 Ekspor PDF</button>
            </div>
          </div>

          <form id="tch-att-form">
            <div class="table-wrap">
              <table>
                <thead><tr><th>NISN</th><th>Nama Siswa</th><th>Kehadiran</th><th>Keterangan</th></tr></thead>
                <tbody>
                  ${classStudents.length ? classStudents.map(function (s) {
                    const rec = state.attendance.find(function (a) { return a.date === attDate && a.studentId === s.id; });
                    const stVal = rec ? rec.status : 'Hadir';
                    return `
                      <tr>
                        <td>${io.escHtml(s.nisn)}</td>
                        <td><strong>${io.escHtml(s.name)}</strong></td>
                        <td>
                          <select name="st_${io.escHtml(s.id)}" style="padding:6px;border-radius:7px;border:1px solid var(--border);">
                            ${['Hadir', 'Sakit', 'Izin', 'Alpa'].map(function (opt) { return `<option value="${opt}" ${stVal === opt ? 'selected' : ''}>${opt}</option>`; }).join('')}
                          </select>
                        </td>
                        <td><input type="text" name="nt_${io.escHtml(s.id)}" value="${io.escHtml(rec ? rec.note : '')}" placeholder="Catatan..." style="width:100%;padding:6px;border:1px solid var(--border);border-radius:7px;" /></td>
                      </tr>
                    `;
                  }).join('') : '<tr><td colspan="4" class="text-center text-muted">Belum ada siswa di kelas perwalian Anda.</td></tr>'}
                </tbody>
              </table>
            </div>
            ${classStudents.length ? '<button type="submit" class="btn btn-primary mt-2">💾 Simpan Absensi Hari Ini</button>' : ''}
          </form>
        </div>

        <div class="card">
          <h4 style="margin-top:0;color:var(--primary-dark);">Rekapitulasi Kehadiran Kelas ${io.escHtml(waliClass.name)}</h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Nama Siswa</th><th>Hadir</th><th>Sakit</th><th>Izin</th><th>Alpa</th></tr></thead>
              <tbody>
                ${classStudents.map(function (s) {
                  const list = state.attendance.filter(function (a) { return a.studentId === s.id; });
                  const cnt = function (k) { return list.filter(function (a) { return a.status === k; }).length; };
                  return `<tr><td><strong>${io.escHtml(s.name)}</strong></td><td><span class="badge badge-success">${cnt('Hadir')}</span></td><td><span class="badge badge-warning">${cnt('Sakit')}</span></td><td><span class="badge badge-info">${cnt('Izin')}</span></td><td><span class="badge badge-danger">${cnt('Alpa')}</span></td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    body.querySelector('#tch-att-date').addEventListener('change', function (e) { attDate = e.target.value; render(); });
    body.querySelector('#tch-att-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const st = db.getState();
      classStudents.forEach(function (s) {
        const status = fd.get('st_' + s.id);
        const note = String(fd.get('nt_' + s.id) || '').trim();
        const existing = st.attendance.find(function (a) { return a.date === attDate && a.studentId === s.id; });
        if (existing) {
          existing.status = status; existing.note = note; existing.updatedBy = teacher.id;
        } else {
          st.attendance.push({ id: db.uid('ATT'), date: attDate, classId: waliClass.id, studentId: s.id, status: status, note: note, updatedBy: teacher.id });
        }
      });
      await db.saveState(st);
      app.toast('Absensi kelas ' + waliClass.name + ' tanggal ' + io.formatDate(attDate) + ' tersimpan!', 'success');
      render();
    });

    const expRows = state.attendance.filter(function (a) { return a.classId === waliClass.id; }).map(function (a) {
      const stu = state.students.find(function (s) { return s.id === a.studentId; });
      return [a.date, stu ? stu.nisn : '-', stu ? stu.name : '-', a.status, a.note || '-'];
    });
    body.querySelector('#tch-att-xlsx').addEventListener('click', function () {
      io.exportExcel('Absensi ' + waliClass.name, ['Tanggal', 'NISN', 'Nama Siswa', 'Status', 'Catatan'], expRows, 'Absensi_Kelas_' + waliClass.name);
    });
    body.querySelector('#tch-att-pdf').addEventListener('click', function () {
      io.exportTablePDF('Rekap Absensi Kelas ' + waliClass.name, state.school.name + ' • Wali Kelas: ' + teacher.name, ['Tanggal', 'NISN', 'Nama Siswa', 'Status', 'Catatan'], expRows, 'Absensi_Kelas_' + waliClass.name, false);
    });
  }

  global.MTsTeacher = { render: render };
})(window);
