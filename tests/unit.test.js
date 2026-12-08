// Kiểm thử đơn vị phần CORE. Chạy: node --test tests/unit.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app.js');
const sample = require('../data.json');

const base = () => ({
  soContainer: 'abcu1234567', soSeal: 'sl123456', ngaySoi: '15/11/2026', diaDiem: C.LOCATIONS[0],
  trangThai: 'Chờ soi', tenHang: 'Hàng thử nghiệm', ghiChu: ''
});

test('Cấu trúc dữ liệu V2 đúng thứ tự cột yêu cầu', () => {
  assert.deepEqual(C.FIELDS.map((f) => f.label), ['Số container', 'Số Seal', 'Ngày lựa chọn soi chiếu',
    'Đơn vị lựa chọn', 'Địa điểm soi chiếu', 'Trạng thái soi chiếu', 'Tên hàng', 'Ghi chú']);
  assert.deepEqual(C.LOCATIONS, ['Cảng Cát Lái', 'ĐKTT Giang Nam', 'Cảng SP-ITC']);
  assert.equal(C.STORAGE_KEY, 'qlcs_v2_records');
});

test('data.json có 20 bản ghi hợp lệ và khớp bộ sinh dữ liệu', () => {
  assert.equal(sample.length, 20);
  sample.forEach((r) => assert.ok(C.validateRecord(r).valid, r.id));
  assert.deepEqual(sample, C.generateSampleData(20));
});

test('Tìm kiếm theo container, Seal, tên hàng – không phân biệt hoa/thường, dấu', () => {
  const c = sample[0].soContainer;
  assert.equal(C.filterRecords(sample, { q: c.toLowerCase() }).length, C.filterRecords(sample, { q: c }).length);
  assert.ok(C.filterRecords(sample, { q: 'tstu' }).every((r) => r.soContainer.startsWith('TSTU')));
  assert.equal(C.filterRecords(sample, { q: sample[3].soSeal.toLowerCase() }).length, 1);
  const vai = C.filterRecords(sample, { q: 'vai may mac' });
  assert.ok(vai.length > 0 && vai.every((r) => r.tenHang === 'Vải may mặc các loại'));
  assert.equal(C.filterRecords(sample, { q: 'VẢI MAY' }).length, vai.length);
  assert.equal(C.filterRecords(sample, { q: '  ' }).length, 20);
  assert.equal(C.filterRecords(sample, { q: 'khongtontai' }).length, 0);
  // Ghi chú KHÔNG nằm trong phạm vi tra cứu
  assert.equal(C.filterRecords(sample, { q: 'Ưu tiên soi' }).length, 0);
});

test('Lọc theo ngày, địa điểm, trạng thái, trùng lặp', () => {
  const byDate = C.filterRecords(sample, { from: '2026-11-01', to: '2026-11-30' });
  assert.equal(byDate.length, sample.filter((r) => r.ngaySoi >= '2026-11-01' && r.ngaySoi <= '2026-11-30').length);
  assert.ok(byDate.length > 0 && byDate.length < 20);
  assert.equal(C.filterRecords(sample, { location: 'ĐKTT Giang Nam' }).length, 7);
  assert.ok(C.filterRecords(sample, { status: 'Đã soi' }).every((r) => r.trangThai === 'Đã soi'));
  const combo = C.filterRecords(sample, { status: 'Chờ soi', location: C.LOCATIONS[0] });
  assert.ok(combo.length > 0 && combo.every((r) => r.trangThai === 'Chờ soi' && r.diaDiem === C.LOCATIONS[0]));
  assert.equal(C.filterRecords(sample, { dupOnly: true }).length, 2);
});

test('Kiểm tra dữ liệu không hợp lệ', () => {
  assert.ok(C.validateRecord(base()).valid);
  const cases = {
    soContainer: ['', 'ABC123', 'ABCU123456', '1234ABCDEFG'],
    soSeal: ['', 'ab1', 'có dấu', 'x'.repeat(21), 'SL#123'],
    ngaySoi: ['', '30/02/2026', '2026-13-01', 'hôm nay', '01/01/1990'],
    diaDiem: ['Hà Nội', '', 'Điểm soi chiếu số 1'],
    trangThai: ['xong', ''],
    tenHang: ['', 'A', 'x'.repeat(301)],
    donViLuaChon: ['x'.repeat(101)],
    ghiChu: ['x'.repeat(501)]
  };
  for (const k in cases) for (const bad of cases[k]) {
    const v = C.validateRecord(Object.assign(base(), { [k]: bad }));
    assert.ok(!v.valid && v.errors[k], k + '=' + JSON.stringify(bad));
  }
});

