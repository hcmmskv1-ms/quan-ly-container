/* =========================================================
 * QUẢN LÝ CONTAINER SOI CHIẾU – V1.0
 * JavaScript thuần, không thư viện ngoài.
 * Phần 1: CORE – các hàm xử lý dữ liệu thuần (kiểm thử được bằng Node).
 * Phần 2: UI   – gắn giao diện, chỉ chạy trong trình duyệt.
 * ========================================================= */
'use strict';

/* ---------------- PHẦN 1: CORE ---------------- */
const Core = (function () {
  const STORAGE_KEY = 'qlcs_v1_records';

  const LOCATIONS = [
    'Điểm soi chiếu số 1',
    'Điểm soi chiếu số 2',
    'Điểm soi chiếu số 3',
    'Điểm soi chiếu lưu động'
  ];
  const STATUSES = ['Chờ soi', 'Đang soi', 'Đã soi'];
  const RESULTS = ['Chưa có kết quả', 'Bình thường', 'Nghi vấn', 'Cần kiểm tra thực tế'];

  // Danh sách cột dùng cho nhập/xuất CSV (thứ tự cột trong file)
  const FIELDS = [
    { key: 'soContainer', label: 'Số container' },
    { key: 'soVanDon', label: 'Số vận đơn' },
    { key: 'soToKhai', label: 'Số tờ khai' },
    { key: 'tenDoanhNghiep', label: 'Tên doanh nghiệp' },
    { key: 'ngaySoi', label: 'Ngày lựa chọn soi chiếu' },
    { key: 'diaDiem', label: 'Địa điểm soi chiếu' },
    { key: 'trangThai', label: 'Trạng thái soi chiếu' },
    { key: 'ketQua', label: 'Kết quả soi chiếu' },
    { key: 'ghiChu', label: 'Ghi chú' }
  ];

  /** Chuẩn hóa chuỗi để tìm kiếm: chữ thường, bỏ dấu tiếng Việt. */
  function normalizeText(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/đ/g, 'd')
      .trim();
  }

  /** Tạo id ngẫu nhiên đơn giản. */
  function makeId() {
    return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /** Kiểm tra ngày YYYY-MM-DD có thật (vd 2026-02-30 là sai). */
  function isRealDate(y, m, d) {
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  /** Nhận 'YYYY-MM-DD' hoặc 'DD/MM/YYYY' (hoặc DD-MM-YYYY) → 'YYYY-MM-DD' | null. */
  function parseDate(str) {
    const s = String(str == null ? '' : str).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    let y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else {
      m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
      if (!m) return null;
      d = +m[1]; mo = +m[2]; y = +m[3];
    }
    if (y < 2000 || y > 2100 || !isRealDate(y, mo, d)) return null;
    return y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  }

  /** 'YYYY-MM-DD' → 'DD/MM/YYYY' */
  function formatDateVN(iso) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : '';
  }

  /** Làm sạch một bản ghi (cắt khoảng trắng, viết hoa số container...). */
  function cleanRecord(raw) {
    const r = raw || {};
    const t = (v) => String(v == null ? '' : v).trim();
    return {
      id: r.id ? String(r.id) : makeId(),
      soContainer: t(r.soContainer).toUpperCase().replace(/[\s\-]/g, ''),
      soVanDon: t(r.soVanDon).toUpperCase(),
      soToKhai: t(r.soToKhai).replace(/\s/g, ''),
      tenDoanhNghiep: t(r.tenDoanhNghiep).replace(/\s+/g, ' '),
      ngaySoi: parseDate(r.ngaySoi) || t(r.ngaySoi),
      diaDiem: t(r.diaDiem),
      trangThai: t(r.trangThai),
      ketQua: t(r.ketQua) || 'Chưa có kết quả',
      ghiChu: t(r.ghiChu)
    };
  }

  /**
   * Kiểm tra hợp lệ. Trả về { valid, errors: {field: thông báo}, record: bản ghi đã làm sạch }.
   */
  function validateRecord(raw) {
    const rec = cleanRecord(raw);
    const e = {};
    if (!/^[A-Z]{4}\d{7}$/.test(rec.soContainer))
      e.soContainer = 'Số container gồm 4 chữ cái + 7 chữ số (vd: ABCU1234567).';
    if (!/^[A-Z0-9\-\/]{4,30}$/.test(rec.soVanDon))
      e.soVanDon = 'Số vận đơn 4–30 ký tự, chỉ gồm chữ, số, "-" hoặc "/".';
    if (!/^\d{12}$/.test(rec.soToKhai))
      e.soToKhai = 'Số tờ khai phải gồm đúng 12 chữ số.';
    if (rec.tenDoanhNghiep.length < 2 || rec.tenDoanhNghiep.length > 200)
      e.tenDoanhNghiep = 'Tên doanh nghiệp từ 2–200 ký tự.';
    if (!parseDate(rec.ngaySoi))
      e.ngaySoi = 'Ngày không hợp lệ (dạng DD/MM/YYYY hoặc YYYY-MM-DD).';
    if (LOCATIONS.indexOf(rec.diaDiem) < 0)
      e.diaDiem = 'Địa điểm phải thuộc danh sách cho phép.';
    if (STATUSES.indexOf(rec.trangThai) < 0)
      e.trangThai = 'Trạng thái phải là: ' + STATUSES.join(', ') + '.';
    if (RESULTS.indexOf(rec.ketQua) < 0)
      e.ketQua = 'Kết quả phải là: ' + RESULTS.join(', ') + '.';
    else if (rec.trangThai !== 'Đã soi' && rec.ketQua !== 'Chưa có kết quả')
      e.ketQua = 'Chỉ ghi kết quả khi trạng thái là "Đã soi".';
    else if (rec.trangThai === 'Đã soi' && rec.ketQua === 'Chưa có kết quả')
      e.ketQua = 'Container "Đã soi" cần có kết quả.';
    if (rec.ghiChu.length > 500) e.ghiChu = 'Ghi chú tối đa 500 ký tự.';
    return { valid: Object.keys(e).length === 0, errors: e, record: rec };
  }

  /** Tập id các bản ghi có số container bị trùng (xuất hiện ≥ 2 lần). */
  function findDuplicateIds(records) {
    const groups = {};
    records.forEach((r) => {
      const k = String(r.soContainer || '').toUpperCase();
      (groups[k] = groups[k] || []).push(r.id);
    });
    const ids = new Set();
    Object.keys(groups).forEach((k) => {
      if (groups[k].length > 1) groups[k].forEach((id) => ids.add(id));
    });
    return ids;
  }

  /** Tìm bản ghi khác (khác id) có cùng số container. */
  function findSameContainer(records, rec) {
    return records.filter((r) => r.id !== rec.id && r.soContainer === rec.soContainer);
  }

  /** Trùng hoàn toàn: cùng container và cùng tờ khai. */
  function isExactDuplicate(records, rec) {
    return records.some((r) => r.id !== rec.id && r.soContainer === rec.soContainer && r.soToKhai === rec.soToKhai);
  }

  /**
   * Lọc dữ liệu.
   * f = { q, from, to, location, status, dupOnly }
   * q: tìm trong số container, vận đơn, tờ khai (không phân biệt hoa/thường, dấu).
   */
  function filterRecords(records, f) {
    f = f || {};
    const q = normalizeText(f.q).replace(/\s+/g, '');
    const dup = f.dupOnly ? findDuplicateIds(records) : null;
    return records.filter((r) => {
      if (q) {
        const hay = [r.soContainer, r.soVanDon, r.soToKhai].map((v) => normalizeText(v).replace(/\s+/g, ''));
        if (!hay.some((h) => h.indexOf(q) >= 0)) return false;
      }
      if (f.from && r.ngaySoi < f.from) return false;
      if (f.to && r.ngaySoi > f.to) return false;
      if (f.location && r.diaDiem !== f.location) return false;
      if (f.status && r.trangThai !== f.status) return false;
      if (dup && !dup.has(r.id)) return false;
      return true;
    });
  }

  /** Thống kê tự động. */
  function computeStats(records) {
    const count = (list, key) => {
      const o = {};
      list.forEach((v) => { o[v] = 0; });
      records.forEach((r) => { if (o[r[key]] !== undefined) o[r[key]]++; });
      return o;
    };
    const dup = findDuplicateIds(records);
    const dupContainers = new Set(records.filter((r) => dup.has(r.id)).map((r) => r.soContainer));
    return {
      total: records.length,
      byStatus: count(STATUSES, 'trangThai'),
      byResult: count(RESULTS, 'ketQua'),
      byLocation: count(LOCATIONS, 'diaDiem'),
      duplicateRecords: dup.size,
      duplicateContainers: dupContainers.size
    };
  }

  /* ---------- CSV / TSV ---------- */

  /** Tự nhận dạng dấu phân cách từ dòng đầu: Tab, chấm phẩy hoặc phẩy. */
  function detectDelimiter(text) {
    const first = String(text).split(/\r?\n/)[0] || '';
    if (first.indexOf('\t') >= 0) return '\t';
    const sc = (first.match(/;/g) || []).length;
    const cm = (first.match(/,/g) || []).length;
    return sc > cm ? ';' : ',';
  }

  /** Phân tích CSV/TSV, hỗ trợ ô có ngoặc kép "..." và xuống dòng trong ô. */
  function parseDelimited(text, delim) {
    let s = String(text == null ? '' : text);
    if (s.charCodeAt(0) === 0xfeff) s = s.slice(1); // bỏ BOM
    delim = delim || detectDelimiter(s);
    const rows = [];
    let row = [], cell = '', inQ = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQ) {
        if (c === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; } else inQ = false;
        } else cell += c;
      } else if (c === '"' && cell === '') inQ = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && s[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }

  /** Ánh xạ tiêu đề cột (tiếng Việt có/không dấu hoặc tên khóa) → khóa dữ liệu. */
  function headerToKey(h) {
    const n = normalizeText(h).replace(/^'/, '');
    const aliases = {
      soContainer: ['so container', 'container', 'socontainer'],
      soVanDon: ['so van don', 'van don', 'sovandon', 'bill', 'b/l'],
      soToKhai: ['so to khai', 'to khai', 'sotokhai'],
      tenDoanhNghiep: ['ten doanh nghiep', 'doanh nghiep', 'tendoanhnghiep'],
      ngaySoi: ['ngay lua chon soi chieu', 'ngay soi chieu', 'ngay soi', 'ngay', 'ngaysoi'],
      diaDiem: ['dia diem soi chieu', 'dia diem', 'diadiem'],
      trangThai: ['trang thai soi chieu', 'trang thai', 'trangthai'],
      ketQua: ['ket qua soi chieu', 'ket qua', 'ketqua'],
      ghiChu: ['ghi chu', 'ghichu'],
      stt: ['stt', 'so thu tu', 'so tt']
    };
    for (const k in aliases) if (aliases[k].indexOf(n) >= 0) return k;
    return null;
  }

  /**
   * Nhập dữ liệu từ văn bản CSV/TSV.
   * Trả về { added: [bản ghi hợp lệ], errors: [{line, messages}], skippedDuplicates: n }
   * Bản ghi trùng hoàn toàn (container + tờ khai) với dữ liệu hiện có/đã nhập sẽ bị bỏ qua.
   */
  function importText(text, existing) {
    const rows = parseDelimited(text);
    const result = { added: [], errors: [], skippedDuplicates: 0 };
    if (rows.length < 2) {
      result.errors.push({ line: 1, messages: ['Tệp cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu.'] });
      return result;
    }
    const keys = rows[0].map(headerToKey);
    const missing = FIELDS.filter((f) => f.key !== 'ghiChu' && f.key !== 'ketQua' && keys.indexOf(f.key) < 0);
    if (missing.length) {
      result.errors.push({ line: 1, messages: ['Thiếu cột: ' + missing.map((f) => f.label).join(', ')] });
      return result;
    }
    const pool = (existing || []).slice();
    for (let i = 1; i < rows.length; i++) {
      const raw = {};
      keys.forEach((k, j) => { if (k && k !== 'stt') raw[k] = String(rows[i][j] == null ? '' : rows[i][j])
        .replace(/^="(.*)"$/, '$1')      // ô dạng ="..." do chính ứng dụng xuất ra
        .replace(/^'(?=[=+\-@])/, ''); }); // bỏ dấu ' chống công thức
      delete raw.id;
      const v = validateRecord(raw);
      if (!v.valid) {
        result.errors.push({ line: i + 1, messages: Object.values(v.errors) });
        continue;
      }
      if (isExactDuplicate(pool, v.record)) { result.skippedDuplicates++; continue; }
      pool.push(v.record);
      result.added.push(v.record);
    }
    return result;
  }

  /** Bảo vệ ô CSV: ngoặc kép, và chặn công thức Excel (=,+,-,@). */
  function csvCell(v) {
    let s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\r\n;]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /** Xuất CSV (UTF-8 có BOM, dấu phẩy, CRLF) – mở được bằng Excel, giữ tiếng Việt. */
  function toCSV(records) {
    const header = ['STT'].concat(FIELDS.map((f) => f.label));
    const lines = [header.map(csvCell).join(',')];
    records.forEach((r, i) => {
      const cells = [i + 1].concat(FIELDS.map((f) => (f.key === 'ngaySoi' ? formatDateVN(r.ngaySoi) : r[f.key])));
      // Số tờ khai 12 chữ số: thêm ="..." để Excel không đổi sang dạng 1.2E+11
      cells[FIELDS.findIndex((f) => f.key === 'soToKhai') + 1] = '="' + r.soToKhai + '"';
      lines.push(cells.map((c, j) => (j === 3 ? '"' + String(c).replace(/"/g, '""') + '"' : csvCell(c))).join(','));
    });
    return '﻿' + lines.join('\r\n') + '\r\n';
  }

  /* ---------- Dữ liệu giả lập ---------- */

  /** Tạo n bản ghi giả lập (xác định, không phải dữ liệu thật). */
  function generateSampleData(n) {
    n = n || 20;
    const prefixes = ['TSTU', 'DEMU', 'MAUU', 'SIMU', 'FAKU'];
    const companies = [
      'Công ty TNHH Thương mại Mẫu A',
      'Công ty Cổ phần Giả lập B',
      'Công ty TNHH Xuất nhập khẩu Thử nghiệm C',
      'Công ty Cổ phần Logistics Demo D',
      'Công ty TNHH Sản xuất Ví dụ E'
    ];
    const notes = ['', 'Dữ liệu giả lập', 'Hàng điện tử (giả lập)', '', 'Ưu tiên soi trong ngày', ''];
    const list = [];
    for (let i = 0; i < n; i++) {
      const status = STATUSES[i % 3];
      let result = 'Chưa có kết quả';
      if (status === 'Đã soi') result = ['Bình thường', 'Bình thường', 'Nghi vấn', 'Cần kiểm tra thực tế'][(i / 3 | 0) % 4];
      const day = 1 + ((i * 3) % 28);
      list.push({
        id: 'mau' + String(i + 1).padStart(2, '0'),
        soContainer: prefixes[i % 5] + String(1000000 + i * 37421).slice(0, 7),
        soVanDon: 'DEMO' + String(240000 + i * 13),
        soToKhai: '1' + String(10000000000 + i * 123457).slice(0, 11),
        tenDoanhNghiep: companies[i % 5],
        ngaySoi: '2026-' + String(10 + (i % 2)).padStart(2, '0') + '-' + String(day).padStart(2, '0'),
        diaDiem: LOCATIONS[i % 4],
        trangThai: status,
        ketQua: result,
        ghiChu: notes[i % 6]
      });
    }
    // Cố ý tạo 1 cặp trùng số container để minh họa chức năng phát hiện trùng lặp
    if (n >= 20) {
      list[19].soContainer = list[4].soContainer;
      list[19].ghiChu = 'Bản ghi mẫu trùng số container (để thử nghiệm)';
    }
    return list;
  }

  return {
    STORAGE_KEY, LOCATIONS, STATUSES, RESULTS, FIELDS,
    normalizeText, makeId, parseDate, formatDateVN, cleanRecord, validateRecord,
    findDuplicateIds, findSameContainer, isExactDuplicate, filterRecords, computeStats,
    detectDelimiter, parseDelimited, headerToKey, importText, csvCell, toCSV, generateSampleData
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Core;

/* ---------------- PHẦN 2: UI ---------------- */
if (typeof document !== 'undefined') {
  (function () {
    const $ = (sel) => document.querySelector(sel);
    let records = [];
    let editingId = null;

    /* --- Lưu trữ localStorage --- */
    function save() {
      try { localStorage.setItem(Core.STORAGE_KEY, JSON.stringify(records)); }
      catch (err) { toast('Không lưu được vào bộ nhớ trình duyệt: ' + err.message, 'error'); }
    }

    function loadFromStorage() {
      try {
        const raw = localStorage.getItem(Core.STORAGE_KEY);
        if (raw === null) return null;
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr.map(Core.cleanRecord) : null;
      } catch (_) { return null; }
    }

    async function loadSample() {
      try {
        const res = await fetch('data.json', { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json = await res.json();
        const arr = Array.isArray(json) ? json : json.records;
        if (!Array.isArray(arr) || !arr.length) throw new Error('rỗng');
        return arr.map(Core.cleanRecord);
      } catch (_) {
        // Khi mở file trực tiếp (file://) trình duyệt chặn fetch → dùng bộ sinh dữ liệu
        return Core.generateSampleData(20);
      }
    }

    /* --- Tiện ích hiển thị --- */
    /** Ngày hôm nay theo giờ máy người dùng (không dùng UTC). */
    function todayLocal() {
      const d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }

    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function toast(msg, type) {
      const el = document.createElement('div');
      el.className = 'toast ' + (type || 'ok');
      el.setAttribute('role', 'status');
      el.textContent = msg;
      $('#toasts').appendChild(el);
      setTimeout(() => el.remove(), 4000);
    }

    function fillSelect(sel, list, firstLabel) {
      sel.innerHTML = (firstLabel != null ? '<option value="">' + esc(firstLabel) + '</option>' : '') +
        list.map((v) => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join('');
    }

    function statusClass(s) {
      return { 'Chờ soi': 'st-wait', 'Đang soi': 'st-doing', 'Đã soi': 'st-done' }[s] || '';
    }
    function resultClass(s) {
      return { 'Bình thường': 'rs-ok', 'Nghi vấn': 'rs-warn', 'Cần kiểm tra thực tế': 'rs-bad' }[s] || 'rs-none';
    }

    function getFilters() {
      return {
        q: $('#q').value,
        from: $('#fFrom').value,
        to: $('#fTo').value,
        location: $('#fLocation').value,
        status: $('#fStatus').value,
        dupOnly: $('#fDup').checked
      };
    }

    /* --- Vẽ thống kê --- */
    function renderStats() {
      const s = Core.computeStats(records);
      const card = (label, val, cls, key) =>
        '<div class="stat ' + (cls || '') + '" data-stat="' + key + '"><span class="stat-val">' + val + '</span><span class="stat-label">' + esc(label) + '</span></div>';
      $('#stats').innerHTML =
        card('Tổng số container', s.total, 'primary', 'total') +
        card('Chờ soi', s.byStatus['Chờ soi'], '', 'wait') +
        card('Đang soi', s.byStatus['Đang soi'], '', 'doing') +
        card('Đã soi', s.byStatus['Đã soi'], '', 'done') +
        card('Bình thường', s.byResult['Bình thường'], '', 'ok') +
        card('Nghi vấn', s.byResult['Nghi vấn'], 'warn', 'suspect') +
        card('Cần kiểm tra thực tế', s.byResult['Cần kiểm tra thực tế'], 'warn', 'check') +
        card('Bản ghi trùng container', s.duplicateRecords, s.duplicateRecords ? 'danger' : '', 'dup');
      $('#statsLocation').innerHTML = Core.LOCATIONS.map((l) =>
        '<li><span>' + esc(l) + '</span><b>' + s.byLocation[l] + '</b></li>').join('');
    }

    /* --- Vẽ bảng --- */
    function renderTable() {
      const list = Core.filterRecords(records, getFilters());
      const dup = Core.findDuplicateIds(records);
      $('#resultCount').textContent = 'Hiển thị ' + list.length + ' / ' + records.length + ' bản ghi';
      const tbody = $('#tbody');
      if (!list.length) {
        tbody.innerHTML = '<tr class="empty"><td colspan="11">Không có dữ liệu phù hợp.</td></tr>';
        return;
      }
      tbody.innerHTML = list.map((r, i) => {
        const isDup = dup.has(r.id);
        return '<tr data-id="' + esc(r.id) + '"' + (isDup ? ' class="dup"' : '') + '>' +
          '<td data-label="STT">' + (i + 1) + '</td>' +
          '<td data-label="Số container" class="mono strong">' + esc(r.soContainer) +
            (isDup ? ' <span class="badge-dup" title="Số container bị trùng">Trùng</span>' : '') + '</td>' +
          '<td data-label="Số vận đơn" class="mono">' + esc(r.soVanDon) + '</td>' +
          '<td data-label="Số tờ khai" class="mono">' + esc(r.soToKhai) + '</td>' +
          '<td data-label="Doanh nghiệp">' + esc(r.tenDoanhNghiep) + '</td>' +
          '<td data-label="Ngày soi">' + esc(Core.formatDateVN(r.ngaySoi)) + '</td>' +
          '<td data-label="Địa điểm">' + esc(r.diaDiem) + '</td>' +
          '<td data-label="Trạng thái"><span class="pill ' + statusClass(r.trangThai) + '">' + esc(r.trangThai) + '</span></td>' +
          '<td data-label="Kết quả"><span class="pill ' + resultClass(r.ketQua) + '">' + esc(r.ketQua) + '</span></td>' +
          '<td data-label="Ghi chú" class="note">' + esc(r.ghiChu) + '</td>' +
          '<td class="actions"><button type="button" class="btn small" data-act="edit">Sửa</button>' +
          '<button type="button" class="btn small danger" data-act="del">Xóa</button></td>' +
          '</tr>';
      }).join('');
    }

    function renderAll() { renderStats(); renderTable(); }

    /* --- Hộp thoại chung --- */
    function openModal(id) { $(id).hidden = false; document.body.classList.add('modal-open'); }
    function closeModal(id) {
      $(id).hidden = true;
      if (!document.querySelector('.modal:not([hidden])')) document.body.classList.remove('modal-open');
    }

    /** Hộp thoại xác nhận, trả về Promise<boolean>. */
    function confirmBox(message, okLabel) {
      return new Promise((resolve) => {
        $('#confirmMsg').textContent = message;
        $('#confirmOk').textContent = okLabel || 'Đồng ý';
        openModal('#confirmModal');
        const done = (val) => {
          closeModal('#confirmModal');
          $('#confirmOk').onclick = $('#confirmCancel').onclick = null;
          resolve(val);
        };
        $('#confirmOk').onclick = () => done(true);
        $('#confirmCancel').onclick = () => done(false);
      });
    }

    /* --- Form thêm / sửa --- */
    const form = () => $('#recordForm');

    function openForm(rec) {
      editingId = rec ? rec.id : null;
      $('#formTitle').textContent = rec ? 'Sửa bản ghi' : 'Thêm bản ghi mới';
      const f = form();
      f.reset();
      clearErrors();
      const data = rec || { ngaySoi: todayLocal(), trangThai: 'Chờ soi', ketQua: 'Chưa có kết quả', diaDiem: Core.LOCATIONS[0] };
      Core.FIELDS.forEach((fd) => { if (f.elements[fd.key]) f.elements[fd.key].value = data[fd.key] || ''; });
      openModal('#formModal');
      // Đặt tiêu điểm ngay (không dùng setTimeout: nếu người dùng đã chuyển sang ô khác,
      // tiêu điểm bị kéo ngược lại và chữ gõ vào nhầm ô).
      f.elements.soContainer.focus();
    }

    function clearErrors() {
      form().querySelectorAll('.err').forEach((e) => { e.textContent = ''; });
      form().querySelectorAll('.invalid').forEach((e) => e.classList.remove('invalid'));
    }

    async function submitForm(ev) {
      ev.preventDefault();
      clearErrors();
      const f = form();
      const raw = { id: editingId || undefined };
      Core.FIELDS.forEach((fd) => { raw[fd.key] = f.elements[fd.key].value; });
      const v = Core.validateRecord(raw);
      if (!v.valid) {
        Object.keys(v.errors).forEach((k) => {
          f.elements[k].classList.add('invalid');
          const e = f.querySelector('.err[data-for="' + k + '"]');
          if (e) e.textContent = v.errors[k];
        });
        toast('Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại.', 'error');
        return;
      }
      const rec = v.record;
      if (Core.isExactDuplicate(records, rec)) {
        const e = f.querySelector('.err[data-for="soContainer"]');
        e.textContent = 'Đã có bản ghi cùng số container và số tờ khai này.';
        f.elements.soContainer.classList.add('invalid');
        toast('Bản ghi bị trùng hoàn toàn, không thể lưu.', 'error');
        return;
      }
      const same = Core.findSameContainer(records, rec);
      if (same.length) {
        const ok = await confirmBox('Số container ' + rec.soContainer + ' đã có trong ' + same.length +
          ' bản ghi khác (tờ khai ' + same.map((s) => s.soToKhai).join(', ') + '). Vẫn lưu?', 'Vẫn lưu');
        if (!ok) return;
      }
      if (editingId) {
        const idx = records.findIndex((r) => r.id === editingId);
        records[idx] = rec;
        toast('Đã cập nhật container ' + rec.soContainer + '.');
      } else {
        records.push(rec);
        toast('Đã thêm container ' + rec.soContainer + '.');
      }
      save();
      closeModal('#formModal');
      renderAll();
    }

    async function deleteRecord(id) {
      const r = records.find((x) => x.id === id);
      if (!r) return;
      const ok = await confirmBox('Bạn có chắc muốn xóa container ' + r.soContainer + ' (tờ khai ' + r.soToKhai + ')? Thao tác không thể hoàn tác.', 'Xóa');
      if (!ok) return;
      records = records.filter((x) => x.id !== id);
      save();
      renderAll();
      toast('Đã xóa container ' + r.soContainer + '.');
    }

    /* --- Nhập CSV/TSV --- */
    function runImport(text) {
      const res = Core.importText(text, records);
      if (res.added.length) {
        records = records.concat(res.added);
        save();
        renderAll();
      }
      const out = $('#importResult');
      let html = '<p><b>Đã nhập: ' + res.added.length + '</b> bản ghi. Bỏ qua trùng hoàn toàn: ' +
        res.skippedDuplicates + '. Dòng lỗi: ' + res.errors.length + '.</p>';
      if (res.errors.length) {
        html += '<ul class="import-errors">' + res.errors.slice(0, 50).map((e) =>
          '<li>Dòng ' + e.line + ': ' + e.messages.map(esc).join(' ') + '</li>').join('') + '</ul>';
      }
      out.innerHTML = html;
      toast('Nhập xong: ' + res.added.length + ' bản ghi mới.', res.added.length ? 'ok' : 'error');
    }

    /* --- Xuất CSV --- */
    function exportCSV() {
      const list = Core.filterRecords(records, getFilters());
      if (!list.length) { toast('Không có dữ liệu để xuất.', 'error'); return; }
      const blob = new Blob([Core.toCSV(list)], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'container-soi-chieu-' + todayLocal() + '.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('Đã xuất ' + list.length + ' bản ghi ra CSV.');
    }

    /* --- Khởi động --- */
    async function init() {
      fillSelect($('#fLocation'), Core.LOCATIONS, 'Tất cả địa điểm');
      fillSelect($('#fStatus'), Core.STATUSES, 'Tất cả trạng thái');
      const f = form();
      fillSelect(f.elements.diaDiem, Core.LOCATIONS);
      fillSelect(f.elements.trangThai, Core.STATUSES);
      fillSelect(f.elements.ketQua, Core.RESULTS);

      const stored = loadFromStorage();
      if (stored) records = stored;
      else { records = await loadSample(); save(); }
      renderAll();

      // Bộ lọc: chỉ vẽ lại khi giá trị lọc thực sự thay đổi.
      // (Nếu vẽ lại cả khi ô tìm kiếm mất tiêu điểm, cú bấm "Sửa/Xóa" ngay sau đó sẽ bị mất.)
      let lastFilter = JSON.stringify(getFilters());
      const onFilter = () => {
        const cur = JSON.stringify(getFilters());
        if (cur === lastFilter) return;
        lastFilter = cur;
        renderTable();
      };
      ['#q', '#fFrom', '#fTo', '#fLocation', '#fStatus', '#fDup'].forEach((s) => {
        $(s).addEventListener('input', onFilter);
        $(s).addEventListener('change', onFilter);
      });
      $('#btnClearFilter').addEventListener('click', () => {
        $('#q').value = ''; $('#fFrom').value = ''; $('#fTo').value = '';
        $('#fLocation').value = ''; $('#fStatus').value = ''; $('#fDup').checked = false;
        onFilter();
      });

      // Trạng thái chưa "Đã soi" → tự đặt kết quả "Chưa có kết quả"
      f.elements.trangThai.addEventListener('change', () => {
        if (f.elements.trangThai.value !== 'Đã soi') f.elements.ketQua.value = 'Chưa có kết quả';
        else if (f.elements.ketQua.value === 'Chưa có kết quả') f.elements.ketQua.value = 'Bình thường';
      });

      $('#btnAdd').addEventListener('click', () => openForm(null));
      f.addEventListener('submit', submitForm);
      $('#formCancel').addEventListener('click', () => closeModal('#formModal'));

      $('#tbody').addEventListener('click', (ev) => {
        const btn = ev.target.closest('button[data-act]');
        if (!btn) return;
        const id = btn.closest('tr').dataset.id;
        if (btn.dataset.act === 'edit') openForm(records.find((r) => r.id === id));
        else deleteRecord(id);
      });

      $('#btnImport').addEventListener('click', () => {
        $('#importText').value = ''; $('#importFile').value = ''; $('#importResult').innerHTML = '';
        openModal('#importModal');
      });
      $('#importCancel').addEventListener('click', () => closeModal('#importModal'));
      $('#importFile').addEventListener('change', (ev) => {
        const file = ev.target.files[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) { toast('Tệp quá lớn (tối đa 2 MB).', 'error'); return; }
        const reader = new FileReader();
        reader.onload = () => { $('#importText').value = reader.result; };
        reader.readAsText(file, 'utf-8');
      });
      $('#importRun').addEventListener('click', () => {
        const text = $('#importText').value;
        if (!text.trim()) { toast('Chưa có nội dung để nhập.', 'error'); return; }
        runImport(text);
      });
      $('#btnTemplate').addEventListener('click', () => {
        $('#importText').value = Core.FIELDS.map((f) => f.label).join('\t') + '\n' +
          ['TSTU7654321', 'DEMO999001', '109876543210', 'Công ty TNHH Mẫu Nhập', '15/11/2026',
            Core.LOCATIONS[0], 'Chờ soi', 'Chưa có kết quả', 'Dòng mẫu'].join('\t');
      });

      $('#btnExport').addEventListener('click', exportCSV);

      $('#btnReset').addEventListener('click', async () => {
        const ok = await confirmBox('Khôi phục 20 bản ghi mẫu? Toàn bộ dữ liệu hiện tại sẽ bị thay thế.', 'Khôi phục');
        if (!ok) return;
        records = await loadSample();
        save();
        renderAll();
        toast('Đã khôi phục dữ liệu mẫu.');
      });

      document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape') return;
        if (!$('#confirmModal').hidden) $('#confirmCancel').click();
        else ['#formModal', '#importModal'].forEach((m) => { if (!$(m).hidden) closeModal(m); });
      });
    }

    document.addEventListener('DOMContentLoaded', init);
  })();
}
