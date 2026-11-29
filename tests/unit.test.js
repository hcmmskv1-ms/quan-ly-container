// Kiểm thử đơn vị phần CORE. Chạy: node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../app.js');
const sample = require('../data.json');

const base = () => ({
  soContainer: 'abcu1234567', soVanDon: 'demo1', soToKhai: '123456789012',
  tenDoanhNghiep: 'Công ty Mẫu', ngaySoi: '15/11/2026', diaDiem: C.LOCATIONS[0],
  trangThai: 'Chờ soi', ketQua: 'Chưa có kết quả', ghiChu: ''
});

test('data.json có 20 bản ghi hợp lệ và khớp bộ sinh dữ liệu', () => {
  assert.equal(sample.length, 20);
  sample.forEach((r) => assert.ok(C.validateRecord(r).valid, r.id));
  assert.deepEqual(sample, C.generateSampleData(20));
});

test('Tìm kiếm không phân biệt chữ hoa/thường (container, vận đơn, tờ khai)', () => {
  const c = sample[0].soContainer;
  assert.equal(C.filterRecords(sample, { q: c.toLowerCase() }).length, C.filterRecords(sample, { q: c }).length);
  assert.ok(C.filterRecords(sample, { q: 'tstu' }).every((r) => r.soContainer.startsWith('TSTU')));
  assert.equal(C.filterRecords(sample, { q: 'demo240013' })[0].soVanDon, 'DEMO240013');
  assert.equal(C.filterRecords(sample, { q: sample[3].soToKhai }).length, 1);
  assert.equal(C.filterRecords(sample, { q: '  ' }).length, 20);
  assert.equal(C.filterRecords(sample, { q: 'khongtontai' }).length, 0);
  // Tìm theo tên doanh nghiệp KHÔNG nằm trong phạm vi tra cứu
  assert.equal(C.filterRecords(sample, { q: 'Công ty' }).length, 0);
});

test('Lọc theo ngày, địa điểm, trạng thái, trùng lặp', () => {
  const byDate = C.filterRecords(sample, { from: '2026-11-01', to: '2026-11-30' });
  assert.equal(byDate.length, sample.filter((r) => r.ngaySoi >= '2026-11-01' && r.ngaySoi <= '2026-11-30').length);
  assert.ok(byDate.length > 0 && byDate.length < 20);
  const loc = C.filterRecords(sample, { location: C.LOCATIONS[1] });
  assert.equal(loc.length, 5);
  const st = C.filterRecords(sample, { status: 'Đã soi' });
  assert.ok(st.every((r) => r.trangThai === 'Đã soi'));
  const combo = C.filterRecords(sample, { status: 'Chờ soi', location: C.LOCATIONS[0] });
  assert.ok(combo.every((r) => r.trangThai === 'Chờ soi' && r.diaDiem === C.LOCATIONS[0]));
  assert.equal(C.filterRecords(sample, { dupOnly: true }).length, 2);
});

test('Kiểm tra dữ liệu không hợp lệ', () => {
  assert.ok(C.validateRecord(base()).valid);
  const cases = {
    soContainer: ['', 'ABC123', 'ABCU123456', '1234ABCDEFG'],
    soVanDon: ['', 'ab', 'có dấu', 'x'.repeat(31)],
    soToKhai: ['', '12345', '12345678901a', '1234567890123'],
    tenDoanhNghiep: ['', 'A'],
    ngaySoi: ['', '30/02/2026', '2026-13-01', 'hôm nay', '01/01/1990'],
    diaDiem: ['Hà Nội', ''],
    trangThai: ['xong', ''],
    ghiChu: ['x'.repeat(501)]
  };
  for (const k in cases) for (const bad of cases[k]) {
    const v = C.validateRecord(Object.assign(base(), { [k]: bad }));
    assert.ok(!v.valid && v.errors[k], k + '=' + JSON.stringify(bad));
  }
  // Ràng buộc trạng thái – kết quả
  assert.ok(C.validateRecord(Object.assign(base(), { ketQua: 'Nghi vấn' })).errors.ketQua);
  assert.ok(C.validateRecord(Object.assign(base(), { trangThai: 'Đã soi' })).errors.ketQua);
  assert.ok(C.validateRecord(Object.assign(base(), { trangThai: 'Đã soi', ketQua: 'Nghi vấn' })).valid);
});

test('Làm sạch dữ liệu: viết hoa container, cắt khoảng trắng, đổi ngày', () => {
  const r = C.validateRecord(Object.assign(base(), { soContainer: ' abcu 123-4567 ', soToKhai: '1234 5678 9012' })).record;
  assert.equal(r.soContainer, 'ABCU1234567');
  assert.equal(r.soToKhai, '123456789012');
  assert.equal(r.ngaySoi, '2026-11-15');
});