test('Làm sạch dữ liệu: viết hoa, cắt khoảng trắng, đổi ngày, nhận địa điểm gõ tay', () => {
  const r = C.validateRecord(Object.assign(base(), {
    soContainer: ' abcu 123-4567 ', soSeal: ' sl 0012 ', tenHang: '  Máy   tính ',
    diaDiem: 'cang cat lai', trangThai: 'da soi'
  }));
  assert.ok(r.valid, JSON.stringify(r.errors));
  assert.equal(r.record.soContainer, 'ABCU1234567');
  assert.equal(r.record.soSeal, 'SL0012');
  assert.equal(r.record.tenHang, 'Máy tính');
  assert.equal(r.record.ngaySoi, '2026-11-15');
  assert.equal(r.record.diaDiem, 'Cảng Cát Lái');
  assert.equal(r.record.trangThai, 'Đã soi');
  assert.equal(C.cleanRecord({ diaDiem: 'dktt giang nam' }).diaDiem, 'ĐKTT Giang Nam');
  assert.equal(C.cleanRecord({ diaDiem: 'cang sp itc' }).diaDiem, 'Cảng SP-ITC');
});

test('Phát hiện trùng lặp: trùng container → cảnh báo; trùng container + Seal → chặn', () => {
  const ids = C.findDuplicateIds(sample);
  assert.equal(ids.size, 2);
  assert.ok(ids.has('mau05') && ids.has('mau20'));
  const s0 = sample[0];
  const exact = C.validateRecord(Object.assign(base(), { soContainer: s0.soContainer, soSeal: s0.soSeal })).record;
  assert.ok(C.isExactDuplicate(sample, exact));
  const sameCont = C.validateRecord(Object.assign(base(), { soContainer: s0.soContainer, soSeal: 'KHAC9999' })).record;
  assert.ok(!C.isExactDuplicate(sample, sameCont));
  assert.equal(C.findSameContainer(sample, sameCont).length, 1);
  // Khi sửa chính bản ghi đó (cùng id) thì không tính là trùng
  assert.ok(!C.isExactDuplicate(sample, Object.assign({}, s0)));
  assert.equal(C.findSameContainer(sample, Object.assign({}, s0)).length, 0);
});

test('Thống kê chính xác', () => {
  const s = C.computeStats(sample, '2026-11-04');
  assert.equal(s.total, 20);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  assert.equal(sum(s.byStatus), 20);
  assert.equal(sum(s.byLocation), 20);
  for (const st of C.STATUSES) assert.equal(s.byStatus[st], sample.filter((r) => r.trangThai === st).length);
  assert.deepEqual(s.byStatus, { 'Chờ soi': 7, 'Đang soi': 7, 'Đã soi': 6 });
  assert.deepEqual(s.byLocation, { 'Cảng Cát Lái': 7, 'ĐKTT Giang Nam': 7, 'Cảng SP-ITC': 6 });
  assert.equal(s.today, sample.filter((r) => r.ngaySoi === '2026-11-04').length);
  assert.equal(s.duplicateRecords, 2);
  assert.equal(s.duplicateContainers, 1);
  assert.equal(s.incomplete, 0);
  assert.equal(C.computeStats([]).total, 0);
});

