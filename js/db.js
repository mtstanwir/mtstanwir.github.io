/**
 * MTs Tanwirul Qulub - Database & Persistence Layer
 * Primary: IndexedDB (supports large offline data & uploaded documents/photos)
 * Fallback: localStorage (if IndexedDB is unavailable in restricted contexts)
 * Optional Cloud Sync: Google Apps Script Web App or Supabase REST API
 */
(function (global) {
  'use strict';

  const DB_NAME = 'MTsTQ_DB';
  const DB_VERSION = 1;
  const STORE_STATE = 'app_state';
  const STORE_FILES = 'app_files';
  const STATE_KEY = 'main_data';
  const SESSION_KEY = 'mtstq_session_v1';
  const LS_FALLBACK_KEY = 'mtstq_fallback_state_v1';

  // Pure JS SHA-256 so hashing works on file://, http://, https://, and Android WebView
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';
    var words = [];
    var asciiBitLength = ascii[lengthProperty] * 8;
    var hash = sha256.h = sha256.h || [];
    var k = sha256.k = sha256.k || [];
    var primeCounter = k[lengthProperty];
    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii[lengthProperty] % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i++) {
      j = ascii.charCodeAt(i);
      if (j >> 8) return '';
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words[lengthProperty]] = ((asciiBitLength / maxWord) | 0);
    words[words[lengthProperty]] = (asciiBitLength);
    for (j = 0; j < words[lengthProperty];) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ ((~e) & hash[6]))
          + k[i]
          + (w[i] = (i < 16) ? w[i] : (
            w[i - 16]
            + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
            + w[i - 7]
            + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
          + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }
      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }
    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(plain) {
    return sha256('MTsTQ_SALT_2026::' + String(plain || ''));
  }

  function svgDataUrl(svg) {
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg.trim());
  }

  const DEFAULT_LOGO = svgDataUrl(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f5132"/>
          <stop offset="100%" stop-color="#198754"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" rx="26" fill="url(#g)"/>
      <polygon points="60,12 74,36 102,36 86,60 102,84 74,84 60,108 46,84 18,84 34,60 18,36 46,36" fill="#f59e0b" opacity="0.9"/>
      <circle cx="60" cy="60" r="26" fill="#0f5132" stroke="#ffffff" stroke-width="3"/>
      <path d="M46 53 L60 44 L74 53 L74 68 C74 71 60 76 60 76 C60 76 46 71 46 68 Z" fill="none" stroke="#fef3c7" stroke-width="2.5"/>
      <text x="60" y="64" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="#ffffff" text-anchor="middle">MTs</text>
    </svg>
  `);

  function escapeXml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function makeGallerySvg(title, bg1, bg2, iconText) {
    return svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${bg1}"/>
            <stop offset="100%" stop-color="${bg2}"/>
          </linearGradient>
        </defs>
        <rect width="800" height="500" fill="url(#bg)"/>
        <circle cx="680" cy="90" r="120" fill="#ffffff" opacity="0.08"/>
        <circle cx="130" cy="420" r="160" fill="#ffffff" opacity="0.06"/>
        <text x="400" y="220" font-family="Arial, sans-serif" font-size="72" text-anchor="middle" fill="#ffffff">${escapeXml(iconText)}</text>
        <text x="400" y="305" font-family="Arial, sans-serif" font-size="28" font-weight="bold" text-anchor="middle" fill="#ffffff">${escapeXml(title)}</text>
        <text x="400" y="345" font-family="Arial, sans-serif" font-size="18" text-anchor="middle" fill="#e2e8f0">MTs Tanwirul Qulub • Sungelebak, Karanggeneng</text>
      </svg>
    `);
  }

  function makeAvatarSvg(initials, bg) {
    return svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
        <rect width="160" height="160" rx="80" fill="${bg}"/>
        <text x="80" y="94" font-family="Arial, sans-serif" font-size="52" font-weight="bold" fill="#ffffff" text-anchor="middle">${initials}</text>
      </svg>
    `);
  }

  const DEFAULT_THEME = {
    primary: '#0f5132',
    primaryDark: '#0a3622',
    accent: '#d97706',
    bg: '#f3f7f4',
    bgMode: 'solid',
    bgColor2: '#dfece4',
    bgOpacity: 100,
    surface: '#ffffff',
    text: '#16241d',
    headerBg: '#ffffff',
    footerBg: '#0d2b1d',
    heroBgMode: 'gradient',
    heroBgColor1: '#0a3622',
    heroBgColor2: '#166534',
    heroBgAngle: 115,
    heroBgOpacity: 78,
    heroBgBlurMode: 'clear',
    heroBgBlur: 0
  };

  const DEFAULT_VISIBILITY = {
    student: {
      fees: true,
      attendance: true,
      grades: true,
      tasks: true,
      card: true,
      allowProfileEdit: true
    },
    teacher: {
      grades: true,
      ekskul: true,
      tasks: true,
      attendance: true,
      allowProfileEdit: true
    }
  };

  function getDefaultPpdbFormFields() {
    return [
      { key: 'fullName', label: 'Nama Lengkap Calon Siswa', section: 'student', type: 'text', required: true, enabled: true, placeholder: 'Sesuai Akta / Ijazah', system: true },
      { key: 'nisn', label: 'NISN', section: 'student', type: 'text', required: false, enabled: true, placeholder: '10 digit NISN', system: true },
      { key: 'nik', label: 'NIK Calon Siswa', section: 'student', type: 'text', required: true, enabled: true, placeholder: '16 digit NIK sesuai KK', system: true },
      { key: 'birthPlace', label: 'Tempat Lahir', section: 'student', type: 'text', required: true, enabled: true, placeholder: 'Contoh: Lamongan', system: true },
      { key: 'birthDate', label: 'Tanggal Lahir', section: 'student', type: 'date', required: true, enabled: true, placeholder: '', system: true },
      { key: 'gender', label: 'Jenis Kelamin', section: 'student', type: 'select', options: ['Laki-laki|L', 'Perempuan|P'], required: true, enabled: true, system: true },
      { key: 'childOrder', label: 'Anak Ke-', section: 'student', type: 'number', required: false, enabled: true, placeholder: '1', system: true },
      { key: 'originSchool', label: 'Asal Sekolah (SD / MI)', section: 'student', type: 'text', required: true, enabled: true, placeholder: 'Contoh: MI Tanwirul Qulub', system: true },
      { key: 'phone', label: 'No. HP / WhatsApp Aktif', section: 'student', type: 'tel', required: true, enabled: true, placeholder: '08xxxxxxxxxx', system: true },
      { key: 'address', label: 'Alamat Lengkap (Dusun, RT/RW, Desa, Kec, Kab)', section: 'student', type: 'textarea', required: true, enabled: true, placeholder: 'Desa Sungelebak RT 01 RW 01, Karanggeneng, Lamongan', system: true },
      { key: 'fatherName', label: 'Nama Ayah Kandung', section: 'parents', type: 'text', required: true, enabled: true, placeholder: '', system: true },
      { key: 'fatherJob', label: 'Pekerjaan Ayah', section: 'parents', type: 'text', required: false, enabled: true, placeholder: 'Petani / Wiraswasta / Guru', system: true },
      { key: 'fatherPhone', label: 'No. HP Ayah', section: 'parents', type: 'tel', required: true, enabled: true, placeholder: '08xxxxxxxxxx', system: true },
      { key: 'motherName', label: 'Nama Ibu Kandung', section: 'parents', type: 'text', required: true, enabled: true, placeholder: '', system: true },
      { key: 'motherJob', label: 'Pekerjaan Ibu', section: 'parents', type: 'text', required: false, enabled: true, placeholder: 'Ibu Rumah Tangga / Pedagang', system: true },
      { key: 'motherPhone', label: 'No. HP Ibu', section: 'parents', type: 'tel', required: false, enabled: true, placeholder: '08xxxxxxxxxx', system: true },
      { key: 'income', label: 'Penghasilan Orang Tua / Bulan', section: 'parents', type: 'select', options: ['Kurang dari Rp 1.500.000', 'Rp 1.500.000 - Rp 3.000.000', 'Rp 3.000.000 - Rp 5.000.000', 'Lebih dari Rp 5.000.000'], required: false, enabled: true, system: true },
      { key: 'guardianName', label: 'Nama Wali (Jika tinggal dengan wali)', section: 'parents', type: 'text', required: false, enabled: true, placeholder: 'Opsional', system: true }
    ];
  }

  const DEFAULT_FIREBASE_URL = 'https://mtstanwir-default-rtdb.firebaseio.com';
  const DEFAULT_CLOUD_SYNC = {
    enabled: true,
    provider: 'firebase', // 'firebase' | 'gas' | 'supabase'
    endpointUrl: DEFAULT_FIREBASE_URL,
    apiKey: '',
    autoSync: true,
    lastSyncAt: ''
  };

  function createSeedData() {
    const today = new Date().toISOString().slice(0, 10);
    return {
      meta: {
        schemaVersion: 6,
        appVersion: '1.6.2',
        lastUpdated: '2026-01-01T00:00:00.000Z',
        isSeed: true,
        cloudSync: Object.assign({}, DEFAULT_CLOUD_SYNC)
      },
      theme: Object.assign({}, DEFAULT_THEME),
      visibility: JSON.parse(JSON.stringify(DEFAULT_VISIBILITY)),
      school: {
        name: 'MTs. TANWIRUL QULUB',
        tagline: 'Mencetak Generasi Qur’ani, Berakhlakul Karimah, Cerdas, dan Terampil',
        showAddressOnHome: true,
        showHeroSlideshow: true,
        showHeroSlideshowMobile: true,
        heroBgDisplayMode: 'single',
        heroBgSlides: [],
        nameSize: 38,
        taglineSize: 16,
        addressSize: 14,
        npsn: '20582900',
        accreditation: 'Terakreditasi A',
        address: 'Desa Sungelebak, Kecamatan Karanggeneng, Kabupaten Lamongan',
        postalCode: '62254',
        province: 'Jawa Timur',
        phone: '085732221819',
        email: 'info@mtstanwirulqulub.sch.id',
        website: 'https://mtstanwirulqulub.sch.id',
        logo: DEFAULT_LOGO,
        heroBg: 'assets/images/hero-bg.jpg',
        headmaster: 'K.H. Ahmad Sholeh, M.Pd.I',
        vision: 'Terwujudnya peserta didik yang unggul dalam prestasi akademik, kokoh dalam iman dan takwa, berakhlak mulia berhaluan Ahlussunnah wal Jamaah, serta terampil menghadapi era digital.',
        missions: [
          'Menyelenggarakan pembelajaran aktif, inovatif, dan berbasis nilai-nilai keislaman.',
          'Membiasakan budaya ibadah, literasi Al-Qur’an, dan akhlakul karimah dalam keseharian.',
          'Mengembangkan bakat dan minat siswa melalui kegiatan ekstrakurikuler keagamaan, seni, dan olahraga.',
          'Menerapkan tata kelola madrasah berbasis teknologi informasi yang transparan dan akuntabel.'
        ],
        history: 'MTs Tanwirul Qulub berdiri sebagai wujud komitmen masyarakat dan tokoh ulama Desa Sungelebak, Kecamatan Karanggeneng, Kabupaten Lamongan dalam menyediakan pendidikan tingkat menengah pertama berciri khas Islam yang berkualitas dan terjangkau.',
        facilities: [
          'Ruang Kelas Nyaman & Multimedia',
          'Masjid / Musholla Madrasah',
          'Laboratorium Komputer & IPA',
          'Perpustakaan Digital & Cetak',
          'Lapangan Olahraga Serbaguna',
          'Area Parkir & Koperasi Siswa'
        ]
      },
      ppdbConfig: {
        pageTitle: 'PPDB Online MTs Tanwirul Qulub',
        academicYear: '2026/2027',
        isOpen: true,
        showSummaryOnPublic: true,
        scheduleText: 'Gelombang 1: 1 Januari – 31 Maret 2026 | Gelombang 2: 1 April – 15 Juli 2026',
        quota: 120,
        tracks: ['Reguler', 'Prestasi Akademik/Non-Akademik', 'Tahfidz Al-Qur’an', 'Afirmasi / Yatim'],
        requirements: [
          'Mengisi formulir pendaftaran online secara lengkap dan benar',
          'Foto / Scan Kartu Keluarga (KK)',
          'Foto / Scan Ijazah SD/MI atau Surat Keterangan Lulus (SKL)',
          'Foto / Scan Akta Kelahiran',
          'Pas Foto berwarna terbaru ukuran 3x4 (background merah/biru)',
          'Sertifikat / Piagam Prestasi (khusus jalur Prestasi / Tahfidz)'
        ],
        showPhotoOnCard: true,
        formFields: getDefaultPpdbFormFields(),
        requiredDocs: [
          { key: 'kk', label: 'Foto / Scan Kartu Keluarga (KK)', required: true, enabled: true },
          { key: 'ijazah', label: 'Foto / Scan Ijazah SD/MI atau SKL', required: true, enabled: true },
          { key: 'akta', label: 'Foto / Scan Akta Kelahiran', required: true, enabled: true },
          { key: 'foto', label: 'Pas Foto Calon Siswa (3x4)', required: true, enabled: true },
          { key: 'pendukung', label: 'Piagam / Dokumen Pendukung (Opsional)', required: false, enabled: true }
        ],
        contacts: [
          { id: 'C1', name: 'Bpk. Mahfudli', role: 'Ketua Panitia PPDB', phone: '085732221819' },
          { id: 'C2', name: 'Bpk. Ahmad Fuad Fanani', role: 'Sekretaris PPDB', phone: '085733465891' },
          { id: 'C3', name: 'Bpk. Moh. As\'ad Hasan', role: 'Layanan Informasi & Berkas', phone: '085755541630' }
        ],
        nextNumber: 3
      },
      classes: [
        { id: 'CLS-7A', name: 'VII-A', level: 'VII', room: 'Gedung A Lt. 1' },
        { id: 'CLS-7B', name: 'VII-B', level: 'VII', room: 'Gedung A Lt. 1' },
        { id: 'CLS-8A', name: 'VIII-A', level: 'VIII', room: 'Gedung A Lt. 2' },
        { id: 'CLS-9A', name: 'IX-A', level: 'IX', room: 'Gedung B Lt. 1' }
      ],
      subjects: [
        { id: 'SUB-QH', code: 'QH', name: 'Al-Qur’an Hadits' },
        { id: 'SUB-AA', code: 'AA', name: 'Akidah Akhlak' },
        { id: 'SUB-FQ', code: 'FQ', name: 'Fiqih' },
        { id: 'SUB-MTK', code: 'MTK', name: 'Matematika' },
        { id: 'SUB-IND', code: 'IND', name: 'Bahasa Indonesia' },
        { id: 'SUB-ING', code: 'ING', name: 'Bahasa Inggris' },
        { id: 'SUB-ARB', code: 'ARB', name: 'Bahasa Arab' },
        { id: 'SUB-IPA', code: 'IPA', name: 'Ilmu Pengetahuan Alam' },
        { id: 'SUB-INF', code: 'INF', name: 'Informatika' }
      ],
      extracurriculars: [
        { id: 'EKS-1', name: 'Pramuka', coachTeacherId: 'T002', schedule: 'Jumat, 14.30 WIB', description: 'Pembinaan karakter, kemandirian, dan keterampilan kepanduan.' },
        { id: 'EKS-2', name: 'Hadrah Al-Banjari', coachTeacherId: 'T003', schedule: 'Sabtu, 13.30 WIB', description: 'Seni musik Islami sholawat banjari untuk syiar dan lomba.' },
        { id: 'EKS-3', name: 'Tahfidz & Qiro’ah', coachTeacherId: 'T001', schedule: 'Selasa & Kamis, 06.30 WIB', description: 'Program hafalan juz 30 dan seni baca Al-Qur’an.' },
        { id: 'EKS-4', name: 'Pencak Silat Pagar Nusa', coachTeacherId: 'T002', schedule: 'Minggu, 08.00 WIB', description: 'Bela diri tradisional NU untuk ketangkasan dan prestasi.' }
      ],
      teachers: [
        {
          id: 'T001',
          nip: '198204152010011001',
          name: 'Bpk. Mahfudli, S.Pd.I',
          position: 'Waka Kurikulum & Wali Kelas',
          isWaliKelas: true,
          waliKelasId: 'CLS-7A',
          subjectIds: ['SUB-QH', 'SUB-AA'],
          phone: '085732221819',
          email: 'mahfudli@mtstanwirulqulub.sch.id',
          education: 'S1 Pendidikan Agama Islam',
          bio: 'Mengajar Al-Qur’an Hadits dan membina program Tahfidz madrasah.',
          photo: makeAvatarSvg('MF', '#0f5132')
        },
        {
          id: 'T002',
          nip: '198709212014021002',
          name: 'Bpk. Ahmad Fuad Fanani, S.Pd',
          position: 'Guru Mapel & Pembina Ekskul',
          isWaliKelas: false,
          waliKelasId: '',
          subjectIds: ['SUB-MTK', 'SUB-INF'],
          phone: '085733465891',
          email: 'fuad@mtstanwirulqulub.sch.id',
          education: 'S1 Pendidikan Matematika',
          bio: 'Pengampu Matematika dan Informatika serta Koordinator IT Madrasah.',
          photo: makeAvatarSvg('AF', '#1d4ed8')
        },
        {
          id: 'T003',
          nip: '199003102016031003',
          name: 'Bpk. Moh. As\'ad Hasan, S.Pd.I',
          position: 'Wali Kelas VII-B',
          isWaliKelas: true,
          waliKelasId: 'CLS-7B',
          subjectIds: ['SUB-FQ', 'SUB-ARB'],
          phone: '085755541630',
          email: 'asad@mtstanwirulqulub.sch.id',
          education: 'S1 Pendidikan Bahasa Arab',
          bio: 'Mengajar Fiqih, Bahasa Arab, serta membina tim Hadrah Al-Banjari.',
          photo: makeAvatarSvg('AH', '#b45309')
        },
        {
          id: 'T004',
          nip: '198511042012012004',
          name: 'Ibu Siti Nurul Hidayah, S.Pd',
          position: 'Wali Kelas VIII-A',
          isWaliKelas: true,
          waliKelasId: 'CLS-8A',
          subjectIds: ['SUB-IND', 'SUB-ING'],
          phone: '085700001122',
          email: 'nurul@mtstanwirulqulub.sch.id',
          education: 'S1 Pendidikan Bahasa Inggris',
          bio: 'Guru Bahasa Indonesia dan Bahasa Inggris yang aktif membimbing literasi siswa.',
          photo: makeAvatarSvg('NH', '#7c3aed')
        }
      ],
      students: [
        {
          id: 'S001',
          nisn: '0091234501',
          nis: '2026001',
          name: 'Ahmad Fajar Pratama',
          gender: 'L',
          birthPlace: 'Lamongan',
          birthDate: '2013-05-14',
          classId: 'CLS-7A',
          parentName: 'Bpk. H. Abdul Karim',
          parentPhone: '085611112222',
          address: 'Dusun Sungelebak RT 02 RW 01, Karanggeneng, Lamongan',
          extracurricularIds: ['EKS-1', 'EKS-3'],
          photo: makeAvatarSvg('AF', '#0d9488')
        },
        {
          id: 'S002',
          nisn: '0091234502',
          nis: '2026002',
          name: 'Siti Aisyah Rahmawati',
          gender: 'P',
          birthPlace: 'Lamongan',
          birthDate: '2013-08-22',
          classId: 'CLS-7A',
          parentName: 'Ibu Hj. Fatimah',
          parentPhone: '085633334444',
          address: 'Desa Sungelebak RT 04 RW 02, Karanggeneng, Lamongan',
          extracurricularIds: ['EKS-2', 'EKS-3'],
          photo: makeAvatarSvg('SA', '#be185d')
        },
        {
          id: 'S003',
          nisn: '0091234503',
          nis: '2026003',
          name: 'Muhammad Rizqi Maulana',
          gender: 'L',
          birthPlace: 'Lamongan',
          birthDate: '2013-02-11',
          classId: 'CLS-7B',
          parentName: 'Bpk. Sutrisno',
          parentPhone: '085655556666',
          address: 'Desa Karanggeneng, Lamongan',
          extracurricularIds: ['EKS-4'],
          photo: makeAvatarSvg('MR', '#0369a1')
        },
        {
          id: 'S004',
          nisn: '0081234504',
          nis: '2025014',
          name: 'Nadia Putri Azzahra',
          gender: 'P',
          birthPlace: 'Lamongan',
          birthDate: '2012-11-03',
          classId: 'CLS-8A',
          parentName: 'Bpk. Zainul Arifin',
          parentPhone: '085677778888',
          address: 'Desa Kendalkemlagi, Karanggeneng, Lamongan',
          extracurricularIds: ['EKS-1', 'EKS-2'],
          photo: makeAvatarSvg('NP', '#6d28d9')
        }
      ],
      users: [
        {
          id: 'U-ADMIN',
          username: 'admin',
          passwordHash: hashPassword('admin123'),
          role: 'admin',
          name: 'Administrator Madrasah',
          refId: '',
          active: true,
          createdAt: '2026-01-01'
        },
        {
          id: 'U-T001',
          username: 'guru1',
          passwordHash: hashPassword('guru123'),
          role: 'teacher',
          name: 'Bpk. Mahfudli, S.Pd.I',
          refId: 'T001',
          active: true,
          createdAt: '2026-01-01'
        },
        {
          id: 'U-T002',
          username: 'guru2',
          passwordHash: hashPassword('guru123'),
          role: 'teacher',
          name: 'Bpk. Ahmad Fuad Fanani, S.Pd',
          refId: 'T002',
          active: true,
          createdAt: '2026-01-01'
        },
        {
          id: 'U-T003',
          username: 'guru3',
          passwordHash: hashPassword('guru123'),
          role: 'teacher',
          name: 'Bpk. Moh. As\'ad Hasan, S.Pd.I',
          refId: 'T003',
          active: true,
          createdAt: '2026-01-01'
        },
        {
          id: 'U-S001',
          username: 'siswa1',
          passwordHash: hashPassword('siswa123'),
          role: 'student',
          name: 'Ahmad Fajar Pratama',
          refId: 'S001',
          active: true,
          createdAt: '2026-01-01'
        },
        {
          id: 'U-S002',
          username: 'siswa2',
          passwordHash: hashPassword('siswa123'),
          role: 'student',
          name: 'Siti Aisyah Rahmawati',
          refId: 'S002',
          active: true,
          createdAt: '2026-01-01'
        },
        {
          id: 'U-S003',
          username: 'siswa3',
          passwordHash: hashPassword('siswa123'),
          role: 'student',
          name: 'Muhammad Rizqi Maulana',
          refId: 'S003',
          active: true,
          createdAt: '2026-01-01'
        }
      ],
      posts: [
        {
          id: 'POST-1',
          title: 'Penerimaan Peserta Didik Baru (PPDB) Tahun Ajaran 2026/2027 Resmi Dibuka!',
          category: 'PPDB',
          date: '2026-12-10',
          author: 'Panitia PPDB',
          pinned: true,
          image: makeGallerySvg('PPDB 2026/2027 Resmi Dibuka', '#0f5132', '#198754', '🎓'),
          summary: 'MTs Tanwirul Qulub Sungelebak membuka pendaftaran siswa baru jalur Reguler, Prestasi, Tahfidz, dan Afirmasi secara online maupun langsung.',
          content: 'Assalamu’alaikum Warahmatullahi Wabarakatuh.\n\nMTs Tanwirul Qulub Desa Sungelebak, Kecamatan Karanggeneng, Kabupaten Lamongan mengundang putra-putri terbaik lulusan SD/MI untuk bergabung pada Tahun Ajaran 2026/2027.\n\nPendaftaran dapat dilakukan langsung melalui halaman PPDB Online di website ini dengan mengunggah persyaratan (KK, Ijazah/SKL, Akta Kelahiran, dan Pas Foto). Setelah mendaftar, calon siswa otomatis mendapatkan Nomor Pendaftaran dan Kartu Bukti Pendaftaran.\n\nInformasi lebih lanjut silakan menghubungi Panitia: Bpk. Mahfudli (085732221819), Bpk. Ahmad Fuad Fanani (085733465891), atau Bpk. Moh. As\'ad Hasan (085755541630).'
        },
        {
          id: 'POST-2',
          title: 'Raih Juara 1 Lomba Hadrah Al-Banjari Tingkat Kabupaten Lamongan',
          category: 'Prestasi',
          date: '2026-12-05',
          author: 'Humas Madrasah',
          pinned: false,
          image: makeGallerySvg('Juara 1 Hadrah Al-Banjari', '#92400e', '#d97706', '🏆'),
          summary: 'Tim Hadrah Tanwirul Qulub kembali mengharumkan nama madrasah dalam ajang Festival Sholawat Pelajar Lamongan.',
          content: 'Alhamdulillah, grup Hadrah Al-Banjari MTs Tanwirul Qulub di bawah bimbingan Bpk. Moh. As\'ad Hasan berhasil meraih Juara 1 pada Festival Seni Islami tingkat MTs/SMP se-Kabupaten Lamongan.\n\nSemoga prestasi ini menjadi motivasi bagi seluruh siswa untuk terus berkarya dan mencintai sholawat Nabi.'
        },
        {
          id: 'POST-3',
          title: 'Jadwal Penilaian Akhir Semester (PAS) & Pembagian Rapor Digital',
          category: 'Akademik',
          date: '2026-12-01',
          author: 'Waka Kurikulum',
          pinned: false,
          image: makeGallerySvg('Informasi Akademik & PAS', '#1e3a8a', '#2563eb', '📚'),
          summary: 'Siswa dapat memantau nilai akademik, nilai ekstrakurikuler, absensi, dan rincian administrasi melalui akun login masing-masing.',
          content: 'Kepada seluruh siswa dan wali murid MTs Tanwirul Qulub, nilai Penilaian Akhir Semester serta rekap absensi dan status administrasi biaya dapat dilihat langsung melalui menu Login Siswa dengan akun yang telah dibagikan oleh Admin Madrasah.'
        }
      ],
      gallery: [
        {
          id: 'GAL-1',
          title: 'Penampilan Danton & Variasi Baris-Berbaris Pramuka',
          category: 'Ekstrakurikuler',
          date: '2026-11-20',
          description: 'Komandan peleton Pramuka MTs Tanwirul Qulub memimpin pasukan dengan penuh semangat dan kedisiplinan pada ajang lomba tingkat daerah.',
          image: 'assets/images/kegiatan-1.jpg'
        },
        {
          id: 'GAL-2',
          title: 'Aksi Kompak Pasukan LKBB Pramuka Madrasah',
          category: 'Prestasi',
          date: '2026-11-18',
          description: 'Kekompakan gerakan variasi formasi regu Pramuka putra dan putri MTs Tanwirul Qulub di lapangan utama.',
          image: 'assets/images/kegiatan-2.jpg'
        },
        {
          id: 'GAL-3',
          title: 'Atraksi Formasi Semaphore Pramuka',
          category: 'Ekstrakurikuler',
          date: '2026-11-15',
          description: 'Penampilan kolaborasi semaphore dan kekompakan piramida regu penggalang dalam semarak festival kepramukaan.',
          image: 'assets/images/kegiatan-3.jpg'
        },
        {
          id: 'GAL-4',
          title: 'Pentas Seni & Tari Kreasi Pramuka Putri',
          category: 'Seni & Budaya',
          date: '2026-11-10',
          description: 'Kreativitas seni tari kreasi siswa putri MTs Tanwirul Qulub yang memadukan busana pramuka dan selendang nusantara.',
          image: 'assets/images/kegiatan-4.jpg'
        },
        {
          id: 'GAL-5',
          title: 'Lomba Pionering & Konstruksi Tongkat Pramuka',
          category: 'Ekstrakurikuler',
          date: '2026-11-05',
          description: 'Melatih ketangkasan tali-temali, kerja sama tim, dan ketelitian dalam merakit menara pionering.',
          image: 'assets/images/kegiatan-5.jpg'
        }
      ],
      calendar: [
        { id: 'CAL-1', date: '2026-12-20', title: 'Pembagian Rapor Semester Ganjil', category: 'Akademik' },
        { id: 'CAL-2', date: '2027-01-04', title: 'Awal Masuk Semester Genap & Pembukaan PPDB Gel. 1', category: 'PPDB' },
        { id: 'CAL-3', date: '2027-02-15', title: 'Peringatan Isra Mi’raj & Lomba Keagamaan', category: 'Keagamaan' }
      ],
      ppdbApplicants: [
        {
          id: 'PPDB-2026-0001',
          regNumber: 'PPDB-2026-0001',
          createdAt: '2026-12-08T09:15:00.000Z',
          track: 'Reguler',
          status: 'Diterima',
          student: {
            fullName: 'Muhammad Ilham Saputra',
            nisn: '0109988771',
            nik: '3524120506140001',
            birthPlace: 'Lamongan',
            birthDate: '2014-06-05',
            gender: 'L',
            childOrder: '2',
            originSchool: 'MI Tanwirul Qulub Sungelebak',
            phone: '085712340001',
            address: 'Desa Sungelebak RT 01 RW 01, Kec. Karanggeneng, Kab. Lamongan'
          },
          parents: {
            fatherName: 'Bpk. Slamet Riyadi',
            fatherJob: 'Petani',
            fatherPhone: '085712340001',
            motherName: 'Ibu Aminah',
            motherJob: 'Ibu Rumah Tangga',
            motherPhone: '085712340002',
            income: 'Rp 1.500.000 - Rp 3.000.000',
            guardianName: '-'
          },
          documents: {}
        },
        {
          id: 'PPDB-2026-0002',
          regNumber: 'PPDB-2026-0002',
          createdAt: '2026-12-11T13:40:00.000Z',
          track: 'Tahfidz Al-Qur’an',
          status: 'Menunggu Verifikasi',
          student: {
            fullName: 'Zahra Khairunnisa',
            nisn: '0109988772',
            nik: '3524121409140002',
            birthPlace: 'Lamongan',
            birthDate: '2014-09-14',
            gender: 'P',
            childOrder: '1',
            originSchool: 'SDN Sungelebak',
            phone: '085722334455',
            address: 'Desa Sungelebak RT 03 RW 02, Kec. Karanggeneng, Kab. Lamongan'
          },
          parents: {
            fatherName: 'Bpk. Mustofa',
            fatherJob: 'Wiraswasta',
            fatherPhone: '085722334455',
            motherName: 'Ibu Khadijah',
            motherJob: 'Pedagang',
            motherPhone: '085722334456',
            income: 'Rp 3.000.000 - Rp 5.000.000',
            guardianName: '-'
          },
          documents: {}
        }
      ],
      fees: [
        { id: 'FEE-1', studentId: 'S001', title: 'Syahriah / SPP Desember 2026', category: 'SPP', amount: 125000, paidAmount: 125000, status: 'Lunas', dueDate: '2026-12-10', notes: 'Dibayar tunai ke bendahara' },
        { id: 'FEE-2', studentId: 'S001', title: 'LKS & Modul Semester Genap', category: 'Buku/LKS', amount: 180000, paidAmount: 100000, status: 'Cicilan', dueDate: '2026-12-25', notes: 'Sudah DP Rp 100.000' },
        { id: 'FEE-3', studentId: 'S001', title: 'Infaq Pengembangan Madrasah', category: 'Pengembangan', amount: 350000, paidAmount: 0, status: 'Belum Lunas', dueDate: '2027-01-15', notes: 'Dapat dicicil 2x' },
        { id: 'FEE-4', studentId: 'S002', title: 'Syahriah / SPP Desember 2026', category: 'SPP', amount: 125000, paidAmount: 125000, status: 'Lunas', dueDate: '2026-12-10', notes: 'Lunas' },
        { id: 'FEE-5', studentId: 'S002', title: 'Seragam Olahraga & Batik', category: 'Seragam', amount: 250000, paidAmount: 250000, status: 'Lunas', dueDate: '2026-11-20', notes: 'Lunas' },
        { id: 'FEE-6', studentId: 'S003', title: 'Syahriah / SPP Desember 2026', category: 'SPP', amount: 125000, paidAmount: 0, status: 'Belum Lunas', dueDate: '2026-12-10', notes: 'Mohon segera diselesaikan' }
      ],
      attendance: [
        { id: 'ATT-1', date: today, classId: 'CLS-7A', studentId: 'S001', status: 'Hadir', note: '', updatedBy: 'T001' },
        { id: 'ATT-2', date: today, classId: 'CLS-7A', studentId: 'S002', status: 'Hadir', note: '', updatedBy: 'T001' },
        { id: 'ATT-3', date: '2026-12-14', classId: 'CLS-7A', studentId: 'S001', status: 'Hadir', note: '', updatedBy: 'T001' },
        { id: 'ATT-4', date: '2026-12-14', classId: 'CLS-7A', studentId: 'S002', status: 'Izin', note: 'Acara keluarga', updatedBy: 'T001' },
        { id: 'ATT-5', date: '2026-12-13', classId: 'CLS-7A', studentId: 'S001', status: 'Sakit', note: 'Surat izin orang tua', updatedBy: 'T001' },
        { id: 'ATT-6', date: '2026-12-13', classId: 'CLS-7A', studentId: 'S002', status: 'Hadir', note: '', updatedBy: 'T001' },
        { id: 'ATT-7', date: today, classId: 'CLS-7B', studentId: 'S003', status: 'Hadir', note: '', updatedBy: 'T003' }
      ],
      grades: [
        { id: 'GRD-1', studentId: 'S001', subjectId: 'SUB-QH', classId: 'CLS-7A', tugas: 88, pts: 85, pas: 90, finalScore: 88, predicate: 'B+', note: 'Hafalan sangat baik', teacherId: 'T001' },
        { id: 'GRD-2', studentId: 'S001', subjectId: 'SUB-MTK', classId: 'CLS-7A', tugas: 84, pts: 80, pas: 86, finalScore: 84, predicate: 'B', note: 'Pertahankan ketelitian', teacherId: 'T002' },
        { id: 'GRD-3', studentId: 'S002', subjectId: 'SUB-QH', classId: 'CLS-7A', tugas: 94, pts: 92, pas: 95, finalScore: 94, predicate: 'A', note: 'Tajwid & makhorijul huruf unggul', teacherId: 'T001' },
        { id: 'GRD-4', studentId: 'S002', subjectId: 'SUB-MTK', classId: 'CLS-7A', tugas: 90, pts: 88, pas: 91, finalScore: 90, predicate: 'A', note: 'Sangat aktif di kelas', teacherId: 'T002' },
        { id: 'GRD-5', studentId: 'S003', subjectId: 'SUB-FQ', classId: 'CLS-7B', tugas: 82, pts: 78, pas: 85, finalScore: 82, predicate: 'B', note: 'Baik dalam praktik ibadah', teacherId: 'T003' }
      ],
      ekskulGrades: [
        { id: 'EGR-1', studentId: 'S001', ekskulId: 'EKS-1', score: 'A', note: 'Aktif dalam latihan baris-berbaris', teacherId: 'T002' },
        { id: 'EGR-2', studentId: 'S001', ekskulId: 'EKS-3', score: 'A', note: 'Sudah hafal 15 surat Juz Amma', teacherId: 'T001' },
        { id: 'EGR-3', studentId: 'S002', ekskulId: 'EKS-2', score: 'A', note: 'Vokal utama tim Hadrah', teacherId: 'T003' }
      ],
      tasks: [
        {
          id: 'TSK-1',
          title: 'Menghafal & Menulis Surat Ad-Dhuha beserta Arti',
          subjectId: 'SUB-QH',
          classId: 'CLS-7A',
          teacherId: 'T001',
          dueDate: '2026-12-22',
          description: 'Tulislah QS. Ad-Dhuha ayat 1-11 di buku tugas beserta artinya, lalu setorkan hafalan di kelas atau kirimkan catatan ringkasan tajwidnya.',
          attachmentUrl: '',
          createdAt: '2026-12-10'
        },
        {
          id: 'TSK-2',
          title: 'Latihan Soal Bilangan Bulat & Pecahan',
          subjectId: 'SUB-MTK',
          classId: 'CLS-7A',
          teacherId: 'T002',
          dueDate: '2026-12-24',
          description: 'Kerjakan soal halaman 45 nomor 1 s/d 10 dengan langkah penyelesaian lengkap.',
          attachmentUrl: '',
          createdAt: '2026-12-12'
        }
      ],
      taskSubmissions: [
        {
          id: 'SUBM-1',
          taskId: 'TSK-1',
          studentId: 'S001',
          answerText: 'Sudah menyetorkan hafalan ayat 1-11 di kelas dan mengumpulkan buku tulis tajwid.',
          linkUrl: '',
          submittedAt: '2026-12-13T10:20:00.000Z',
          score: 90,
          feedback: 'Bagus sekali, bacaan mad thabi\'i sudah tepat.'
        }
      ]
    };
  }

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      if (!global.indexedDB) {
        resolve(null);
        return;
      }
      try {
        const req = global.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (e) {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_STATE)) {
            db.createObjectStore(STORE_STATE);
          }
          if (!db.objectStoreNames.contains(STORE_FILES)) {
            db.createObjectStore(STORE_FILES);
          }
        };
        req.onsuccess = function (e) {
          resolve(e.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (err) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function idbGet(storeName, key) {
    return openDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(storeName, 'readonly');
          const store = tx.objectStore(storeName);
          const req = store.get(key);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) {
          resolve(null);
        }
      });
    });
  }

  function idbPut(storeName, key, value) {
    return openDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.put(value, key);
          req.onsuccess = function () { resolve(true); };
          req.onerror = function () { resolve(false); };
        } catch (e) {
          resolve(false);
        }
      });
    });
  }

  function idbDelete(storeName, key) {
    return openDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const req = store.delete(key);
          req.onsuccess = function () { resolve(true); };
          req.onerror = function () { resolve(false); };
        } catch (e) {
          resolve(false);
        }
      });
    });
  }

  function idbGetAllFiles() {
    return openDB().then(function (db) {
      if (!db) return {};
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(STORE_FILES, 'readonly');
          const store = tx.objectStore(STORE_FILES);
          const out = {};
          const req = store.openCursor();
          req.onsuccess = function (e) {
            const cursor = e.target.result;
            if (cursor) {
              out[cursor.key] = cursor.value;
              cursor.continue();
            } else {
              resolve(out);
            }
          };
          req.onerror = function () { resolve({}); };
        } catch (e) {
          resolve({});
        }
      });
    });
  }

  function idbClearFiles() {
    return openDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(STORE_FILES, 'readwrite');
          const req = tx.objectStore(STORE_FILES).clear();
          req.onsuccess = function () { resolve(true); };
          req.onerror = function () { resolve(false); };
        } catch (e) {
          resolve(false);
        }
      });
    });
  }

  let currentState = null;

  async function tryFetchStaticPublishedData() {
    if (!global.location || !/^https?:$/i.test(global.location.protocol)) return null;
    try {
      const res = await fetch('./data/school-data.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      if (json && json.state && json.state.school && json.state.users) {
        return json;
      }
      if (json && json.school && json.users) {
        return { state: json, files: null };
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function toArray(val, fallback) {
    if (Array.isArray(val)) return val.filter(function (x) { return x !== null && x !== undefined; });
    if (val && typeof val === 'object') {
      return Object.keys(val).sort(function (a, b) {
        const na = Number(a), nb = Number(b);
        return (!isNaN(na) && !isNaN(nb)) ? (na - nb) : String(a).localeCompare(String(b));
      }).map(function (k) { return val[k]; }).filter(function (x) { return x !== null && x !== undefined; });
    }
    return Array.isArray(fallback) ? fallback : [];
  }

  function sanitizeState(st) {
    if (!st || typeof st !== 'object') return st;
    st.meta = st.meta || {};
    st.theme = Object.assign({}, DEFAULT_THEME, st.theme || {});
    st.visibility = Object.assign(JSON.parse(JSON.stringify(DEFAULT_VISIBILITY)), st.visibility || {});
    st.visibility.student = Object.assign({}, DEFAULT_VISIBILITY.student, st.visibility.student || {});
    st.visibility.teacher = Object.assign({}, DEFAULT_VISIBILITY.teacher, st.visibility.teacher || {});

    st.school = st.school || {};
    st.school.missions = toArray(st.school.missions, []);
    st.school.facilities = toArray(st.school.facilities, []);
    st.school.heroBgSlides = toArray(st.school.heroBgSlides, []);
    if (typeof st.school.showAddressOnHome === 'undefined') st.school.showAddressOnHome = true;
    if (typeof st.school.showHeroSlideshow === 'undefined') st.school.showHeroSlideshow = true;
    if (typeof st.school.showHeroSlideshowMobile === 'undefined') st.school.showHeroSlideshowMobile = true;
    if (!st.school.heroBgDisplayMode) {
      st.school.heroBgDisplayMode = st.school.heroBg === '' ? 'color' : 'single';
    }

    st.ppdbConfig = st.ppdbConfig || {};
    st.ppdbConfig.academicYear = String(st.ppdbConfig.academicYear || '2026/2027');
    st.ppdbConfig.quota = Math.max(1, Number(st.ppdbConfig.quota) || 120);
    st.ppdbConfig.nextNumber = Math.max(1, Number(st.ppdbConfig.nextNumber) || 1);
    if (typeof st.ppdbConfig.isOpen === 'undefined') st.ppdbConfig.isOpen = true;
    if (typeof st.ppdbConfig.showPhotoOnCard === 'undefined') st.ppdbConfig.showPhotoOnCard = true;
    if (typeof st.ppdbConfig.showSummaryOnPublic === 'undefined') st.ppdbConfig.showSummaryOnPublic = true;
    st.ppdbConfig.tracks = toArray(st.ppdbConfig.tracks, ['Reguler']);
    st.ppdbConfig.requirements = toArray(st.ppdbConfig.requirements, []);
    st.ppdbConfig.contacts = toArray(st.ppdbConfig.contacts, []);
    st.ppdbConfig.requiredDocs = toArray(st.ppdbConfig.requiredDocs, []).map(function (d) {
      return Object.assign({ enabled: true, required: false }, d || {});
    });
    st.ppdbConfig.formFields = st.ppdbConfig.formFields == null
      ? getDefaultPpdbFormFields()
      : toArray(st.ppdbConfig.formFields, []);

    st.users = toArray(st.users, []);
    st.teachers = toArray(st.teachers, []);
    st.students = toArray(st.students, []);
    st.classes = toArray(st.classes, []);
    st.subjects = toArray(st.subjects, []);
    st.extracurriculars = toArray(st.extracurriculars, []);
    st.posts = toArray(st.posts, []);
    st.gallery = toArray(st.gallery, []);
    st.slideshow = toArray(st.slideshow, []);
    st.attendance = toArray(st.attendance, []);
    st.grades = toArray(st.grades, []);
    st.tasks = toArray(st.tasks, []);
    st.fees = toArray(st.fees, []);
    st.calendar = toArray(st.calendar, []);
    st.ppdbApplicants = toArray(st.ppdbApplicants, []).map(function (a) {
      a = a || {};
      a.student = a.student || {};
      a.parents = a.parents || {};
      a.documents = a.documents || {};
      return a;
    });
    return st;
  }

  async function initDB() {
    let loaded = await idbGet(STORE_STATE, STATE_KEY);
    if (!loaded) {
      try {
        const lsRaw = global.localStorage.getItem(LS_FALLBACK_KEY);
        if (lsRaw) loaded = JSON.parse(lsRaw);
      } catch (e) { /* ignore */ }
    }

    const remoteBundle = await tryFetchStaticPublishedData();
    if (remoteBundle && remoteBundle.state) {
      const remoteUpdated = String((remoteBundle.state.meta && remoteBundle.state.meta.lastUpdated) || '');
      const localUpdated = String((loaded && loaded.meta && loaded.meta.lastUpdated) || '');
      if (!loaded || (remoteUpdated && remoteUpdated > localUpdated)) {
        loaded = sanitizeState(remoteBundle.state);
        if (remoteBundle.files && typeof remoteBundle.files === 'object') {
          const entries = Object.entries(remoteBundle.files);
          for (let i = 0; i < entries.length; i++) {
            await saveFile(entries[i][0], entries[i][1]);
          }
        }
        await saveState(loaded, { skipCloud: true, preserveLastUpdated: true });
      }
    }

    if (!loaded || !loaded.school || !loaded.users) {
      loaded = sanitizeState(createSeedData());
      await saveState(loaded, { skipCloud: true, preserveLastUpdated: true });
    } else if (!loaded.meta || (loaded.meta.schemaVersion || 1) < 6) {
      const fresh = createSeedData();
      loaded.meta = loaded.meta || {};
      const prevVer = loaded.meta.schemaVersion || 1;
      loaded.meta.schemaVersion = 6;
      loaded.meta.appVersion = '1.5.3';
      if (prevVer < 2) {
        if (!loaded.school.heroBg) loaded.school.heroBg = fresh.school.heroBg;
        loaded.posts = (loaded.posts || []).map(function (p) {
          if (p.id === 'POST-3') p.image = fresh.posts[2].image;
          return p;
        });
        const hasOnlyDefaultSvgGallery = (loaded.gallery || []).every(function (g) {
          return String(g.image || '').startsWith('data:image/svg+xml');
        });
        if (!loaded.gallery || !loaded.gallery.length || hasOnlyDefaultSvgGallery) {
          loaded.gallery = fresh.gallery;
        }
      }
      loaded.theme = Object.assign({}, DEFAULT_THEME, loaded.theme || {});
      if (!loaded.visibility) loaded.visibility = JSON.parse(JSON.stringify(DEFAULT_VISIBILITY));
      if (typeof loaded.school.showAddressOnHome === 'undefined') loaded.school.showAddressOnHome = true;
      if (typeof loaded.school.nameSize === 'undefined') loaded.school.nameSize = 38;
      if (typeof loaded.school.taglineSize === 'undefined') loaded.school.taglineSize = 16;
      if (typeof loaded.school.addressSize === 'undefined') loaded.school.addressSize = 14;
      if (!loaded.ppdbConfig.pageTitle) loaded.ppdbConfig.pageTitle = 'PPDB Online ' + (loaded.school.name || 'MTs Tanwirul Qulub');
      if (typeof loaded.ppdbConfig.showSummaryOnPublic === 'undefined') loaded.ppdbConfig.showSummaryOnPublic = true;
      if (typeof loaded.ppdbConfig.showPhotoOnCard === 'undefined') loaded.ppdbConfig.showPhotoOnCard = true;
      if (!Array.isArray(loaded.ppdbConfig.formFields) || !loaded.ppdbConfig.formFields.length) {
        loaded.ppdbConfig.formFields = getDefaultPpdbFormFields();
      }
      loaded.ppdbConfig.requiredDocs = (loaded.ppdbConfig.requiredDocs || fresh.ppdbConfig.requiredDocs).map(function (d) {
        return Object.assign({ enabled: true }, d);
      });
      if (!loaded.meta.cloudSync || !loaded.meta.cloudSync.endpointUrl) {
        loaded.meta.cloudSync = Object.assign({}, DEFAULT_CLOUD_SYNC);
      } else if (typeof loaded.meta.cloudSync.autoSync === 'undefined') {
        loaded.meta.cloudSync.autoSync = true;
      }
      loaded = sanitizeState(loaded);
      await saveState(loaded, { skipCloud: true, preserveLastUpdated: true });
    } else {
      loaded = sanitizeState(loaded);
      loaded.meta.appVersion = '1.6.2';
    }

    currentState = loaded;
    initBroadcastChannel();
    return currentState;
  }

  let bc = null;
  const SYNC_PING_KEY = 'mtstq_realtime_ping_v1';
  const realtimeListeners = [];
  let pushTimer = null;
  let pollTimer = null;
  let firebaseSource = null;

  function notifyListeners(payload) {
    realtimeListeners.forEach(function (fn) {
      try { fn(payload); } catch (e) { /* ignore */ }
    });
  }

  function onRealtimeUpdate(fn) {
    if (typeof fn === 'function') realtimeListeners.push(fn);
  }

  function initBroadcastChannel() {
    if (bc) return;
    if (global.BroadcastChannel) {
      try {
        bc = new global.BroadcastChannel('mtstq_realtime_v1');
        bc.onmessage = function (ev) {
          if (!ev || !ev.data || ev.data.type !== 'state_updated') return;
          reloadFromLocalAndNotify(ev.data.newApplicants || [], 'local_tab');
        };
      } catch (e) { /* ignore */ }
    }
    global.addEventListener('storage', function (ev) {
      if (ev.key === SYNC_PING_KEY && ev.newValue) {
        try {
          const info = JSON.parse(ev.newValue);
          reloadFromLocalAndNotify(info.newApplicants || [], 'local_tab');
        } catch (e) { /* ignore */ }
      }
    });
  }

  let pullInFlight = null;
  let pullDebounceTimer = null;

  function buildComparableJson(st) {
    if (!st || typeof st !== 'object') return '';
    try {
      return JSON.stringify(st, function (key, val) {
        if (key === 'lastSyncAt' || key === 'lastUpdated') return undefined;
        return val;
      });
    } catch (e) {
      return '';
    }
  }

  async function reloadFromLocalAndNotify(hintApplicants, source) {
    const prevIds = new Set(((currentState && currentState.ppdbApplicants) || []).map(function (a) { return a.id; }));
    const prevSig = buildComparableJson(currentState);
    let fresh = await idbGet(STORE_STATE, STATE_KEY);
    if (!fresh) {
      try {
        const lsRaw = global.localStorage.getItem(LS_FALLBACK_KEY);
        if (lsRaw) fresh = JSON.parse(lsRaw);
      } catch (e) { /* ignore */ }
    }
    if (!fresh || !fresh.school) return;
    if (buildComparableJson(fresh) === prevSig) return;
    currentState = fresh;
    const added = (fresh.ppdbApplicants || []).filter(function (a) { return !prevIds.has(a.id); });
    const addedList = added.length ? added : hintApplicants;
    notifyListeners({ source: source || 'local', addedApplicants: addedList });
  }

  function broadcastLocalUpdate(newApplicants) {
    const msg = { type: 'state_updated', at: Date.now(), newApplicants: newApplicants || [] };
    if (bc) {
      try { bc.postMessage(msg); } catch (e) { /* ignore */ }
    }
    try {
      global.localStorage.setItem(SYNC_PING_KEY, JSON.stringify(msg));
    } catch (e) { /* ignore */ }
  }

  async function saveState(nextState, opts) {
    opts = opts || {};
    if (nextState) currentState = nextState;
    if (!currentState) return false;
    sanitizeState(currentState);
    currentState.meta = currentState.meta || {};
    if (!opts.preserveLastUpdated) {
      delete currentState.meta.isSeed;
      currentState.meta.lastUpdated = new Date().toISOString();
    }
    const ok = await idbPut(STORE_STATE, STATE_KEY, currentState);
    if (!ok) {
      try {
        global.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(currentState));
      } catch (e) { /* ignore quota */ }
    }
    if (!opts.skipBroadcast) {
      broadcastLocalUpdate(opts.newApplicants || []);
    }
    const cfg = currentState.meta.cloudSync;
    if (!opts.skipCloud && cfg && cfg.enabled && cfg.endpointUrl && cfg.autoSync !== false) {
      if (opts.immediateCloud) {
        clearTimeout(pushTimer);
        try {
          await syncToCloud(opts);
        } catch (e) { /* silent retry on next sync */ }
      } else {
        clearTimeout(pushTimer);
        pushTimer = setTimeout(function () {
          syncToCloud(opts).catch(function () { /* ignore background sync error */ });
        }, 250);
      }
    }
    return true;
  }

  function getState() {
    return currentState;
  }

  let firebasePpdbSource = null;

  async function saveFile(fileId, filePayload, syncCloudDoc) {
    const ok = await idbPut(STORE_FILES, fileId, filePayload);
    if (!ok) {
      try {
        global.localStorage.setItem('mtstq_file_' + fileId, JSON.stringify(filePayload));
      } catch (e) { /* ignore */ }
    }
    const cfg = currentState && currentState.meta && currentState.meta.cloudSync;
    if (syncCloudDoc && cfg && cfg.enabled && cfg.provider === 'firebase' && cfg.endpointUrl && navigator.onLine !== false) {
      try {
        await fetch(buildFirebaseNodeUrl(cfg, '/ppdbDocs/' + encodeURIComponent(fileId) + '.json'), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(filePayload)
        });
      } catch (e) { /* ignore if offline */ }
    }
    return fileId;
  }

  async function getFile(fileId) {
    if (!fileId) return null;
    let res = await idbGet(STORE_FILES, fileId);
    if (!res) {
      try {
        const raw = global.localStorage.getItem('mtstq_file_' + fileId);
        if (raw) res = JSON.parse(raw);
      } catch (e) { /* ignore */ }
    }
    if (!res) {
      const cfg = currentState && currentState.meta && currentState.meta.cloudSync;
      if (cfg && cfg.enabled && cfg.provider === 'firebase' && cfg.endpointUrl && navigator.onLine !== false) {
        try {
          const resp = await fetch(buildFirebaseNodeUrl(cfg, '/ppdbDocs/' + encodeURIComponent(fileId) + '.json'), { cache: 'no-store' });
          if (resp.ok) {
            const remoteFile = await resp.json();
            if (remoteFile && remoteFile.dataUrl) {
              res = remoteFile;
              await idbPut(STORE_FILES, fileId, res);
            }
          }
        } catch (e) { /* ignore */ }
      }
    }
    return res;
  }

  async function deleteFile(fileId) {
    if (!fileId) return;
    await idbDelete(STORE_FILES, fileId);
    try { global.localStorage.removeItem('mtstq_file_' + fileId); } catch (e) { /* ignore */ }
  }

  async function exportFullBackup() {
    const files = await idbGetAllFiles();
    return {
      exportedAt: new Date().toISOString(),
      app: 'MTs Tanwirul Qulub Portal',
      state: currentState,
      files: files
    };
  }

  async function restoreFullBackup(bundle) {
    if (!bundle || !bundle.state || !bundle.state.school || !bundle.state.users) {
      throw new Error('Format file backup database tidak valid.');
    }
    currentState = sanitizeState(bundle.state);
    await saveState(currentState, { immediateCloud: true });
    if (bundle.files && typeof bundle.files === 'object') {
      await idbClearFiles();
      const entries = Object.entries(bundle.files);
      for (let i = 0; i < entries.length; i++) {
        await saveFile(entries[i][0], entries[i][1]);
      }
    }
    return currentState;
  }

  async function resetToSeed() {
    await idbClearFiles();
    currentState = createSeedData();
    await saveState(currentState);
    clearSession();
    return currentState;
  }

  function saveSession(user) {
    try {
      global.localStorage.setItem(SESSION_KEY, JSON.stringify({
        userId: user.id,
        role: user.role,
        loginAt: new Date().toISOString()
      }));
    } catch (e) { /* ignore */ }
  }

  function getSession() {
    try {
      const raw = global.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!currentState || !parsed || !parsed.userId) return null;
      const user = currentState.users.find(function (u) {
        return u.id === parsed.userId && u.active !== false;
      });
      return user || null;
    } catch (e) {
      return null;
    }
  }

  function clearSession() {
    try {
      global.localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }

  function buildFirebaseNodeUrl(cfg, nodePath) {
    let base = String(cfg.endpointUrl || DEFAULT_FIREBASE_URL).trim().replace(/\/+$/, '');
    if (base.endsWith('/mtstq_state.json')) base = base.slice(0, -'/mtstq_state.json'.length);
    else if (base.endsWith('.json')) base = base.slice(0, -'.json'.length);
    let url = base + (nodePath || '/mtstq_state.json');
    if (cfg.apiKey) url += (url.indexOf('?') >= 0 ? '&' : '?') + 'auth=' + encodeURIComponent(cfg.apiKey);
    return url;
  }

  function buildFirebaseUrl(cfg) {
    return buildFirebaseNodeUrl(cfg, '/mtstq_state.json');
  }

  function normalizeApplicantsMapToArray(mapObj) {
    if (!mapObj || typeof mapObj !== 'object') return [];
    const list = Array.isArray(mapObj) ? mapObj.filter(Boolean) : Object.values(mapObj).filter(Boolean);
    return list.sort(function (a, b) {
      return String(a.regNumber || a.id || '').localeCompare(String(b.regNumber || b.id || ''));
    });
  }

  function mergeIncomingState(incoming, opts) {
    opts = opts || {};
    sanitizeState(incoming);
    const prevIds = new Set(((currentState && currentState.ppdbApplicants) || []).map(function (a) { return a.id; }));
    const incomingApps = Array.isArray(incoming.ppdbApplicants) ? incoming.ppdbApplicants : [];
    const incomingIds = new Set(incomingApps.map(function (a) { return a.id; }));
    const addedApplicants = incomingApps.filter(function (a) { return !prevIds.has(a.id); });

    const localOnly = ((currentState && currentState.ppdbApplicants) || []).filter(function (a) {
      return !incomingIds.has(a.id);
    });
    const localUpdated = String((currentState && currentState.meta && currentState.meta.lastUpdated) || '');
    const remoteUpdated = String((incoming && incoming.meta && incoming.meta.lastUpdated) || '');
    const localIsSeed = Boolean(currentState && currentState.meta && currentState.meta.isSeed);
    const remoteIsSeed = Boolean(incoming && incoming.meta && incoming.meta.isSeed);

    if (remoteIsSeed && !localIsSeed && !opts.applicantsActuallyChanged && addedApplicants.length === 0) {
      return { changed: false, addedApplicants: [] };
    }

    if (!opts.authoritativeApplicants && localOnly.length > 0 && localUpdated > remoteUpdated) {
      incoming.ppdbApplicants = incomingApps.concat(localOnly);
    }

    // Never signal a change when actual content (excluding sync timestamps) is identical
    if (buildComparableJson(incoming) === buildComparableJson(currentState) && addedApplicants.length === 0) {
      return { changed: false, addedApplicants: [] };
    }

    const isRemoteNewer = Boolean((localIsSeed && !remoteIsSeed) || (remoteUpdated && (!localUpdated || remoteUpdated > localUpdated)));
    if (opts.forceAccept || opts.applicantsActuallyChanged || addedApplicants.length > 0 || isRemoteNewer) {
      currentState = incoming;
      return { changed: true, addedApplicants: addedApplicants };
    }
    return { changed: false, addedApplicants: [] };
  }

  // Real-Time Cloud Sync (Firebase Realtime DB SSE, Google Apps Script, or Supabase REST)
  async function syncToCloud(opts) {
    opts = opts || {};
    const cfg = currentState && currentState.meta && currentState.meta.cloudSync;
    if (!cfg || !cfg.enabled || !cfg.endpointUrl) {
      throw new Error('Sinkronisasi Cloud belum diaktifkan atau URL endpoint masih kosong.');
    }
    sanitizeState(currentState);
    const nowIso = new Date().toISOString();
    let res;
    if (cfg.provider === 'firebase') {
      const stateUrl = buildFirebaseNodeUrl(cfg, '/mtstq_state.json');
      const appsUrl = buildFirebaseNodeUrl(cfg, '/ppdbApplicants.json');
      // Merge any concurrent remote registrants unless deletion/override is explicitly authoritative
      if (!opts.authoritativeApplicants) {
        try {
          const curAppsResp = await fetch(appsUrl, { cache: 'no-store' });
          if (curAppsResp.ok) {
            const remoteMap = await curAppsResp.json();
            const remoteArr = normalizeApplicantsMapToArray(remoteMap);
            const localIds = new Set((currentState.ppdbApplicants || []).map(function (a) { return a.regNumber || a.id; }));
            remoteArr.forEach(function (ra) {
              const rk = ra && (ra.regNumber || ra.id);
              if (rk && !localIds.has(rk)) {
                currentState.ppdbApplicants.push(ra);
              }
            });
          }
        } catch (e) { /* continue with local applicants */ }
      }
      const appsMap = {};
      (currentState.ppdbApplicants || []).forEach(function (a) {
        if (a && (a.regNumber || a.id)) appsMap[a.regNumber || a.id] = a;
      });
      const r1 = await fetch(stateUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentState)
      });
      const r2 = await fetch(appsUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appsMap)
      });
      res = r1.ok ? r2 : r1;
    } else if (cfg.provider === 'supabase') {
      const headers = { 'Content-Type': 'application/json' };
      if (cfg.apiKey) {
        headers['apikey'] = cfg.apiKey;
        headers['Authorization'] = 'Bearer ' + cfg.apiKey;
        headers['Prefer'] = 'resolution=merge-duplicates';
      }
      res = await fetch(cfg.endpointUrl, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ id: 'main_data', data: currentState, updated_at: nowIso })
      });
    } else {
      // Google Apps Script: use text/plain to avoid CORS preflight failure
      res = await fetch(cfg.endpointUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'upsert_state', updatedAt: nowIso, state: currentState })
      });
    }
    if (!res.ok) {
      throw new Error('Gagal sinkronisasi ke server (' + res.status + ')');
    }
    currentState.meta.cloudSync.lastSyncAt = nowIso;
    await saveState(currentState, { skipCloud: true, skipBroadcast: true, preserveLastUpdated: true });
    return true;
  }

  async function pullFromCloud(silent) {
    if (pullInFlight) return pullInFlight;
    pullInFlight = (async function () {
      try {
        return await pullFromCloudImpl(silent);
      } finally {
        pullInFlight = null;
      }
    })();
    return pullInFlight;
  }

  async function pullFromCloudImpl(silent) {
    const cfg = currentState && currentState.meta && currentState.meta.cloudSync;
    if (!cfg || !cfg.enabled || !cfg.endpointUrl) {
      if (silent) return null;
      throw new Error('Sinkronisasi Cloud belum diaktifkan atau URL endpoint masih kosong.');
    }

    if (cfg.provider === 'firebase') {
      const localIsSeed = Boolean(currentState && currentState.meta && currentState.meta.isSeed);
      const localRev = String((currentState && currentState.meta && currentState.meta.lastUpdated) || '');

      // Fast path on repeat opens & periodic polls: check tiny 28-byte lastUpdated + ppdbApplicants first
      if (silent && !localIsSeed && localRev) {
        try {
          const [resRev, resAppsFast] = await Promise.all([
            fetch(buildFirebaseNodeUrl(cfg, '/mtstq_state/meta/lastUpdated.json'), { cache: 'no-store' }),
            fetch(buildFirebaseNodeUrl(cfg, '/ppdbApplicants.json'), { cache: 'no-store' })
          ]);
          const remoteRev = resRev.ok ? await resRev.json() : null;
          if (typeof remoteRev === 'string' && remoteRev === localRev) {
            const remoteAppsFast = resAppsFast.ok ? await resAppsFast.json() : null;
            if (!remoteAppsFast) return currentState;
            const atomicApps = normalizeApplicantsMapToArray(remoteAppsFast);
            const localAppsSorted = normalizeApplicantsMapToArray(currentState && currentState.ppdbApplicants);
            if (JSON.stringify(atomicApps) === JSON.stringify(localAppsSorted)) {
              return currentState;
            }
            const clonedBase = sanitizeState(JSON.parse(JSON.stringify(currentState)));
            clonedBase.ppdbApplicants = atomicApps;
            const resFast = mergeIncomingState(clonedBase, {
              applicantsActuallyChanged: true,
              authoritativeApplicants: true
            });
            if (resFast.changed) {
              currentState.meta.cloudSync.lastSyncAt = new Date().toISOString();
              await saveState(currentState, { skipCloud: true, skipBroadcast: true, preserveLastUpdated: true, newApplicants: resFast.addedApplicants });
              notifyListeners({ source: 'cloud', addedApplicants: resFast.addedApplicants });
            }
            return currentState;
          }
        } catch (e) { /* fall through to full fetch */ }
      }

      const [resState, resApps] = await Promise.all([
        fetch(buildFirebaseNodeUrl(cfg, '/mtstq_state.json'), { cache: 'no-store' }),
        fetch(buildFirebaseNodeUrl(cfg, '/ppdbApplicants.json'), { cache: 'no-store' })
      ]);
      if (!resState.ok) {
        if (silent) return null;
        throw new Error('Gagal mengambil data dari Firebase (' + resState.status + ')');
      }
      const remoteState = await resState.json();
      const remoteAppsMap = resApps.ok ? await resApps.json() : null;

      // If Firebase is completely blank, initialize it once cleanly (keeping seed timestamp low)
      if (resState.ok && resApps.ok && remoteState === null && remoteAppsMap === null) {
        try { await syncToCloud({ authoritativeApplicants: true }); } catch (e) { /* ignore */ }
        return currentState;
      }

      const localUpdated = String((currentState && currentState.meta && currentState.meta.lastUpdated) || '');
      const remoteUpdated = String((remoteState && remoteState.meta && remoteState.meta.lastUpdated) || '');
      const remoteStateValid = Boolean(remoteState && remoteState.school && remoteState.users);
      const remoteIsSeed = Boolean(remoteState && remoteState.meta && remoteState.meta.isSeed);
      const useRemoteState = remoteStateValid && !remoteIsSeed && (
        localIsSeed || !localUpdated || remoteUpdated > localUpdated
      );
      const baseState = sanitizeState(useRemoteState ? remoteState : JSON.parse(JSON.stringify(currentState)));

      let appsChanged = false;
      if (remoteAppsMap) {
        const atomicApps = normalizeApplicantsMapToArray(remoteAppsMap);
        const localAppsSorted = normalizeApplicantsMapToArray(currentState && currentState.ppdbApplicants);
        appsChanged = JSON.stringify(atomicApps) !== JSON.stringify(localAppsSorted);
        baseState.ppdbApplicants = atomicApps;
      }

      const result = mergeIncomingState(baseState, {
        applicantsActuallyChanged: appsChanged,
        authoritativeApplicants: Boolean(remoteAppsMap)
      });
      if (result.changed) {
        currentState.meta.cloudSync.lastSyncAt = new Date().toISOString();
        await saveState(currentState, { skipCloud: true, skipBroadcast: true, preserveLastUpdated: true, newApplicants: result.addedApplicants });
        notifyListeners({ source: 'cloud', addedApplicants: result.addedApplicants });
      }
      return currentState;
    }

    const headers = {};
    let url = cfg.endpointUrl;
    if (cfg.provider === 'supabase' && cfg.apiKey) {
      headers['apikey'] = cfg.apiKey;
      headers['Authorization'] = 'Bearer ' + cfg.apiKey;
    } else if (cfg.provider === 'gas') {
      url += (url.indexOf('?') >= 0 ? '&' : '?') + 'action=get_state&t=' + Date.now();
    }
    const res = await fetch(url, { method: 'GET', headers: headers, cache: 'no-store' });
    if (!res.ok) {
      if (silent) return null;
      throw new Error('Gagal mengambil data dari server (' + res.status + ')');
    }
    const json = await res.json();
    const incoming = Array.isArray(json) ? (json[0] && json[0].data) : (json && (json.state || json.data || json));
    if (!incoming || !incoming.school || !incoming.users) {
      if (silent) return null;
      throw new Error('Respons server tidak berisi struktur database yang valid.');
    }
    const result = mergeIncomingState(incoming);
    if (result.changed) {
      currentState.meta.cloudSync.lastSyncAt = new Date().toISOString();
      await saveState(currentState, { skipCloud: true, skipBroadcast: true, preserveLastUpdated: true, newApplicants: result.addedApplicants });
      notifyListeners({ source: 'cloud', addedApplicants: result.addedApplicants });
    }
    return currentState;
  }

  function scheduleRealtimePull() {
    clearTimeout(pullDebounceTimer);
    pullDebounceTimer = setTimeout(function () {
      if (navigator.onLine !== false) {
        pullFromCloud(true).catch(function () { /* ignore */ });
      }
    }, 180);
  }

  function stopRealtimeSync() {
    clearTimeout(pullDebounceTimer);
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    if (firebaseSource) { try { firebaseSource.close(); } catch (e) { /* ignore */ } firebaseSource = null; }
    if (firebasePpdbSource) { try { firebasePpdbSource.close(); } catch (e) { /* ignore */ } firebasePpdbSource = null; }
  }

  function startRealtimeSync() {
    stopRealtimeSync();
    const cfg = currentState && currentState.meta && currentState.meta.cloudSync;
    if (!cfg || !cfg.enabled || !cfg.endpointUrl) return;

    // Immediate pull on start
    pullFromCloud(true).catch(function () { /* ignore */ });

    // Lightweight SSE streams on Firebase Realtime Database (tiny /lastUpdated.json + /ppdbApplicants.json)
    if (cfg.provider === 'firebase' && global.EventSource) {
      try {
        firebaseSource = new global.EventSource(buildFirebaseNodeUrl(cfg, '/mtstq_state/meta/lastUpdated.json'));
        firebaseSource.addEventListener('put', scheduleRealtimePull);
        firebaseSource.addEventListener('patch', scheduleRealtimePull);

        firebasePpdbSource = new global.EventSource(buildFirebaseNodeUrl(cfg, '/ppdbApplicants.json'));
        firebasePpdbSource.addEventListener('put', scheduleRealtimePull);
        firebasePpdbSource.addEventListener('patch', scheduleRealtimePull);
      } catch (e) { /* fallback to polling */ }
    }

    // Periodic sync polling (5s for GAS/Supabase, 10s safety fallback for Firebase)
    const intervalMs = cfg.provider === 'firebase' ? 10000 : 5000;
    pollTimer = setInterval(function () {
      if (navigator.onLine === false) return;
      pullFromCloud(true).catch(function () { /* ignore */ });
    }, intervalMs);
  }

  // Register a new PPDB applicant safely across devices (atomic Firebase write or pull->append->push)
  async function registerPPDBApplicant(applicant, uploadedFilesMap) {
    const cfg = currentState && currentState.meta && currentState.meta.cloudSync;
    if (cfg && cfg.enabled && cfg.endpointUrl && navigator.onLine !== false) {
      try { await pullFromCloud(true); } catch (e) { /* ignore offline */ }
    }
    const st = currentState;
    const yearPart = (st.ppdbConfig.academicYear.split('/')[0] || '2026');
    const maxExistingNum = (st.ppdbApplicants || []).reduce(function (mx, a) {
      const m = String(a.regNumber || '').match(/(\d+)$/);
      return Math.max(mx, m ? parseInt(m[1], 10) : 0);
    }, 0);
    const num = Math.max(st.ppdbConfig.nextNumber || 1, maxExistingNum + 1);
    const regNumber = 'PPDB-' + yearPart + '-' + String(num).padStart(4, '0');
    st.ppdbConfig.nextNumber = num + 1;

    applicant.id = regNumber;
    applicant.regNumber = regNumber;
    const docRefs = {};
    const docKeys = Object.keys(uploadedFilesMap || {});
    for (let i = 0; i < docKeys.length; i++) {
      const dk = docKeys[i];
      const fileId = 'PPDBDOC_' + regNumber + '_' + dk;
      await saveFile(fileId, uploadedFilesMap[dk], true);
      docRefs[dk] = { fileId: fileId, name: uploadedFilesMap[dk].name, type: uploadedFilesMap[dk].type };
    }
    if (uploadedFilesMap && uploadedFilesMap.foto && uploadedFilesMap.foto.dataUrl) {
      applicant.inlinePhoto = uploadedFilesMap.foto.dataUrl;
    }
    applicant.documents = docRefs;
    st.ppdbApplicants.push(applicant);

    if (cfg && cfg.enabled && cfg.provider === 'firebase' && cfg.endpointUrl && navigator.onLine !== false) {
      // Atomic per-applicant write so unknown visitors never overwrite Admin settings or concurrent registrants
      await saveState(st, { skipCloud: true, newApplicants: [applicant] });
      try {
        await fetch(buildFirebaseNodeUrl(cfg, '/ppdbApplicants/' + encodeURIComponent(regNumber) + '.json'), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(applicant)
        });
        await fetch(buildFirebaseNodeUrl(cfg, '/mtstq_state/ppdbConfig/nextNumber.json'), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(st.ppdbConfig.nextNumber)
        });
      } catch (e) { /* will sync on retry */ }
    } else {
      await saveState(st, { immediateCloud: true, newApplicants: [applicant] });
    }

    notifyListeners({ source: 'local_submit', addedApplicants: [applicant] });
    return applicant;
  }

  function uid(prefix) {
    return (prefix || 'ID') + '-' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 5).toUpperCase();
  }

  global.MTsDB = {
    init: initDB,
    getState: getState,
    saveState: saveState,
    saveFile: saveFile,
    getFile: getFile,
    deleteFile: deleteFile,
    exportFullBackup: exportFullBackup,
    restoreFullBackup: restoreFullBackup,
    resetToSeed: resetToSeed,
    hashPassword: hashPassword,
    saveSession: saveSession,
    getSession: getSession,
    clearSession: clearSession,
    syncToCloud: syncToCloud,
    pullFromCloud: pullFromCloud,
    startRealtimeSync: startRealtimeSync,
    stopRealtimeSync: stopRealtimeSync,
    onRealtimeUpdate: onRealtimeUpdate,
    registerPPDBApplicant: registerPPDBApplicant,
    uid: uid,
    makeAvatarSvg: makeAvatarSvg,
    DEFAULT_THEME: DEFAULT_THEME,
    DEFAULT_VISIBILITY: DEFAULT_VISIBILITY,
    getDefaultPpdbFormFields: getDefaultPpdbFormFields
  };
})(window);
