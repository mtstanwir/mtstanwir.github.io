/**
 * MTs Tanwirul Qulub - Export, Import, File Compression & Formatting Helpers
 */
(function (global) {
  'use strict';

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(num) {
    const val = Number(num) || 0;
    return 'Rp ' + val.toLocaleString('id-ID');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch (e) {
      return dateStr;
    }
  }

  function toWaLink(phone, text) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('0')) digits = '62' + digits.slice(1);
    const msg = text ? '?text=' + encodeURIComponent(text) : '';
    return 'https://wa.me/' + digits + msg;
  }

  function readAndCompressFile(file, maxWidth, quality) {
    maxWidth = maxWidth || 1200;
    quality = quality || 0.78;
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('File tidak ditemukan.'));
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('Gagal membaca file.')); };
      reader.onload = function (ev) {
        const dataUrl = ev.target.result;
        if (!file.type || !file.type.startsWith('image/') || file.type === 'image/svg+xml') {
          resolve({
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            dataUrl: dataUrl
          });
          return;
        }
        const img = new Image();
        img.onerror = function () {
          resolve({ name: file.name, type: file.type, size: file.size, dataUrl: dataUrl });
        };
        img.onload = function () {
          let w = img.width;
          let h = img.height;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const compressed = canvas.toDataURL(outType, quality);
          resolve({
            name: file.name,
            type: outType,
            size: compressed.length,
            dataUrl: compressed
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function toCsvString(headers, rows, delimiter) {
    delimiter = delimiter || ',';
    const escapeCell = function (val) {
      const s = String(val == null ? '' : val);
      if (s.includes(delimiter) || s.includes('"') || s.includes('\n')) {
        return '"' + s.replace(/"/g, '""') + '"';
      }
      return s;
    };
    const lines = [headers.map(escapeCell).join(delimiter)];
    rows.forEach(function (r) {
      lines.push(r.map(escapeCell).join(delimiter));
    });
    return '\uFEFF' + lines.join('\r\n');
  }

  const loadedScriptCache = {};
  function loadExternalScript(src) {
    if (loadedScriptCache[src]) return loadedScriptCache[src];
    loadedScriptCache[src] = new Promise(function (resolve) {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { resolve(false); };
      document.head.appendChild(s);
    });
    return loadedScriptCache[src];
  }

  async function ensureXlsxLoaded() {
    if (global.XLSX) return true;
    return await loadExternalScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
  }

  async function ensureJsPdfLoaded() {
    if (global.jspdf && global.jspdf.jsPDF && typeof global.jspdf.jsPDF.API.autoTable === 'function') return true;
    if (!global.jspdf || !global.jspdf.jsPDF) {
      const ok = await loadExternalScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
      if (!ok || !global.jspdf || !global.jspdf.jsPDF) return false;
    }
    await loadExternalScript('https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js');
    return Boolean(global.jspdf && global.jspdf.jsPDF);
  }

  function dataUrlToBytes(dataUrl) {
    const s = String(dataUrl || '');
    const commaIdx = s.indexOf(',');
    if (commaIdx < 0) return null;
    const meta = s.slice(0, commaIdx);
    const body = s.slice(commaIdx + 1);
    const mimeMatch = meta.match(/data:([^;]+)/i);
    const mime = mimeMatch ? mimeMatch[1].toLowerCase() : 'application/octet-stream';
    if (/;base64/i.test(meta)) {
      const bin = atob(body);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return { bytes: out, mime: mime };
    }
    const decoded = decodeURIComponent(body);
    return { bytes: new TextEncoder().encode(decoded), mime: mime };
  }

  // Zero-dependency standard PKZIP (STORE mode + CRC32) builder for PPDB .ZIP export
  const CRC_TABLE = (function () {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      tbl[i] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function buildZipBlob(entries) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    entries.forEach(function (entry) {
      const nameBytes = enc.encode(String(entry.path || 'file.bin').replace(/^\/+/, ''));
      const data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data || []);
      const crc = crc32(data);
      const size = data.length;

      // Local file header (30 bytes + filename)
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true);      // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      localParts.push(lh, data);

      // Central directory header (46 bytes + filename)
      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      centralParts.push(ch);
      offset += lh.length + size;
    });

    let cdSize = 0;
    centralParts.forEach(function (p) { cdSize += p.length; });
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob(localParts.concat(centralParts, [eocd]), { type: 'application/zip' });
  }

  async function exportExcel(sheetName, headers, rows, filenameBase) {
    await ensureXlsxLoaded();
    if (global.XLSX) {
      const wsData = [headers].concat(rows);
      const ws = global.XLSX.utils.aoa_to_sheet(wsData);
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, ws, (sheetName || 'Data').slice(0, 31));
      global.XLSX.writeFile(wb, filenameBase + '.xlsx');
      return 'xlsx';
    } else {
      const csv = toCsvString(headers, rows, ',');
      downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filenameBase + '.csv');
      return 'csv';
    }
  }

  async function exportExcelBytes(sheetName, headers, rows) {
    await ensureXlsxLoaded();
    if (global.XLSX) {
      const wsData = [headers].concat(rows);
      const ws = global.XLSX.utils.aoa_to_sheet(wsData);
      const wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, ws, (sheetName || 'Data').slice(0, 31));
      const arr = global.XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      return { ext: 'xlsx', bytes: new Uint8Array(arr) };
    }
    const csv = toCsvString(headers, rows, ',');
    return { ext: 'csv', bytes: new TextEncoder().encode(csv) };
  }

  async function exportGoogleSheets(headers, rows, filenameBase) {
    const csv = toCsvString(headers, rows, ',');
    const tsv = [headers.join('\t')].concat(rows.map(function (r) {
      return r.map(function (c) { return String(c == null ? '' : c).replace(/[\t\r\n]+/g, ' '); }).join('\t');
    })).join('\n');

    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(tsv);
        copied = true;
      } catch (e) { /* ignore */ }
    }
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), filenameBase + '_GoogleSheets.csv');
    return { copied: copied };
  }

  async function exportTablePDF(title, subtitle, headers, rows, filenameBase, landscape) {
    await ensureJsPdfLoaded();
    if (global.jspdf && global.jspdf.jsPDF) {
      const doc = new global.jspdf.jsPDF({
        orientation: landscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      doc.setFontSize(14);
      doc.setTextColor(15, 81, 50);
      doc.text(title || 'MTs Tanwirul Qulub', 14, 15);
      doc.setFontSize(9.5);
      doc.setTextColor(90, 90, 90);
      doc.text(subtitle || 'Desa Sungelebak, Kec. Karanggeneng, Kab. Lamongan - 62254', 14, 21);

      if (typeof doc.autoTable === 'function') {
        doc.autoTable({
          startY: 26,
          head: [headers],
          body: rows,
          styles: { fontSize: 8, cellPadding: 2.2 },
          headStyles: { fillColor: [15, 81, 50], textColor: 255 },
          alternateRowStyles: { fillColor: [244, 248, 246] }
        });
      } else {
        let y = 28;
        doc.setFontSize(8);
        doc.text(headers.join(' | '), 14, y);
        y += 5;
        rows.forEach(function (r) {
          if (y > 280) { doc.addPage(); y = 15; }
          doc.text(r.map(String).join(' | ').slice(0, 120), 14, y);
          y += 5;
        });
      }
      doc.save(filenameBase + '.pdf');
      return 'pdf';
    }

    // Offline / fallback printable HTML window
    const win = global.open('', '_blank');
    if (!win) {
      global.print();
      return 'print';
    }
    const ths = headers.map(function (h) { return '<th>' + escHtml(h) + '</th>'; }).join('');
    const trs = rows.map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + escHtml(c) + '</td>'; }).join('') + '</tr>';
    }).join('');
    win.document.write(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escHtml(title) + '</title>' +
      '<style>body{font-family:Arial,sans-serif;padding:20px;color:#111}h2{margin:0 0 4px;color:#0f5132}p{margin:0 0 14px;color:#555;font-size:12px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#0f5132;color:#fff}tr:nth-child(even){background:#f7faf8}</style>' +
      '</head><body><h2>' + escHtml(title) + '</h2><p>' + escHtml(subtitle) + '</p>' +
      '<table><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table>' +
      '<script>window.onload=function(){window.print();}<\/script></body></html>'
    );
    win.document.close();
    return 'print';
  }

  function formatLongDate(dateStr) {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return dateStr;
      return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return dateStr;
    }
  }

  function extractSchoolLocation(school) {
    if (school && school.city) return String(school.city).trim();
    const addr = String((school && school.address) || '');
    const m = addr.match(/(?:Kabupaten|Kab\.?|Kota)\s+([^,\-]+)/i);
    if (m && m[1]) return m[1].trim();
    return 'Lamongan';
  }

  function toPngDataUrl(src, maxDim, opacity) {
    maxDim = maxDim || 320;
    const alpha = typeof opacity === 'number' ? opacity : 1;
    return new Promise(function (resolve) {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round((img.width || maxDim) * scale));
          const h = Math.max(1, Math.round((img.height || maxDim) * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.globalAlpha = alpha;
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/png'));
        } catch (e) {
          resolve(null);
        }
      };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  async function exportPPDBCardPDF(applicant, school, options) {
    options = options || {};
    const showPhoto = options.showPhoto !== false;
    const studentPhotoSrc = showPhoto ? (options.photoDataUrl || '') : '';
    const details = [
      ['Nama Lengkap', applicant.student.fullName || '-'],
      ['NISN / NIK', (applicant.student.nisn || '-') + ' / ' + (applicant.student.nik || '-')],
      ['Tempat, Tgl Lahir', (applicant.student.birthPlace || '-') + ', ' + formatDate(applicant.student.birthDate)],
      ['Jenis Kelamin', applicant.student.gender === 'L' ? 'Laki-laki' : (applicant.student.gender === 'P' ? 'Perempuan' : (applicant.student.gender || '-'))],
      ['Asal Sekolah SD/MI', applicant.student.originSchool || '-'],
      ['No. HP / WhatsApp', applicant.student.phone || '-'],
      ['Alamat Lengkap', applicant.student.address || '-'],
      ['Nama Ayah / Pekerjaan', (applicant.parents.fatherName || '-') + ' (' + (applicant.parents.fatherJob || '-') + ')'],
      ['Nama Ibu / Pekerjaan', (applicant.parents.motherName || '-') + ' (' + (applicant.parents.motherJob || '-') + ')'],
      ['No. HP Orang Tua', applicant.parents.fatherPhone || applicant.parents.motherPhone || '-']
    ];
    if (Array.isArray(applicant.customAnswers)) {
      applicant.customAnswers.forEach(function (ca) {
        if (ca && ca.label) details.push([ca.label, ca.value || '-']);
      });
    }

    const cityName = extractSchoolLocation(school);
    const longRegDate = formatLongDate(applicant.createdAt);

    await ensureJsPdfLoaded();
    if (global.jspdf && global.jspdf.jsPDF) {
      const doc = new global.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      doc.setFillColor(15, 81, 50);
      doc.rect(0, 0, 210, 36, 'F');

      const logoPng = await toPngDataUrl(school.logo, 240);
      const watermarkPng = await toPngDataUrl(school.logo, 420, 0.11);
      let textX = 15;
      if (logoPng) {
        try {
          doc.addImage(logoPng, 'PNG', 13, 6, 23, 23);
          textX = 41;
        } catch (e) { /* ignore */ }
      }

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(14.5);
      doc.text(String(school.name || 'MTs Tanwirul Qulub').toUpperCase(), textX, 14);
      doc.setFontSize(9);
      doc.text(String(school.address || '') + ' - POS: ' + String(school.postalCode || ''), textX, 20.5);
      doc.setFontSize(9.5);
      doc.text('KARTU BUKTI PENDAFTARAN PESERTA DIDIK BARU (PPDB)', textX, 27.5);

      doc.setTextColor(15, 81, 50);
      doc.setFontSize(13);
      doc.text('Nomor Pendaftaran: ' + applicant.regNumber, 15, 48);
      doc.setFontSize(9.5);
      doc.setTextColor(60, 60, 60);
      doc.text('Tanggal Daftar: ' + formatDate(applicant.createdAt), 15, 55);
      doc.text('Jalur: ' + applicant.track + '   |   Status: ' + applicant.status, 15, 61);

      // Compact student photo aligned cleanly from "Nomor Pendaftaran" top (y=43) to "Jalur" bottom (y=63.5)
      if (showPhoto) {
        const photoPng = studentPhotoSrc ? await toPngDataUrl(studentPhotoSrc, 360) : null;
        doc.setDrawColor(180, 195, 185);
        doc.rect(178, 42.5, 17.5, 21);
        if (photoPng) {
          try {
            doc.addImage(photoPng, 'PNG', 178.8, 43.3, 15.9, 19.4);
          } catch (e) {
            doc.setFontSize(6.5);
            doc.text('Foto 3x4', 186.75, 54, { align: 'center' });
          }
        } else {
          doc.setFontSize(6.5);
          doc.setTextColor(120, 120, 120);
          doc.text('Foto 3x4', 186.75, 54, { align: 'center' });
        }
      }

      const tableStartY = 69;

      // Watermark school logo behind student details table
      if (watermarkPng) {
        try {
          const wmSize = 72;
          const wmX = (210 - wmSize) / 2;
          const estTableH = Math.max(60, details.length * 8.5);
          const wmY = tableStartY + Math.max(6, (estTableH - wmSize) / 2);
          doc.addImage(watermarkPng, 'PNG', wmX, wmY, wmSize, wmSize);
        } catch (e) { /* ignore */ }
      }

      if (typeof doc.autoTable === 'function') {
        doc.autoTable({
          startY: tableStartY,
          body: details,
          theme: 'grid',
          styles: { fontSize: 9.5, cellPadding: 2.8, fillColor: null, textColor: [30, 41, 59], lineColor: [203, 213, 225] },
          columnStyles: { 0: { fontStyle: 'bold', cellWidth: 56, fillColor: null, textColor: [15, 81, 50] } }
        });
      }

      const afterTableY = doc.lastAutoTable ? doc.lastAutoTable.finalY : 175;
      if (afterTableY > 246) {
        doc.addPage();
      }
      const sigY = afterTableY > 246 ? 30 : Math.max(afterTableY + 14, 222);

      // Footer note on bottom-left
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(90, 90, 90);
      doc.text('Simpan kartu ini sebagai bukti pendaftaran sah.', 15, sigY + 18);

      // Signature block on bottom-right
      const sigX = 142;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text(cityName + ', ' + longRegDate, sigX, sigY);
      doc.text('Ttd.', sigX, sigY + 6);

      doc.setFont('helvetica', 'bold');
      const signerLabel = 'PANITIA PPDB';
      const labelY = sigY + 24;
      doc.text(signerLabel, sigX, labelY);
      const labelWidth = doc.getTextWidth(signerLabel);
      doc.setDrawColor(30, 41, 59);
      doc.setLineWidth(0.45);
      doc.line(sigX, labelY + 1.2, sigX + labelWidth, labelY + 1.2);
      doc.setFont('helvetica', 'normal');

      if (options.returnBytes) {
        return new Uint8Array(doc.output('arraybuffer'));
      }
      doc.save('Kartu_PPDB_' + applicant.regNumber + '.pdf');
      return;
    }
    if (options.returnBytes) return null;

    // Printable HTML fallback (with Logo watermark, compact Student Photo & Panitia Signature)
    const win = global.open('', '_blank');
    if (!win) {
      global.print();
      return;
    }
    const rowsHtml = details.map(function (r) {
      return '<tr><th>' + escHtml(r[0]) + '</th><td>' + escHtml(r[1]) + '</td></tr>';
    }).join('');
    const photoHtml = showPhoto
      ? (studentPhotoSrc
        ? '<img src="' + escHtml(studentPhotoSrc) + '" style="width:58px;height:72px;object-fit:cover;border:1.5px solid #0f5132;border-radius:4px;" />'
        : '<div style="width:58px;height:72px;border:1px dashed #888;display:flex;align-items:center;justify-content:center;font-size:10px;color:#666;">Foto 3x4</div>')
      : '';
    const watermarkHtml = school.logo
      ? '<img src="' + escHtml(school.logo) + '" class="tbl-watermark" alt="" />'
      : '';
    win.document.write(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Kartu PPDB ' + escHtml(applicant.regNumber) + '</title>' +
      '<style>body{font-family:Arial,sans-serif;padding:24px;color:#111}.hdr{background:#0f5132;color:#fff;padding:14px 18px;border-radius:10px;display:flex;align-items:center;gap:14px}.hdr img{width:54px;height:54px;border-radius:8px;background:#fff}.top-meta{display:flex;justify-content:space-between;align-items:center;margin:14px 0}.tbl-wrap{position:relative}.tbl-watermark{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:220px;height:220px;object-fit:contain;opacity:0.11;pointer-events:none;z-index:0}table{position:relative;z-index:1;width:100%;border-collapse:collapse;font-size:13px;background:transparent}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;background:transparent}th{width:34%;color:#0f5132}.card-ftr{display:flex;justify-content:space-between;align-items:flex-end;margin-top:28px}.sig-box{min-width:210px;text-align:left;font-size:13px;line-height:1.5}.sig-role{margin-top:38px;font-weight:bold;text-decoration:underline}</style>' +
      '</head><body>' +
      '<div class="hdr">' + (school.logo ? '<img src="' + escHtml(school.logo) + '" />' : '') + '<div><h2 style="margin:0;font-size:18px">' + escHtml(school.name) + '</h2><div style="font-size:12px;opacity:.9">' + escHtml(school.address) + ' - POS: ' + escHtml(school.postalCode) + '</div><div style="font-size:12px;font-weight:bold;margin-top:2px">KARTU BUKTI PENDAFTARAN PPDB</div></div></div>' +
      '<div class="top-meta"><div><h3 style="margin:0;color:#0f5132">Nomor Pendaftaran: ' + escHtml(applicant.regNumber) + '</h3><div style="font-size:12px;color:#555;margin-top:4px">Tanggal Daftar: ' + escHtml(formatDate(applicant.createdAt)) + '<br>Jalur: ' + escHtml(applicant.track) + ' | Status: ' + escHtml(applicant.status) + '</div></div>' + photoHtml + '</div>' +
      '<div class="tbl-wrap">' + watermarkHtml + '<table><tbody>' + rowsHtml + '</tbody></table></div>' +
      '<div class="card-ftr"><div style="font-size:12px;color:#555">Simpan kartu ini sebagai bukti pendaftaran sah.</div><div class="sig-box"><div>' + escHtml(cityName + ', ' + longRegDate) + '</div><div>Ttd.</div><div class="sig-role">PANITIA PPDB</div></div></div>' +
      '<script>window.onload=function(){window.print();}<\/script></body></html>'
    );
    win.document.close();
  }

  function parseDelimitedText(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '').trim();
    if (!clean) return [];
    const firstLine = clean.split(/\r?\n/)[0] || '';
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const semiCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    let delimiter = ',';
    if (tabCount >= commaCount && tabCount >= semiCount && tabCount > 0) delimiter = '\t';
    else if (semiCount > commaCount) delimiter = ';';

    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (ch === '"') {
        if (inQuotes && next === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        row.push(cell.trim());
        cell = '';
      } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
        if (ch === '\r' && next === '\n') i++;
        row.push(cell.trim());
        if (row.some(function (x) { return x !== ''; })) rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
    row.push(cell.trim());
    if (row.some(function (x) { return x !== ''; })) rows.push(row);
    return rows;
  }

  function rowsToObjects(aoa) {
    if (!aoa || aoa.length < 2) return [];
    const headers = aoa[0].map(function (h) {
      return String(h || '').trim().toLowerCase().replace(/\s+/g, '_');
    });
    const list = [];
    for (let i = 1; i < aoa.length; i++) {
      const r = aoa[i];
      if (!r || !r.some(function (v) { return String(v || '').trim() !== ''; })) continue;
      const obj = {};
      headers.forEach(function (h, idx) {
        if (h) obj[h] = r[idx] != null ? String(r[idx]).trim() : '';
      });
      list.push(obj);
    }
    return list;
  }

  async function parseSpreadsheetFile(file) {
    if (!file) throw new Error('Pilih file terlebih dahulu.');
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext !== 'csv' && ext !== 'tsv' && ext !== 'txt') {
      await ensureXlsxLoaded();
    }
    return new Promise(function (resolve, reject) {
      if (ext === 'csv' || ext === 'tsv' || ext === 'txt') {
        const reader = new FileReader();
        reader.onload = function (e) {
          const aoa = parseDelimitedText(e.target.result);
          resolve(rowsToObjects(aoa));
        };
        reader.onerror = function () { reject(new Error('Gagal membaca file CSV.')); };
        reader.readAsText(file, 'UTF-8');
        return;
      }
      if (!global.XLSX) {
        reject(new Error('Library Excel (SheetJS) sedang tidak tersedia secara offline. Silakan simpan sebagai .CSV atau gunakan fitur paste Google Sheets.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          const data = new Uint8Array(e.target.result);
          const wb = global.XLSX.read(data, { type: 'array' });
          const firstSheet = wb.SheetNames[0];
          const aoa = global.XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: '' });
          resolve(rowsToObjects(aoa));
        } catch (err) {
          reject(new Error('File Excel tidak dapat dibaca: ' + err.message));
        }
      };
      reader.onerror = function () { reject(new Error('Gagal membaca file Excel.')); };
      reader.readAsArrayBuffer(file);
    });
  }

  function normalizeGoogleSheetCsvUrl(inputUrl) {
    const u = String(inputUrl || '').trim();
    if (!u) return '';
    if (u.includes('output=csv') || u.includes('format=csv')) return u;
    const match = u.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    if (match) {
      const gidMatch = u.match(/gid=([0-9]+)/);
      const gid = gidMatch ? gidMatch[1] : '0';
      return 'https://docs.google.com/spreadsheets/d/' + match[1] + '/export?format=csv&gid=' + gid;
    }
    return u;
  }

  async function importFromGoogleSheetsUrl(url) {
    const csvUrl = normalizeGoogleSheetCsvUrl(url);
    if (!csvUrl) throw new Error('Masukkan URL Google Sheets terlebih dahulu.');
    const res = await fetch(csvUrl);
    if (!res.ok) {
      throw new Error('Gagal mengunduh Google Sheets (HTTP ' + res.status + '). Pastikan akses link disetel "Siapa saja yang memiliki link dapat melihat" atau Publish to Web CSV.');
    }
    const text = await res.text();
    const aoa = parseDelimitedText(text);
    return rowsToObjects(aoa);
  }

  function importFromPastedSheet(text) {
    const aoa = parseDelimitedText(text);
    return rowsToObjects(aoa);
  }

  function sanitizeZipSegment(str) {
    return String(str || 'Tanpa_Nama')
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Tanpa_Nama';
  }

  function docKeyToFilenamePrefix(key, reqDocs) {
    const map = {
      kk: 'KK',
      ijazah: 'Ijazah',
      akta: 'Akta_Kelahiran',
      foto: 'Pas_Foto',
      pendukung: 'Dokumen_Pendukung'
    };
    if (map[key]) return map[key];
    const found = (Array.isArray(reqDocs) ? reqDocs : []).find(function (d) { return d && d.key === key; });
    if (found && found.label) {
      return sanitizeZipSegment(String(found.label).replace(/Foto\s*\/\s*Scan\s*/i, '').slice(0, 32));
    }
    return sanitizeZipSegment(key);
  }

  function inferFileExt(fileObj, fallbackName, mime) {
    const m = String(mime || (fileObj && fileObj.type) || '').toLowerCase();
    if (m.includes('png')) return 'png';
    if (m.includes('pdf')) return 'pdf';
    if (m.includes('webp')) return 'webp';
    if (m.includes('jpeg') || m.includes('jpg')) return 'jpg';
    const rawName = String((fileObj && fileObj.name) || fallbackName || '');
    const dot = rawName.lastIndexOf('.');
    if (dot >= 0 && dot < rawName.length - 1) return sanitizeZipSegment(rawName.slice(dot + 1)).toLowerCase();
    return 'jpg';
  }

  async function exportPPDBZipBundle(state, db, onStatus) {
    const notify = typeof onStatus === 'function' ? onStatus : function () {};
    const applicants = Array.isArray(state && state.ppdbApplicants) ? state.ppdbApplicants : [];
    const reqDocs = (state && state.ppdbConfig && Array.isArray(state.ppdbConfig.requiredDocs)) ? state.ppdbConfig.requiredDocs : [];
    const headers = ['No Pendaftaran', 'Tanggal Daftar', 'Jalur', 'Status', 'Nama Lengkap', 'NISN', 'NIK', 'Tempat Lahir', 'Tanggal Lahir', 'JK', 'Asal Sekolah', 'No HP Siswa', 'Alamat', 'Nama Ayah', 'Pekerjaan Ayah', 'HP Ayah', 'Nama Ibu', 'Pekerjaan Ibu', 'Penghasilan'];
    const dataRows = applicants.map(function (a) {
      const st = a.student || {};
      const pr = a.parents || {};
      return [
        a.regNumber || '', formatDate(a.createdAt), a.track || '', a.status || '',
        st.fullName || '', st.nisn || '', st.nik || '', st.birthPlace || '', st.birthDate || '',
        st.gender || '', st.originSchool || '', st.phone || '', st.address || '',
        pr.fatherName || '', pr.fatherJob || '', pr.fatherPhone || '',
        pr.motherName || '', pr.motherJob || '', pr.income || ''
      ];
    });

    notify('Menyiapkan file rekap Excel & library PDF...');
    const excelOut = await exportExcelBytes('Pendaftar PPDB', headers, dataRows);
    const entries = [
      { path: 'Rekap_PPDB_MTs_Tanwirul_Qulub.' + excelOut.ext, data: excelOut.bytes }
    ];

    const usedFolderNames = {};
    for (let i = 0; i < applicants.length; i++) {
      const a = applicants[i] || {};
      const stuName = (a.student && a.student.fullName) ? a.student.fullName : (a.regNumber || ('Pendaftar_' + (i + 1)));
      const safeStu = sanitizeZipSegment(stuName);
      let folder = safeStu;
      if (usedFolderNames[folder]) {
        folder = safeStu + '_' + sanitizeZipSegment(a.regNumber || String(i + 1));
      }
      usedFolderNames[folder] = true;

      notify('Mengemas berkas & kartu (' + (i + 1) + '/' + applicants.length + '): ' + stuName);

      // 1. Fetch & bundle all uploaded documents into student's folder
      const docEntries = Object.entries(a.documents || {});
      let photoDataUrl = a.inlinePhoto || '';
      const includedDocKeys = {};

      for (let dIdx = 0; dIdx < docEntries.length; dIdx++) {
        const dk = docEntries[dIdx][0];
        const meta = docEntries[dIdx][1] || {};
        const fileObj = meta.fileId && db && db.getFile ? await db.getFile(meta.fileId) : null;
        const dataUrl = (fileObj && fileObj.dataUrl) || (dk === 'foto' ? photoDataUrl : '');
        if (!dataUrl) continue;
        if (dk === 'foto' && !photoDataUrl) photoDataUrl = dataUrl;
        const decoded = dataUrlToBytes(dataUrl);
        if (decoded && decoded.bytes) {
          const prefix = docKeyToFilenamePrefix(dk, reqDocs);
          const ext = inferFileExt(fileObj, meta.name, decoded.mime);
          entries.push({
            path: folder + '/' + prefix + '_' + safeStu + '.' + ext,
            data: decoded.bytes
          });
          includedDocKeys[dk] = true;
        }
      }

      if (photoDataUrl && !includedDocKeys.foto) {
        const decodedPhoto = dataUrlToBytes(photoDataUrl);
        if (decodedPhoto && decodedPhoto.bytes) {
          const ext = inferFileExt(null, 'foto.jpg', decodedPhoto.mime);
          entries.push({
            path: folder + '/Pas_Foto_' + safeStu + '.' + ext,
            data: decodedPhoto.bytes
          });
        }
      }

      // 2. Generate Registration Card PDF into student's folder
      const cardPdfBytes = await exportPPDBCardPDF(a, state.school || {}, {
        showPhoto: !state.ppdbConfig || state.ppdbConfig.showPhotoOnCard !== false,
        photoDataUrl: photoDataUrl,
        returnBytes: true
      });
      if (cardPdfBytes) {
        entries.push({
          path: folder + '/Kartu_PPDB_' + safeStu + '_' + sanitizeZipSegment(a.regNumber || a.id) + '.pdf',
          data: cardPdfBytes
        });
      }
    }

    const zipBlob = buildZipBlob(entries);
    const today = new Date().toISOString().slice(0, 10);
    const zipFilename = 'PPDB_Lengkap_MTs_Tanwirul_Qulub_' + today + '.zip';
    downloadBlob(zipBlob, zipFilename);
    return { filename: zipFilename, totalFiles: entries.length, totalApplicants: applicants.length };
  }

  global.MTsIO = {
    escHtml: escHtml,
    formatCurrency: formatCurrency,
    formatDate: formatDate,
    toWaLink: toWaLink,
    readAndCompressFile: readAndCompressFile,
    exportExcel: exportExcel,
    exportExcelBytes: exportExcelBytes,
    exportGoogleSheets: exportGoogleSheets,
    exportTablePDF: exportTablePDF,
    exportPPDBCardPDF: exportPPDBCardPDF,
    exportPPDBZipBundle: exportPPDBZipBundle,
    buildZipBlob: buildZipBlob,
    dataUrlToBytes: dataUrlToBytes,
    ensureXlsxLoaded: ensureXlsxLoaded,
    ensureJsPdfLoaded: ensureJsPdfLoaded,
    parseSpreadsheetFile: parseSpreadsheetFile,
    importFromGoogleSheetsUrl: importFromGoogleSheetsUrl,
    importFromPastedSheet: importFromPastedSheet,
    downloadBlob: downloadBlob
  };
})(window);