test('Chuyển dữ liệu V1.0 sang V2.0 không mất thông tin', () => {
  const v1 = [{
    id: 'old1', soContainer: 'oldu1234567', soVanDon: 'DEMO1', soToKhai: '100000000001',
    tenDoanhNghiep: 'Công ty A', ngaySoi: '2026-11-02', diaDiem: 'Điểm soi chiếu số 1',
    trangThai: 'Đã soi', ketQua: 'Nghi vấn', ghiChu: 'ghi chú cũ'
  }];
  const [r] = C.migrateV1(v1);
  assert.equal(r.id, 'old1');
  assert.equal(r.soContainer, 'OLDU1234567');
  assert.equal(r.ngaySoi, '2026-11-02');
  assert.equal(r.trangThai, 'Đã soi');
  assert.equal(r.soSeal, '');
  assert.equal(r.tenHang, '');
  assert.equal(r.donViLuaChon, '');
  assert.equal(r.diaDiem, '');
  assert.match(r.ghiChu, /^ghi chú cũ \[V1: VĐ DEMO1; TK 100000000001; DN Công ty A; KQ Nghi vấn\]$/);
  assert.equal(C.computeStats([r]).incomplete, 1);
  assert.deepEqual(C.migrateV1(null), []);
});

test('Phân tích CSV/TSV: ngoặc kép, dấu phẩy trong ô, BOM, CRLF', () => {
  assert.equal(C.detectDelimiter('a\tb\n1\t2'), '\t');
  assert.equal(C.detectDelimiter('a;b;c\n'), ';');
  assert.equal(C.detectDelimiter('a,b\n'), ',');
  const rows = C.parseDelimited('\ufeffa,b,c\r\n"x, y","he said ""hi""",3\r\n\r\n');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['x, y', 'he said "hi"', '3']]);
  assert.deepEqual(C.parseDelimited('"dòng\nhai",b'), [['dòng\nhai', 'b']]);
});

test('Nhập TSV (copy từ Excel) – hợp lệ, lỗi và trùng', () => {
  const h = C.FIELDS.map((f) => f.label).join('\t');
  const good = ['TSTU7654321', 'SL999001', '15/11/2026', 'Đội Kiểm soát', C.LOCATIONS[0], 'Chờ soi', 'Hàng nhập thử', 'ok'].join('\t');
  const badRow = ['XX', 'S', '99/99/2026', '', 'Sai', 'Chờ soi', '', ''].join('\t');
  const s0 = sample[0];
  const dupRow = [s0.soContainer, s0.soSeal, s0.ngaySoi, s0.donViLuaChon, s0.diaDiem, s0.trangThai, s0.tenHang, ''].join('\t');
  const res = C.importText([h, good, badRow, dupRow, good].join('\n'), sample);
  assert.equal(res.added.length, 1);
  assert.equal(res.errors.length, 1);
  assert.equal(res.errors[0].line, 3);
  assert.equal(res.skippedDuplicates, 2); // dupRow + dòng good lặp lại
  assert.equal(res.added[0].ngaySoi, '2026-11-15');
});

test('Nhập: tiêu đề không dấu, cột đảo thứ tự / thiếu cột / tệp rỗng', () => {
  const r1 = C.importText('ten hang;seal;container;ngay;dia diem;trang thai\n' +
    'Giày dép;SL1234;DEMU7000001;20/11/2026;cang sp-itc;dang soi', []);
  assert.equal(r1.errors.length, 0, JSON.stringify(r1.errors));
  assert.equal(r1.added.length, 1);
  assert.equal(r1.added[0].diaDiem, 'Cảng SP-ITC');
  assert.equal(r1.added[0].trangThai, 'Đang soi');
  assert.equal(r1.added[0].ghiChu, '');
  const r2 = C.importText('Số container,Ghi chú\nABCU1234567,x', []);
  assert.equal(r2.added.length, 0);
  assert.match(r2.errors[0].messages[0], /Thiếu cột: Số Seal/);
  assert.equal(C.importText('', []).errors.length, 1);
});

