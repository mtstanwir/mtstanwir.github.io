/**
 * MTs Tanwirul Qulub - Student Dashboard (Strictly scoped to logged-in student)
 */
(function (global) {
  'use strict';

  let activeTab = 'fees';

  function h() {
    return { db: global.MTsDB, io: global.MTsIO, app: global.MTsApp };
  }

  function render() {
    const { db, io, app } = h();
    const user = app.getCurrentUser();
    const el = document.getElementById('view-student');
    if (!el) return;

    if (!user || user.role !== 'student') {
      el.innerHTML = `<div class="container section"><div class="alert alert-danger">Akses ditolak. Silakan login menggunakan akun Siswa Anda.</div></div>`;
      return;
    }

    const state = db.getState();
    const vis = (state.visibility && state.visibility.student) || db.DEFAULT_VISIBILITY.student;
    const student = state.students.find(function (s) { return s.id === user.refId; });

    if (!student) {
      el.innerHTML = `<div class="container section"><div class="alert alert-warning">Data profil siswa belum terhubung ke akun ini. Hubungi Admin Madrasah.</div></div>`;
      return;
    }

    const cls = state.classes.find(function (c) { return c.id === student.classId; });
    const wali = state.teachers.find(function (t) { return t.isWaliKelas && t.waliKelasId === student.classId; });

    // Strictly scoped ONLY to this student's ID
    const myFees = state.fees.filter(function (f) { return f.studentId === student.id; });
    const myAttendance = state.attendance.filter(function (a) { return a.studentId === student.id; })
      .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    const myGrades = state.grades.filter(function (g) { return g.studentId === student.id; });
    const myEkskulGrades = state.ekskulGrades.filter(function (eg) { return eg.studentId === student.id; });
    const myTasks = state.tasks.filter(function (t) { return t.classId === student.classId; });

    const totalBill = myFees.reduce(function (s, f) { return s + (Number(f.amount) || 0); }, 0);
    const totalPaid = myFees.reduce(function (s, f) { return s + (Number(f.paidAmount) || 0); }, 0);
    const totalRemain = Math.max(0, totalBill - totalPaid);

    const hadirCount = myAttendance.filter(function (a) { return a.status === 'Hadir'; }).length;
    const pctAtt = myAttendance.length ? Math.round((hadirCount / myAttendance.length) * 100) : 100;

    const tabs = [];
    if (vis.fees !== false) tabs.push({ id: 'fees', label: '💰 Informasi Biaya' });
    if (vis.attendance !== false) tabs.push({ id: 'attendance', label: '📋 Absensi Saya' });
    if (vis.grades !== false) tabs.push({ id: 'grades', label: '📝 Nilai & Ekskul' });
    if (vis.tasks !== false) tabs.push({ id: 'tasks', label: '📚 Tugas Kelas' });
    if (vis.card !== false) tabs.push({ id: 'profile', label: '🪪 Kartu Pelajar & Profil' });

    if (!tabs.length) {
      el.innerHTML = `<div class="container section"><div class="alert alert-warning">Semua informasi akun Siswa sedang disembunyikan sementara oleh Admin Madrasah.</div></div>`;
      return;
    }
    if (!tabs.some(function (t) { return t.id === activeTab; })) {
      activeTab = tabs[0].id;
    }

    const summaryCards = [];
    if (vis.fees !== false) {
      summaryCards.push(`<div class="card card-compact"><div class="text-xs text-muted">Sisa Tagihan Biaya</div><strong style="font-size:1.25rem;color:${totalRemain > 0 ? 'var(--danger)' : 'var(--success)'};">${io.formatCurrency(totalRemain)}</strong></div>`);
    }
    if (vis.attendance !== false) {
      summaryCards.push(`<div class="card card-compact"><div class="text-xs text-muted">Rekap Kehadiran</div><strong style="font-size:1.25rem;color:var(--primary);">${hadirCount} / ${myAttendance.length} Hadir (${pctAtt}%)</strong></div>`);
    }
    if (vis.grades !== false || vis.tasks !== false) {
      summaryCards.push(`<div class="card card-compact"><div class="text-xs text-muted">Akademik</div><strong style="font-size:1.25rem;">${vis.grades !== false ? myGrades.length + ' Mapel' : ''}${vis.grades !== false && vis.tasks !== false ? ' • ' : ''}${vis.tasks !== false ? myTasks.length + ' Tugas' : ''}</strong></div>`);
    }

    el.innerHTML = `
      <div class="dash-header">
        <div class="container dash-header-inner">
          <div class="dash-user">
            <img class="dash-avatar" src="${io.escHtml(student.photo || db.makeAvatarSvg('SW', '#0d9488'))}" alt="${io.escHtml(student.name)}" />
            <div>
              <h2 style="margin:0;font-size:1.18rem;">${io.escHtml(student.name)}</h2>
              <div class="text-xs" style="opacity:.92;">
                NISN: <strong>${io.escHtml(student.nisn)}</strong> • Kelas: <strong>${io.escHtml(cls ? cls.name : '-')}</strong>
                ${wali ? ` • Wali: ${io.escHtml(wali.name)}` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="container">
        <div class="alert alert-info mb-3" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <span>🔒 <strong>Privasi Akun:</strong> Anda hanya dapat melihat data milik akun <strong>${io.escHtml(student.name)}</strong> sendiri.</span>
          ${vis.attendance !== false ? `<span class="badge badge-primary">Kehadiran: ${pctAtt}%</span>` : ''}
        </div>

        ${summaryCards.length ? `<div class="grid-3 mb-3">${summaryCards.join('')}</div>` : ''}

        <div class="tab-strip">
          ${tabs.map(function (t) {
            return `<button class="tab-btn ${activeTab === t.id ? 'active' : ''}" data-stu-tab="${t.id}">${io.escHtml(t.label)}</button>`;
          }).join('')}
        </div>

        <div id="student-tab-body"></div>
      </div>
    `;

    el.querySelectorAll('[data-stu-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-stu-tab');
        render();
      });
    });

    const body = el.querySelector('#student-tab-body');
    if (activeTab === 'fees') {
      body.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
            <h3 style="margin:0;color:var(--primary-dark);">Rincian Informasi Biaya Saya</h3>
            <div class="text-sm">Total: <strong>${io.formatCurrency(totalBill)}</strong> • Terbayar: <strong style="color:var(--success);">${io.formatCurrency(totalPaid)}</strong></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Keterangan Biaya</th><th>Kategori</th><th>Nominal</th><th>Terbayar</th><th>Sisa</th><th>Jatuh Tempo</th><th>Status</th></tr></thead>
              <tbody>
                ${myFees.length ? myFees.map(function (f) {
                  const rem = Math.max(0, (Number(f.amount) || 0) - (Number(f.paidAmount) || 0));
                  return `
                    <tr>
                      <td><strong>${io.escHtml(f.title)}</strong><div class="text-xs text-muted">${io.escHtml(f.notes || '')}</div></td>
                      <td>${io.escHtml(f.category)}</td>
                      <td>${io.formatCurrency(f.amount)}</td>
                      <td>${io.formatCurrency(f.paidAmount)}</td>
                      <td>${io.formatCurrency(rem)}</td>
                      <td>${io.formatDate(f.dueDate)}</td>
                      <td><span class="badge ${f.status === 'Lunas' ? 'badge-success' : (f.status === 'Cicilan' ? 'badge-warning' : 'badge-danger')}">${io.escHtml(f.status)}</span></td>
                    </tr>
                  `;
                }).join('') : '<tr><td colspan="7" class="text-center text-muted">Belum ada data tagihan biaya untuk akun Anda.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeTab === 'attendance') {
      const cnt = function (k) { return myAttendance.filter(function (a) { return a.status === k; }).length; };
      body.innerHTML = `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <h3 style="margin:0;color:var(--primary-dark);">Riwayat Absensi Saya</h3>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <span class="badge badge-success">Hadir: ${cnt('Hadir')}</span>
              <span class="badge badge-warning">Sakit: ${cnt('Sakit')}</span>
              <span class="badge badge-info">Izin: ${cnt('Izin')}</span>
              <span class="badge badge-danger">Alpa: ${cnt('Alpa')}</span>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Tanggal</th><th>Status</th><th>Keterangan</th></tr></thead>
              <tbody>
                ${myAttendance.length ? myAttendance.map(function (a) {
                  const clsBadge = a.status === 'Hadir' ? 'badge-success' : (a.status === 'Alpa' ? 'badge-danger' : (a.status === 'Sakit' ? 'badge-warning' : 'badge-info'));
                  return `<tr><td>${io.formatDate(a.date)}</td><td><span class="badge ${clsBadge}">${io.escHtml(a.status)}</span></td><td>${io.escHtml(a.note || '-')}</td></tr>`;
                }).join('') : '<tr><td colspan="3" class="text-center text-muted">Belum ada catatan absensi.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (activeTab === 'grades') {
      body.innerHTML = `
        <div class="form-stack">
          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">Daftar Nilai Mata Pelajaran</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Mata Pelajaran</th><th>Tugas</th><th>PTS</th><th>PAS</th><th>Nilai Akhir</th><th>Predikat</th><th>Catatan</th></tr></thead>
                <tbody>
                  ${myGrades.length ? myGrades.map(function (g) {
                    const sub = state.subjects.find(function (s) { return s.id === g.subjectId; });
                    return `<tr><td><strong>${io.escHtml(sub ? sub.name : g.subjectId)}</strong></td><td>${g.tugas}</td><td>${g.pts}</td><td>${g.pas}</td><td><strong>${g.finalScore}</strong></td><td><span class="badge badge-primary">${io.escHtml(g.predicate)}</span></td><td class="text-xs">${io.escHtml(g.note || '-')}</td></tr>`;
                  }).join('') : '<tr><td colspan="7" class="text-center text-muted">Belum ada nilai mata pelajaran.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">Nilai Ekstrakurikuler</h3>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Ekstrakurikuler</th><th>Nilai</th><th>Catatan Pembina</th></tr></thead>
                <tbody>
                  ${myEkskulGrades.length ? myEkskulGrades.map(function (eg) {
                    const ek = state.extracurriculars.find(function (e) { return e.id === eg.ekskulId; });
                    return `<tr><td><strong>${io.escHtml(ek ? ek.name : eg.ekskulId)}</strong></td><td><span class="badge badge-success">${io.escHtml(eg.score)}</span></td><td>${io.escHtml(eg.note || '-')}</td></tr>`;
                  }).join('') : '<tr><td colspan="3" class="text-center text-muted">Belum ada nilai ekstrakurikuler.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'tasks') {
      body.innerHTML = `
        <div class="form-stack">
          ${myTasks.length ? myTasks.map(function (t) {
            const sub = state.subjects.find(function (s) { return s.id === t.subjectId; });
            const mySubm = state.taskSubmissions.find(function (sb) { return sb.taskId === t.id && sb.studentId === student.id; });
            return `
              <div class="card">
                <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                  <div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:4px;">
                      <span class="badge badge-primary">${io.escHtml(sub ? sub.name : '-')}</span>
                      <span class="badge badge-warning">Deadline: ${io.formatDate(t.dueDate)}</span>
                      ${mySubm ? `<span class="badge badge-success">Sudah Dikumpulkan ${mySubm.score != null ? '• Nilai: ' + mySubm.score : ''}</span>` : '<span class="badge badge-danger">Belum Dikumpulkan</span>'}
                    </div>
                    <h4 style="margin:4px 0;">${io.escHtml(t.title)}</h4>
                    <p class="text-sm text-muted" style="margin:0;">${io.escHtml(t.description)}</p>
                    ${mySubm && mySubm.feedback ? `<div class="alert alert-success mt-2"><strong>Catatan Guru:</strong> ${io.escHtml(mySubm.feedback)}</div>` : ''}
                  </div>
                  <button class="btn btn-primary btn-sm" data-submit-task="${io.escHtml(t.id)}">${mySubm ? 'Perbarui Jawaban' : 'Kirim Jawaban'}</button>
                </div>
              </div>
            `;
          }).join('') : '<div class="card"><p class="text-muted">Belum ada tugas untuk kelas Anda.</p></div>'}
        </div>
      `;

      body.querySelectorAll('[data-submit-task]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const tid = btn.getAttribute('data-submit-task');
          const task = state.tasks.find(function (x) { return x.id === tid; });
          const existing = state.taskSubmissions.find(function (sb) { return sb.taskId === tid && sb.studentId === student.id; });
          app.openModal('Kumpulkan Tugas: ' + (task ? task.title : ''), `
            <form id="stu-subm-form" class="form-stack">
              <div class="form-group"><label>Jawaban / Catatan Tugas *</label><textarea name="answerText" required>${io.escHtml(existing ? existing.answerText : '')}</textarea></div>
              <div class="form-group"><label>Link Google Drive / Dokumen (Opsional)</label><input type="url" name="linkUrl" value="${io.escHtml(existing ? existing.linkUrl : '')}" placeholder="https://..." /></div>
              <button type="submit" class="btn btn-primary">Kirim Jawaban Tugas</button>
            </form>
          `);
          setTimeout(function () {
            document.getElementById('stu-subm-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              const fd = new FormData(e.target);
              const st = db.getState();
              const target = st.taskSubmissions.find(function (sb) { return sb.taskId === tid && sb.studentId === student.id; });
              if (target) {
                target.answerText = String(fd.get('answerText')).trim();
                target.linkUrl = String(fd.get('linkUrl') || '').trim();
                target.submittedAt = new Date().toISOString();
              } else {
                st.taskSubmissions.push({
                  id: db.uid('SUBM'),
                  taskId: tid,
                  studentId: student.id,
                  answerText: String(fd.get('answerText')).trim(),
                  linkUrl: String(fd.get('linkUrl') || '').trim(),
                  submittedAt: new Date().toISOString(),
                  score: null,
                  feedback: ''
                });
              }
              await db.saveState(st);
              app.closeModal();
              app.toast('Jawaban tugas berhasil dikirim!', 'success');
              render();
            });
          }, 30);
        });
      });
    } else {
      let draftPhoto = student.photo || '';
      const canEdit = vis.allowProfileEdit !== false;
      body.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div style="display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--border);padding-bottom:12px;margin-bottom:12px;">
              <img id="stu-card-photo" class="avatar-lg" src="${io.escHtml(draftPhoto || db.makeAvatarSvg('SW', '#0d9488'))}" alt="" />
              <div>
                <h3 style="margin:0;color:var(--primary-dark);">${io.escHtml(student.name)}</h3>
                <div class="text-sm text-muted">Kartu Pelajar Digital • ${io.escHtml(state.school.name)}</div>
              </div>
            </div>
            <div class="table-wrap">
              <table>
                <tbody>
                  <tr><th>NISN / NIS</th><td>${io.escHtml(student.nisn)} / ${io.escHtml(student.nis || '-')}</td></tr>
                  <tr><th>Kelas</th><td>${io.escHtml(cls ? cls.name : '-')}</td></tr>
                  <tr><th>Wali Kelas</th><td>${io.escHtml(wali ? wali.name : '-')}</td></tr>
                  <tr><th>Orang Tua / Wali</th><td>${io.escHtml(student.parentName || '-')} (${io.escHtml(student.parentPhone || '-')})</td></tr>
                  <tr><th>Alamat</th><td>${io.escHtml(student.address || '-')}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <h3 style="margin-top:0;color:var(--primary-dark);">Pengaturan Foto Profil Siswa</h3>
            ${canEdit ? `
              <form id="stu-prof-form" class="form-stack">
                <div class="upload-box">
                  <label style="font-weight:700;font-size:.85rem;display:block;margin-bottom:6px;">Upload / Ganti Foto Profil</label>
                  <input type="file" id="stu-prof-photo" accept="image/*" />
                </div>
                <div class="form-group"><label>No. HP Orang Tua / Siswa</label><input name="parentPhone" value="${io.escHtml(student.parentPhone || '')}" /></div>
                <div class="form-group"><label>Alamat Lengkap</label><textarea name="address">${io.escHtml(student.address || '')}</textarea></div>
                <button type="submit" class="btn btn-primary">💾 Simpan Perubahan Profil</button>
              </form>
            ` : `<div class="alert alert-warning">Pengaturan ubah foto profil siswa saat ini dinonaktifkan oleh Admin Madrasah.</div>`}
          </div>
        </div>
      `;

      if (canEdit) {
        const fileIn = body.querySelector('#stu-prof-photo');
        fileIn.addEventListener('change', async function (e) {
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          const res = await io.readAndCompressFile(f, 500, 0.82);
          draftPhoto = res.dataUrl;
          body.querySelector('#stu-card-photo').src = draftPhoto;
        });
        body.querySelector('#stu-prof-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          const fd = new FormData(e.target);
          const st = db.getState();
          const target = st.students.find(function (s) { return s.id === student.id; });
          if (target) {
            if (draftPhoto) target.photo = draftPhoto;
            target.parentPhone = String(fd.get('parentPhone') || '').trim();
            target.address = String(fd.get('address') || '').trim();
          }
          await db.saveState(st);
          app.toast('Foto profil & data Anda berhasil diperbarui!', 'success');
          render();
        });
      }
    }
  }

  global.MTsStudent = { render: render };
})(window);
