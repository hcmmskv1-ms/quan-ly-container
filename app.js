/* =========================================================
 * TRA CỨU CONTAINER SOI CHIẾU – V2.0
 * JavaScript thuần, không thư viện ngoài.
 * Phần 1: CORE – các hàm xử lý dữ liệu thuần (kiểm thử được bằng Node).
 * Phần 2: UI   – gắn giao diện, chỉ chạy trong trình duyệt.
 * ========================================================= */
'use strict';

/* ---------------- PHẦN 1: CORE ---------------- */
const Core = (function () {
  const STORAGE_KEY = 'qlcs_v2_records';
  const LEGACY_KEY = 'qlcs_v1_records'; // dữ liệu của bản V1.0 (chỉ đọc để chuyển sang V2)

  const LOCATIONS = ['Cảng Cát Lái', 'ĐKTT Giang Nam', 'Cảng SP-ITC'];
  const STATUSES = ['Chờ soi', 'Đang soi', 'Đã soi'];

  // Danh sách cột dùng cho nhập/xuất CSV (thứ tự cột trong file, sau cột STT)
  const FIELDS = [
    { key: 'soContainer', label: 'Số container' },
    { key: 'soSeal', label: 'Số Seal' },
    { key: 'ngaySoi', label: 'Ngày lựa chọn soi chiếu' },
    { key: 'donViLuaChon', label: 'Đơn vị lựa chọn' },
    { key: 'diaDiem', label: 'Địa điểm soi chiếu' },
    { key: 'trangThai', label: 'Trạng thái soi chiếu' },
    { key: 'tenHang', label: 'Tên hàng' },
    { key: 'ghiChu', label: 'Ghi chú' }
  ];
  const OPTIONAL = ['donViLuaChon', 'ghiChu'];
  const NO_UNIT = '(Chưa ghi đơn vị)';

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

  /** Kiểm tra ngày có thật (vd 30/02 là sai). */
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

  /** Nhận tên địa điểm gõ tay (có/không dấu, hoa/thường) → tên chuẩn trong danh sách. */
  function matchLocation(v) {
    const n = normalizeText(v).replace(/[\s\-]/g, '');
    const found = LOCATIONS.find((l) => normalizeText(l).replace(/[\s\-]/g, '') === n);
    return found || String(v == null ? '' : v).trim();
  }
  function matchStatus(v) {
    const n = normalizeText(v);
    return STATUSES.find((s) => normalizeText(s) === n) || String(v == null ? '' : v).trim();
  }

  /** Làm sạch một bản ghi (cắt khoảng trắng, viết hoa số container, seal...). */
  function cleanRecord(raw) {
    const r = raw || {};
    const t = (v) => String(v == null ? '' : v).trim();
    return {
      id: r.id ? String(r.id) : makeId(),
      soContainer: t(r.soContainer).toUpperCase().replace(/[\s\-]/g, ''),
      soSeal: t(r.soSeal).toUpperCase().replace(/\s/g, ''),
      ngaySoi: parseDate(r.ngaySoi) || t(r.ngaySoi),
      donViLuaChon: t(r.donViLuaChon).replace(/\s+/g, ' '),
      diaDiem: matchLocation(r.diaDiem),
      trangThai: matchStatus(r.trangThai),
      tenHang: t(r.tenHang).replace(/\s+/g, ' '),
      ghiChu: t(r.ghiChu)
    };
  }

  /** Kiểm tra hợp lệ. Trả về { valid, errors: {field: thông báo}, record: bản ghi đã làm sạch }. */
  function validateRecord(raw) {
    const rec = cleanRecord(raw);
    const e = {};
    if (!/^[A-Z]{4}\d{7}$/.test(rec.soContainer))
      e.soContainer = 'Số container gồm 4 chữ cái + 7 chữ số (vd: ABCU1234567).';
    if (!/^[A-Z0-9\-\/]{4,20}$/.test(rec.soSeal))
      e.soSeal = 'Số Seal 4–20 ký tự, chỉ gồm chữ, số, "-" hoặc "/".';
    if (!parseDate(rec.ngaySoi))
      e.ngaySoi = 'Ngày không hợp lệ (dạng DD/MM/YYYY hoặc YYYY-MM-DD).';
    if (LOCATIONS.indexOf(rec.diaDiem) < 0)
      e.diaDiem = 'Địa điểm phải là: ' + LOCATIONS.join(', ') + '.';
    if (STATUSES.indexOf(rec.trangThai) < 0)
      e.trangThai = 'Trạng thái phải là: ' + STATUSES.join(', ') + '.';
    if (rec.tenHang.length < 2 || rec.tenHang.length > 300)
      e.tenHang = 'Tên hàng từ 2–300 ký tự.';
    if (rec.donViLuaChon.length > 100)
      e.donViLuaChon = 'Đơn vị lựa chọn tối đa 100 ký tự.';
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

  /** Bản ghi khác (khác id) có cùng số container → cảnh báo, hỏi xác nhận. */
  function findSameContainer(records, rec) {
    return records.filter((r) => r.id !== rec.id && r.soContainer === rec.soContainer);
  }

  /** Trùng hoàn toàn: cùng số container VÀ cùng số Seal → chặn không cho lưu. */
  function isExactDuplicate(records, rec) {
    return records.some((r) => r.id !== rec.id && r.soContainer === rec.soContainer && r.soSeal === rec.soSeal);
  }

  /**
   * Lọc dữ liệu. f = { q, from, to, unit, location, status, dupOnly }
   * unit: tên đơn vị lựa chọn (không phân biệt hoa/thường, dấu); NO_UNIT = bản ghi chưa ghi đơn vị.
   * q: tìm trong số container, số Seal, tên hàng (không phân biệt hoa/thường, dấu, khoảng trắng).
   */
  function filterRecords(records, f) {
    f = f || {};
    const q = normalizeText(f.q).replace(/\s+/g, '');
    const dup = f.dupOnly ? findDuplicateIds(records) : null;
    const unit = f.unit === NO_UNIT ? NO_UNIT : normalizeText(f.unit);
    return records.filter((r) => {
      if (q) {
        const hay = [r.soContainer, r.soSeal, r.tenHang].map((v) => normalizeText(v).replace(/\s+/g, ''));
        if (!hay.some((h) => h.indexOf(q) >= 0)) return false;
      }
      if (f.from && r.ngaySoi < f.from) return false;
      if (f.to && r.ngaySoi > f.to) return false;
      if (unit === NO_UNIT && r.donViLuaChon) return false;
      if (unit && unit !== NO_UNIT && normalizeText(r.donViLuaChon) !== unit) return false;
      if (f.location && r.diaDiem !== f.location) return false;
      if (f.status && r.trangThai !== f.status) return false;
      if (dup && !dup.has(r.id)) return false;
      return true;
    });
  }

  /** Danh sách đơn vị lựa chọn đã dùng (không trùng, không phân biệt hoa/thường, xếp A→Z). */
  function listUnits(records) {
    // Mỗi đơn vị (bỏ qua hoa/thường, dấu) lấy cách viết xuất hiện nhiều nhất làm tên hiển thị.
    const groups = {};
    (records || []).forEach((r) => {
      const v = String(r.donViLuaChon || '').trim();
      if (!v) return;
      const g = groups[normalizeText(v)] = groups[normalizeText(v)] || {};
      g[v] = (g[v] || 0) + 1;
    });
    return Object.values(groups)
      .map((g) => Object.keys(g).reduce((best, v) => (g[v] > g[best] ? v : best)))
      .sort((x, y) => x.localeCompare(y, 'vi'));
  }

  /** Thống kê tự động. today = 'YYYY-MM-DD' (để đếm container chọn soi hôm nay). */
  function computeStats(records, today) {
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
      today: today ? records.filter((r) => r.ngaySoi === today).length : 0,
      byStatus: count(STATUSES, 'trangThai'),
      byLocation: count(LOCATIONS, 'diaDiem'),
      byUnit: (function () {
        const o = {};
        listUnits(records).forEach((u) => { o[u] = 0; });
        const keyOf = {};
        Object.keys(o).forEach((u) => { keyOf[normalizeText(u)] = u; });
        records.forEach((r) => {
          const k = r.donViLuaChon ? keyOf[normalizeText(r.donViLuaChon)] : NO_UNIT;
          o[k] = (o[k] || 0) + 1;
        });
        return o;
      })(),
      duplicateRecords: dup.size,
      duplicateContainers: dupContainers.size,
      incomplete: records.filter((r) => !validateRecord(r).valid).length
    };
  }

  /**
   * Chuyển dữ liệu bản V1.0 sang V2.0.
   * Giữ: số container, ngày, trạng thái, ghi chú. Số vận đơn/tờ khai/doanh nghiệp/kết quả
   * được ghi vào cuối "Ghi chú" để không mất thông tin. Số Seal, Tên hàng để trống → cần bổ sung.
   * Địa điểm cũ ("Điểm soi chiếu số 1"...) không còn dùng → để trống, cần chọn lại.
   */
  function migrateV1(list) {
    if (!Array.isArray(list)) return [];
    return list.map((r) => {
      r = r || {};
      const old = [];
      if (r.soVanDon) old.push('VĐ ' + r.soVanDon);
      if (r.soToKhai) old.push('TK ' + r.soToKhai);
      if (r.tenDoanhNghiep) old.push('DN ' + r.tenDoanhNghiep);
      if (r.ketQua && r.ketQua !== 'Chưa có kết quả') old.push('KQ ' + r.ketQua);
      const note = [r.ghiChu, old.length ? '[V1: ' + old.join('; ') + ']' : ''].filter(Boolean).join(' ');
      return cleanRecord({
        id: r.id, soContainer: r.soContainer, soSeal: '', ngaySoi: r.ngaySoi, donViLuaChon: '',
        diaDiem: LOCATIONS.indexOf(r.diaDiem) >= 0 ? r.diaDiem : '',
        trangThai: r.trangThai, tenHang: '', ghiChu: note.slice(0, 500)
      });
    });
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
    const n = normalizeText(h).replace(/^'/, '').replace(/\s+/g, ' ');
    const aliases = {
      soContainer: ['so container', 'container', 'socontainer', 'so cont', 'cont'],
      soSeal: ['so seal', 'seal', 'soseal', 'so niem phong'],
      donViLuaChon: ['don vi lua chon', 'don vi lua chon soi chieu', 'don vi', 'donviluachon', 'dv lua chon'],
      ngaySoi: ['ngay lua chon soi chieu', 'ngay soi chieu', 'ngay soi', 'ngay', 'ngaysoi'],
      diaDiem: ['dia diem soi chieu', 'dia diem', 'diadiem'],
      trangThai: ['trang thai soi chieu', 'trang thai', 'trangthai'],
      tenHang: ['ten hang', 'tenhang', 'mat hang', 'hang hoa'],
      ghiChu: ['ghi chu', 'ghichu'],
      stt: ['stt', 'so thu tu', 'so tt']
    };
    for (const k in aliases) if (aliases[k].indexOf(n) >= 0) return k;
    return null;
  }

  /**
   * Nhập dữ liệu từ văn bản CSV/TSV.
   * Trả về { added: [bản ghi hợp lệ], errors: [{line, messages}], skippedDuplicates: n }
   * Bản ghi trùng hoàn toàn (container + seal) với dữ liệu hiện có/đã nhập sẽ bị bỏ qua.
   */
  function importText(text, existing) {
    const rows = parseDelimited(text);
    const result = { added: [], errors: [], skippedDuplicates: 0 };
    if (rows.length < 2) {
      result.errors.push({ line: 1, messages: ['Tệp cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu.'] });
      return result;
    }
    const keys = rows[0].map(headerToKey);
    const missing = FIELDS.filter((f) => OPTIONAL.indexOf(f.key) < 0 && keys.indexOf(f.key) < 0);
    if (missing.length) {
      result.errors.push({ line: 1, messages: ['Thiếu cột: ' + missing.map((f) => f.label).join(', ')] });
      return result;
    }
    const pool = (existing || []).slice();
    for (let i = 1; i < rows.length; i++) {
      const raw = {};
      keys.forEach((k, j) => {
        if (k && k !== 'stt') raw[k] = String(rows[i][j] == null ? '' : rows[i][j])
          .replace(/^="(.*)"$/, '$1')        // ô dạng ="..." do chính ứng dụng xuất ra
          .replace(/^'(?=[=+\-@])/, '');     // bỏ dấu ' chống công thức
      });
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

  /** Ô chỉ gồm chữ số (vd Seal "0012345"): ghi dạng ="..." để Excel giữ số 0 đầu. */
  function excelTextCell(v) {
    const s = String(v == null ? '' : v);
    return /^\d+$/.test(s) ? '"=""' + s + '"""' : csvCell(s);
  }

  /** Xuất CSV (UTF-8 có BOM, dấu phẩy, CRLF) – mở được bằng Excel, giữ tiếng Việt. */
  function toCSV(records) {
    const header = ['STT'].concat(FIELDS.map((f) => f.label));
    const lines = [header.map(csvCell).join(',')];
    records.forEach((r, i) => {
      const cells = [String(i + 1)].concat(FIELDS.map((f) => {
        if (f.key === 'ngaySoi') return csvCell(formatDateVN(r.ngaySoi) || r.ngaySoi);
        if (f.key === 'soSeal') return excelTextCell(r.soSeal);
        return csvCell(r[f.key]);
      }));
      lines.push(cells.join(','));
    });
    return '\ufeff' + lines.join('\r\n') + '\r\n';
  }

  /* ---------- Dữ liệu giả lập ---------- */

  /** Tạo n bản ghi giả lập (xác định, không phải dữ liệu thật). */
  function generateSampleData(n) {
    n = n || 20;
    const prefixes = ['TSTU', 'DEMU', 'MAUU', 'SIMU', 'FAKU'];
    const goods = [
      'Linh kiện điện tử (giả lập)',
      'Vải may mặc các loại',
      'Máy móc thiết bị công nghiệp',
      'Đồ gia dụng bằng nhựa',
      'Hạt nhựa nguyên sinh',
      'Giày dép thành phẩm',
      'Phụ tùng ô tô'
    ];
    const notes = ['', 'Dữ liệu giả lập', '', 'Ưu tiên soi trong ngày', '', ''];
    const units = ['Phòng Quản lý rủi ro', 'Đội Kiểm soát', 'Bộ phận Giám sát', 'Phòng Quản lý rủi ro'];
    const list = [];
    for (let i = 0; i < n; i++) {
      const day = 1 + ((i * 3) % 28);
      list.push({
        id: 'mau' + String(i + 1).padStart(2, '0'),
        soContainer: prefixes[i % 5] + String(1000000 + i * 37421).slice(0, 7),
        soSeal: 'SL' + String(500000 + i * 7919),
        ngaySoi: '2026-' + String(10 + (i % 2)).padStart(2, '0') + '-' + String(day).padStart(2, '0'),
        donViLuaChon: units[i % 4],
        diaDiem: LOCATIONS[i % 3],
        trangThai: STATUSES[i % 3],
        tenHang: goods[i % 7],
        ghiChu: notes[i % 6]
      });
    }
    // Cố ý tạo 1 cặp trùng số container (khác Seal) để minh họa chức năng phát hiện trùng lặp
    if (n >= 20) {
      list[19].soContainer = list[4].soContainer;
      list[19].ghiChu = 'Bản ghi mẫu trùng số container (để thử nghiệm)';
    }
    return list;
  }

  return {
    STORAGE_KEY, LEGACY_KEY, LOCATIONS, STATUSES, FIELDS, NO_UNIT, listUnits,
    normalizeText, makeId, parseDate, formatDateVN, cleanRecord, validateRecord,
    findDuplicateIds, findSameContainer, isExactDuplicate, filterRecords, computeStats, migrateV1,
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

    function readJSON(key) {
      try {
        const raw = localStorage.getItem(key);
        if (raw === null) return null;
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : null;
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

    function getFilters() {
      return {
        q: $('#q').value,
        from: $('#fFrom').value,
        to: $('#fTo').value,
        unit: $('#fUnit').value,
        location: $('#fLocation').value,
        status: $('#fStatus').value,
        dupOnly: $('#fDup').checked
      };
    }

    /* --- Vẽ thống kê --- */
    function renderStats() {
      const s = Core.computeStats(records, todayLocal());
      const card = (label, val, cls, key) =>
        '<div class="stat ' + (cls || '') + '" data-stat="' + key + '"><span class="stat-val">' + val + '</span><span class="stat-label">' + esc(label) + '</span></div>';
      $('#stats').innerHTML =
        card('Tổng số container', s.total, 'primary', 'total') +
        card('Chọn soi hôm nay', s.today, '', 'today') +
        card('Chờ soi', s.byStatus['Chờ soi'], '', 'wait') +
        card('Đang soi', s.byStatus['Đang soi'], '', 'doing') +
        card('Đã soi', s.byStatus['Đã soi'], '', 'done') +
        card('Bản ghi trùng container', s.duplicateRecords, s.duplicateRecords ? 'danger' : '', 'dup') +
        (s.incomplete ? card('Cần bổ sung thông tin', s.incomplete, 'warn', 'incomplete') : '');
      $('#statsLocation').innerHTML = Core.LOCATIONS.map((l) =>
        '<li><span>' + esc(l) + '</span><b>' + s.byLocation[l] + '</b></li>').join('');
      $('#statsUnit').innerHTML = Object.keys(s.byUnit).map((u) =>
        '<li><span>' + esc(u) + '</span><b>' + s.byUnit[u] + '</b></li>').join('') ||
        '<li><span>Chưa có dữ liệu</span><b>0</b></li>';
    }

    /* --- Vẽ bảng --- */
    function renderTable() {
      const list = Core.filterRecords(records, getFilters());
      const dup = Core.findDuplicateIds(records);
      $('#resultCount').textContent = 'Hiển thị ' + list.length + ' / ' + records.length + ' bản ghi';
      const tbody = $('#tbody');
      if (!list.length) {
        tbody.innerHTML = '<tr class="empty"><td colspan="10">Không có dữ liệu phù hợp.</td></tr>';
        return;
      }
      const dash = (v) => (v ? esc(v) : '<span class="missing">— cần bổ sung</span>');
      tbody.innerHTML = list.map((r, i) => {
        const isDup = dup.has(r.id);
        return '<tr data-id="' + esc(r.id) + '"' + (isDup ? ' class="dup"' : '') + '>' +
          '<td data-label="STT">' + (i + 1) + '</td>' +
          '<td data-label="Số container" class="mono strong">' + esc(r.soContainer) +
            (isDup ? ' <span class="badge-dup" title="Số container bị trùng">Trùng</span>' : '') + '</td>' +
          '<td data-label="Số Seal" class="mono">' + dash(r.soSeal) + '</td>' +
          '<td data-label="Ngày soi">' + esc(Core.formatDateVN(r.ngaySoi) || r.ngaySoi) + '</td>' +
          '<td data-label="Đơn vị lựa chọn">' + esc(r.donViLuaChon) + '</td>' +
          '<td data-label="Địa điểm">' + dash(r.diaDiem) + '</td>' +
          '<td data-label="Trạng thái"><span class="pill ' + statusClass(r.trangThai) + '">' + esc(r.trangThai) + '</span></td>' +
          '<td data-label="Tên hàng">' + dash(r.tenHang) + '</td>' +
          '<td data-label="Ghi chú" class="note">' + esc(r.ghiChu) + '</td>' +
          '<td class="actions"><button type="button" class="btn small" data-act="edit">Sửa</button>' +
          '<button type="button" class="btn small danger" data-act="del">Xóa</button></td>' +
          '</tr>';
      }).join('');
    }

    /** Cập nhật danh sách đơn vị cho bộ lọc và gợi ý khi gõ (giữ lựa chọn đang chọn). */
    function renderUnits() {
      const units = Core.listUnits(records);
      const sel = $('#fUnit');
      const cur = sel.value;
      fillSelect(sel, units.concat(records.some((r) => !r.donViLuaChon) ? [Core.NO_UNIT] : []), 'Tất cả đơn vị');
      sel.value = cur;
      if (sel.value !== cur) sel.value = '';
      $('#dlDonVi').innerHTML = units.map((u) => '<option value="' + esc(u) + '"></option>').join('');
    }

    function renderAll() { renderUnits(); renderStats(); renderTable(); }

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
      const data = rec || { ngaySoi: todayLocal(), trangThai: 'Chờ soi', diaDiem: Core.LOCATIONS[0] };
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
        const e = f.querySelector('.err[data-for="soSeal"]');
        e.textContent = 'Đã có bản ghi cùng số container và số Seal này.';
        f.elements.soContainer.classList.add('invalid');
        f.elements.soSeal.classList.add('invalid');
        toast('Bản ghi bị trùng hoàn toàn, không thể lưu.', 'error');
        return;
      }
      const same = Core.findSameContainer(records, rec);
      if (same.length) {
        const ok = await confirmBox('Số container ' + rec.soContainer + ' đã có trong ' + same.length +
          ' bản ghi khác (Seal ' + same.map((s) => s.soSeal || '?').join(', ') + '). Vẫn lưu?', 'Vẫn lưu');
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
      const ok = await confirmBox('Bạn có chắc muốn xóa container ' + r.soContainer +
        (r.soSeal ? ' (Seal ' + r.soSeal + ')' : '') + '? Thao tác không thể hoàn tác.', 'Xóa');
      if (!ok) return;
      records = records.filter((x) => x.id !== id);
      save();
      renderAll();
      toast('Đã xóa container ' + r.soContainer + '.');
    }

    /* --- Nhập CSV/TSV --- */
    async function runImport(text) {
      const res = Core.importText(text, records);
      if (res.added.length) {
        const ok = await confirmBox('Thêm ' + res.added.length + ' bản ghi hợp lệ vào danh sách? (Bỏ qua ' +
          res.skippedDuplicates + ' dòng trùng, ' + res.errors.length + ' dòng lỗi.)', 'Nhập');
        if (!ok) return;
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
      fillSelect(f.elements.diaDiem, Core.LOCATIONS, '-- Chọn địa điểm --');
      fillSelect(f.elements.trangThai, Core.STATUSES);

      const stored = readJSON(Core.STORAGE_KEY);
      const legacy = stored ? null : readJSON(Core.LEGACY_KEY);
      if (stored) records = stored.map(Core.cleanRecord);
      else if (legacy && legacy.length) {
        records = Core.migrateV1(legacy);
        save();
        toast('Đã chuyển ' + records.length + ' bản ghi từ V1.0. Hãy bổ sung Số Seal, Tên hàng, Địa điểm.', 'ok');
      } else { records = await loadSample(); save(); }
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
      ['#q', '#fFrom', '#fTo', '#fUnit', '#fLocation', '#fStatus', '#fDup'].forEach((s) => {
        $(s).addEventListener('input', onFilter);
        $(s).addEventListener('change', onFilter);
      });
      $('#btnClearFilter').addEventListener('click', () => {
        $('#q').value = ''; $('#fFrom').value = ''; $('#fTo').value = ''; $('#fUnit').value = '';
        $('#fLocation').value = ''; $('#fStatus').value = ''; $('#fDup').checked = false;
        onFilter();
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
        $('#importText').value = Core.FIELDS.map((fd) => fd.label).join('\t') + '\n' +
          ['TSTU7654321', 'SL999001', '15/11/2026', 'Phòng Quản lý rủi ro', Core.LOCATIONS[0], 'Chờ soi', 'Hàng mẫu nhập thử', 'Dòng mẫu'].join('\t');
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