test('Xuất CSV rồi nhập lại cho kết quả giống hệt (round-trip)', () => {
  const tricky = sample.slice(0, 3).map((r) => Object.assign({}, r));
  tricky[0].ghiChu = '=SUM(A1) "nguy hiểm", có dấu phẩy';
  tricky[1].tenHang = 'Hàng "Ngoặc kép", loại 1; dòng 2';
  tricky[2].soSeal = '0012345'; // Seal toàn số có số 0 đầu
  const csv = C.toCSV(tricky);
  assert.equal(csv.charCodeAt(0), 0xfeff, 'có BOM cho Excel');
  assert.ok(csv.includes('\r\n'));
  assert.ok(csv.startsWith('\ufeffSTT,Số container,Số Seal,Ngày lựa chọn soi chiếu,Đơn vị lựa chọn,Địa điểm soi chiếu,Trạng thái soi chiếu,Tên hàng,Ghi chú\r\n'));
  assert.ok(csv.includes('"=""0012345"""'), 'Seal toàn số giữ số 0 đầu trong Excel');
  assert.ok(csv.includes("'=SUM"), 'chặn công thức Excel');
  assert.ok(csv.includes('01/10/2026'), 'ngày dạng DD/MM/YYYY');
  const back = C.importText(csv, []);
  assert.equal(back.errors.length, 0, JSON.stringify(back.errors));
  assert.equal(back.added.length, 3);
  back.added.forEach((r, i) => {
    const { id, ...a } = r; const { id: _, ...b } = tricky[i];
    assert.deepEqual(a, b);
  });
});

test('Đơn vị lựa chọn: không bắt buộc, gợi ý, lọc và thống kê', () => {
  assert.ok(C.validateRecord(Object.assign(base(), { donViLuaChon: '' })).valid, 'bỏ trống vẫn hợp lệ');
  assert.equal(C.validateRecord(Object.assign(base(), { donViLuaChon: '  Đội   Kiểm soát ' })).record.donViLuaChon, 'Đội Kiểm soát');
  const list = sample.map((r) => Object.assign({}, r));
  list[0].donViLuaChon = 'đội kiểm soát'; // khác hoa/thường → vẫn là cùng 1 đơn vị
  list[1].donViLuaChon = '';
  assert.deepEqual(C.listUnits(list), ['Bộ phận Giám sát', 'Đội Kiểm soát', 'Phòng Quản lý rủi ro']);
  const s = C.computeStats(list);
  assert.equal(Object.values(s.byUnit).reduce((a, b) => a + b, 0), 20);
  assert.equal(s.byUnit[C.NO_UNIT], 1);
  assert.equal(s.byUnit['Phòng Quản lý rủi ro'], 9);
  assert.equal(C.filterRecords(list, { unit: 'Đội Kiểm soát' }).length, s.byUnit['Đội Kiểm soát']);
  assert.equal(C.filterRecords(list, { unit: 'doi kiem soat' }).length, s.byUnit['Đội Kiểm soát']);
  assert.deepEqual(C.filterRecords(list, { unit: C.NO_UNIT }).map((r) => r.id), [list[1].id]);
  const combo = C.filterRecords(list, { unit: 'Phòng Quản lý rủi ro', location: C.LOCATIONS[0] });
  assert.ok(combo.length > 0 && combo.every((r) => r.donViLuaChon === 'Phòng Quản lý rủi ro' && r.diaDiem === C.LOCATIONS[0]));
});

test('Nhập CSV có / không có cột Đơn vị lựa chọn', () => {
  const r1 = C.importText('Số container,Số Seal,Ngày,Đơn vị lựa chọn,Địa điểm,Trạng thái,Tên hàng\n' +
    'DEMU7000002,SL2222,20/11/2026,Đội Kiểm soát,Cảng Cát Lái,Chờ soi,Hàng A', []);
  assert.equal(r1.errors.length, 0, JSON.stringify(r1.errors));
  assert.equal(r1.added[0].donViLuaChon, 'Đội Kiểm soát');
  const r2 = C.importText('container,seal,ngay,dia diem,trang thai,ten hang\nDEMU7000003,SL3333,20/11/2026,Cảng Cát Lái,Chờ soi,Hàng B', []);
  assert.equal(r2.added.length, 1);
  assert.equal(r2.added[0].donViLuaChon, '');
  assert.ok(C.toCSV(sample.slice(0, 1)).includes(',Đơn vị lựa chọn,'));
});

test('normalizeText bỏ dấu và chữ hoa', () => {
  assert.equal(C.normalizeText('ĐKTT Giang Nam'), 'dktt giang nam');
  assert.equal(C.normalizeText('Cảng Cát Lái'), 'cang cat lai');
});