test('Phát hiện trùng lặp', () => {
  const ids = C.findDuplicateIds(sample);
  assert.equal(ids.size, 2);
  assert.ok(ids.has('mau05') && ids.has('mau20'));
  const rec = C.validateRecord(Object.assign(base(), { soContainer: sample[0].soContainer, soToKhai: sample[0].soToKhai })).record;
  assert.ok(C.isExactDuplicate(sample, rec));
  assert.equal(C.findSameContainer(sample, rec).length, 1);
  // Khi sửa chính bản ghi đó (cùng id) thì không tính là trùng
  assert.ok(!C.isExactDuplicate(sample, Object.assign({}, sample[0])));
});

test('Thống kê chính xác', () => {
  const s = C.computeStats(sample);
  assert.equal(s.total, 20);
  const sumStatus = Object.values(s.byStatus).reduce((a, b) => a + b, 0);
  const sumResult = Object.values(s.byResult).reduce((a, b) => a + b, 0);
  const sumLoc = Object.values(s.byLocation).reduce((a, b) => a + b, 0);
  assert.equal(sumStatus, 20); assert.equal(sumResult, 20); assert.equal(sumLoc, 20);
  for (const st of C.STATUSES) assert.equal(s.byStatus[st], sample.filter((r) => r.trangThai === st).length);
  for (const rs of C.RESULTS) assert.equal(s.byResult[rs], sample.filter((r) => r.ketQua === rs).length);
  assert.deepEqual(s.byStatus, { 'Chờ soi': 7, 'Đang soi': 7, 'Đã soi': 6 });
  assert.equal(s.byResult['Chưa có kết quả'], 14);
  assert.equal(s.duplicateRecords, 2);
  assert.equal(s.duplicateContainers, 1);
  assert.equal(C.computeStats([]).total, 0);
});

test('Phân tích CSV/TSV: ngoặc kép, dấu phẩy trong ô, BOM, CRLF', () => {
  assert.equal(C.detectDelimiter('a\tb\n1\t2'), '\t');
  assert.equal(C.detectDelimiter('a;b;c\n'), ';');
  assert.equal(C.detectDelimiter('a,b\n'), ',');
  const rows = C.parseDelimited('﻿a,b,c\r\n"x, y","he said ""hi""",3\r\n\r\n');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['x, y', 'he said "hi"', '3']]);
  assert.deepEqual(C.parseDelimited('"dòng\nhai",b'), [['dòng\nhai', 'b']]);
});

test('Nhập TSV (copy từ Excel) – hợp lệ, lỗi và trùng', () => {
  const h = C.FIELDS.map((f) => f.label).join('\t');
  const good = ['TSTU7654321', 'DEMO999001', '109876543210', 'Công ty TNHH Mẫu Nhập', '15/11/2026', C.LOCATIONS[0], 'Chờ soi', 'Chưa có kết quả', 'ok'].join('\t');
  const badRow = ['XX', 'DEMO1', '1', 'Cty', '99/99/2026', 'Sai', 'Chờ soi', '', ''].join('\t');
  const s0 = sample[0];
  const dupRow = [s0.soContainer, s0.soVanDon, s0.soToKhai, s0.tenDoanhNghiep, s0.ngaySoi, s0.diaDiem, s0.trangThai, s0.ketQua, ''].join('\t');
  const res = C.importText([h, good, badRow, dupRow, good].join('\n'), sample);
  assert.equal(res.added.length, 1);
  assert.equal(res.errors.length, 1);
  assert.equal(res.errors[0].line, 3);
  assert.equal(res.skippedDuplicates, 2); // dupRow + dòng good lặp lại
  assert.equal(res.added[0].ngaySoi, '2026-11-15');
});

test('Nhập: tiêu đề không dấu / thiếu cột / tệp rỗng', () => {
  const r1 = C.importText('so container,so van don,so to khai,ten doanh nghiep,ngay soi,dia diem,trang thai\n' +
    'DEMU7000001,DEMO1234,100000000999,Cong ty X,2026-11-20,' + C.LOCATIONS[2] + ',Đang soi', []);
  assert.equal(r1.added.length, 1);
  assert.equal(r1.added[0].ketQua, 'Chưa có kết quả');
  const r2 = C.importText('Số container,Ghi chú\nABCU1234567,x', []);
  assert.equal(r2.added.length, 0);
  assert.match(r2.errors[0].messages[0], /Thiếu cột/);
  assert.equal(C.importText('', []).errors.length, 1);
});

test('Xuất CSV rồi nhập lại cho kết quả giống hệt (round-trip)', () => {
  const tricky = sample.slice(0, 3).map((r) => Object.assign({}, r));
  tricky[0].ghiChu = '=SUM(A1) "nguy hiểm", có dấu phẩy';
  tricky[1].tenDoanhNghiep = 'Công ty "Ngoặc kép", Chi nhánh 1';
  const csv = C.toCSV(tricky);
  assert.equal(csv.charCodeAt(0), 0xfeff, 'có BOM cho Excel');
  assert.ok(csv.includes('\r\n'));
  assert.ok(csv.includes('"=""' + tricky[0].soToKhai + '"""'), 'tờ khai giữ dạng văn bản');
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

test('normalizeText bỏ dấu và chữ hoa', () => {
  assert.equal(C.normalizeText('ĐIỂM Soi Chiếu'), 'diem soi chieu');
});
