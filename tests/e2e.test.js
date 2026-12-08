// Kiểm thử giao diện trong trình duyệt thật (Chromium + Playwright).
// Chạy: node tests/e2e.test.js   (cần cài Playwright: npm i -D playwright)
// Script tự mở máy chủ tĩnh tại cổng 8123.
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..');
const PORT = 8123;
const URL = 'http://localhost:' + PORT + '/index.html';
const SHOTS = process.env.SHOT_DIR || null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };

function serve() {
  return http.createServer((req, res) => {
    const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
    fs.createReadStream(p).pipe(res);
  }).listen(PORT);
}

let passed = 0;
async function step(name, fn) {
  try { await fn(); passed++; console.log('  ✔ ' + name); }
  catch (e) { console.log('  ✘ ' + name + '\n    ' + e.message.split('\n')[0]); process.exitCode = 1; if (SHOTS && global.__page) await global.__page.screenshot({ path: path.join(SHOTS, 'fail-' + passed + '.png') }).catch(() => {}); }
}

const rows = (page) => page.locator('#tbody tr:not(.empty)').count();
const stat = (page, key) => page.locator('[data-stat="' + key + '"] .stat-val').innerText().then(Number);

async function fillForm(page, d) {
  for (const [k, v] of Object.entries(d)) {
    const el = page.locator('#recordForm [name="' + k + '"]');
    const tag = await el.evaluate((n) => n.tagName);
    if (tag === 'SELECT') await el.selectOption(v); else await el.fill(v);
  }
}

async function desktopSuite(browser) {
  console.log('Máy tính (1366x900):');
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  global.__page = page;
  await page.goto(URL);
  await page.waitForSelector('#tbody tr');

  await step('Tải 20 bản ghi mẫu, đúng 10 cột và thống kê ban đầu', async () => {
    assert.equal(await rows(page), 20);
    assert.deepEqual(await page.locator('table.data th').allInnerTexts(),
      ['STT', 'Số container', 'Số Seal', 'Ngày soi', 'Đơn vị lựa chọn', 'Địa điểm', 'Trạng thái', 'Tên hàng', 'Ghi chú', 'Thao tác']);
    assert.equal(await stat(page, 'total'), 20);
    assert.equal(await stat(page, 'wait'), 7);
    assert.equal(await stat(page, 'doing'), 7);
    assert.equal(await stat(page, 'done'), 6);
    assert.equal(await stat(page, 'dup'), 2);
    assert.equal(await page.locator('#tbody tr.dup').count(), 2);
    assert.equal(await page.locator('[data-stat="incomplete"]').count(), 0);
    assert.deepEqual(await page.locator('#statsLocation b').allTextContents(), ['7', '7', '6']);
    assert.deepEqual(await page.locator('#statsUnit b').allTextContents(), ['5', '5', '10']);
  });

  await step('Tra cứu container / Seal / tên hàng, không phân biệt hoa thường, dấu', async () => {
    await page.fill('#q', 'demu');
    const a = await rows(page);
    await page.fill('#q', 'DEMU');
    assert.equal(await rows(page), a);
    assert.ok(a > 0);
    await page.fill('#q', 'sl523757'); // Seal của bản ghi thứ 4
    assert.equal(await rows(page), 1);
    await page.fill('#q', 'giay dep');
    const g = await rows(page);
    assert.ok(g > 0);
    assert.ok((await page.locator('#tbody td[data-label="Tên hàng"]').allInnerTexts()).every((t) => t === 'Giày dép thành phẩm'));
    await page.fill('#q', 'khong-co');
    assert.equal(await page.locator('#tbody tr.empty').count(), 1);
    await page.fill('#q', '');
  });

  await step('Lọc ngày, địa điểm, trạng thái, trùng lặp và xóa bộ lọc', async () => {
    await page.fill('#fFrom', '2026-11-01');
    await page.fill('#fTo', '2026-11-30');
    assert.equal(await rows(page), 10);
    await page.click('#btnClearFilter');
    await page.selectOption('#fLocation', 'ĐKTT Giang Nam');
    assert.equal(await rows(page), 7);
    await page.selectOption('#fStatus', 'Đã soi');
    const n = await rows(page);
    const texts = await page.locator('#tbody td[data-label="Trạng thái"]').allInnerTexts();
    assert.ok(texts.every((t) => t === 'Đã soi') && n === texts.length);
    await page.click('#btnClearFilter');
    await page.selectOption('#fUnit', 'Đội Kiểm soát');
    assert.equal(await rows(page), 5);
    assert.ok((await page.locator('#tbody td[data-label="Đơn vị lựa chọn"]').allInnerTexts()).every((t) => t === 'Đội Kiểm soát'));
    await page.click('#btnClearFilter');
    assert.equal(await page.inputValue('#fUnit'), '');
    await page.check('#fDup');
    assert.equal(await rows(page), 2);
    await page.click('#btnClearFilter');
    assert.equal(await rows(page), 20);
  });

  await step('Thêm mới: báo lỗi dữ liệu không hợp lệ', async () => {
    await page.click('#btnAdd');
    await fillForm(page, { soContainer: 'abc', soSeal: 'x', tenHang: '' });
    await page.click('#formSave');
    assert.equal(await page.locator('#recordForm .invalid').count(), 3);
    assert.match(await page.locator('.err[data-for="soSeal"]').innerText(), /4–20/);
    assert.equal(await page.isVisible('#formModal'), true);
  });

  await step('Thêm mới hợp lệ → tăng thống kê', async () => {
    assert.deepEqual(await page.locator('#dlDonVi option').evaluateAll((o) => o.map((x) => x.value)),
      ['Bộ phận Giám sát', 'Đội Kiểm soát', 'Phòng Quản lý rủi ro']);
    await fillForm(page, { soContainer: 'newu7777777', soSeal: 'sl777', ngaySoi: '2026-11-20', donViLuaChon: 'Tổ Soi chiếu mới',
      diaDiem: 'Cảng SP-ITC', trangThai: 'Đang soi', tenHang: 'Máy in văn phòng' });
    await page.click('#formSave');
    await page.waitForSelector('#formModal', { state: 'hidden' });
    assert.equal(await stat(page, 'total'), 21);
    assert.equal(await stat(page, 'doing'), 8);
    await page.fill('#q', 'NEWU7777777');
    assert.equal(await rows(page), 1);
    assert.equal(await page.locator('#tbody td[data-label="Số Seal"]').innerText(), 'SL777');
    assert.equal(await page.locator('#tbody td[data-label="Ngày soi"]').innerText(), '20/11/2026');
    assert.equal(await page.locator('#tbody td[data-label="Đơn vị lựa chọn"]').innerText(), 'Tổ Soi chiếu mới');
    // Đơn vị mới tự xuất hiện trong bộ lọc và thống kê
    assert.ok((await page.locator('#fUnit option').allInnerTexts()).includes('Tổ Soi chiếu mới'));
    assert.ok((await page.locator('#statsUnit span').allTextContents()).includes('Tổ Soi chiếu mới'));
    await page.fill('#q', '');
  });

  await step('Trùng container + Seal bị chặn; trùng container hỏi xác nhận', async () => {
    await page.click('#btnAdd');
    await fillForm(page, { soContainer: 'NEWU7777777', soSeal: 'SL777', tenHang: 'Hàng khác' });
    await page.click('#formSave');
    assert.match(await page.locator('.err[data-for="soSeal"]').innerText(), /cùng số container và số Seal/);
    assert.equal(await page.isVisible('#confirmModal'), false);
    await fillForm(page, { soSeal: 'SL888' });
    await page.click('#formSave');
    await page.waitForSelector('#confirmModal', { state: 'visible' });
    assert.match(await page.locator('#confirmMsg').innerText(), /SL777/);
    await page.click('#confirmCancel');           // hủy → không lưu
    assert.equal(await stat(page, 'total'), 21);
    await page.click('#formSave');
    await page.click('#confirmOk');               // vẫn lưu
    await page.waitForSelector('#formModal', { state: 'hidden' });
    assert.equal(await stat(page, 'total'), 22);
    assert.equal(await stat(page, 'dup'), 4);
  });

  await step('Sửa bản ghi (và chống chèn mã HTML)', async () => {
    await page.fill('#q', 'SL888');
    await page.click('#tbody button[data-act="edit"]');
    assert.equal(await page.inputValue('[name="soContainer"]'), 'NEWU7777777');
    assert.equal(await page.inputValue('[name="tenHang"]'), 'Hàng khác');
    await fillForm(page, { soContainer: 'EDTU1111111', trangThai: 'Đã soi', ghiChu: '<b>không phải HTML</b>' });
    await page.click('#formSave');
    await page.waitForSelector('#formModal', { state: 'hidden' });
    await page.fill('#q', 'edtu1111111');
    assert.equal(await rows(page), 1);
    assert.equal(await page.locator('#tbody td[data-label="Ghi chú"]').innerText(), '<b>không phải HTML</b>');
    assert.equal(await stat(page, 'dup'), 2);
    assert.equal(await stat(page, 'done'), 7);
    await page.fill('#q', '');
  });

  await step('Xóa: hủy thì giữ, đồng ý thì xóa', async () => {
    await page.fill('#q', 'EDTU1111111');
    await page.click('#tbody button[data-act="del"]');
    assert.match(await page.locator('#confirmMsg').innerText(), /EDTU1111111.*SL888/);
    await page.click('#confirmCancel');
    assert.equal(await stat(page, 'total'), 22);
    await page.click('#tbody button[data-act="del"]');
    await page.click('#confirmOk');
    assert.equal(await stat(page, 'total'), 21);
    await page.fill('#q', '');
  });

  await step('Dữ liệu còn nguyên sau khi tải lại trang (localStorage)', async () => {
    await page.reload();
    await page.waitForSelector('#tbody tr');
    assert.equal(await stat(page, 'total'), 21);
    await page.fill('#q', 'newu7777777');
    assert.equal(await rows(page), 1);
    await page.fill('#q', '');
  });

  await step('Nhập TSV: hỏi xác nhận; 1 dòng hợp lệ, 1 dòng lỗi, 1 dòng trùng', async () => {
    await page.click('#btnImport');
    await page.click('#btnTemplate');
    const lines = (await page.inputValue('#importText')).split('\n');
    await page.fill('#importText', [lines[0], lines[1], 'SAI\tX\t\t\t\t\t', lines[1]].join('\n'));
    await page.click('#importRun');
    await page.waitForSelector('#confirmModal', { state: 'visible' });
    assert.match(await page.locator('#confirmMsg').innerText(), /Thêm 1 bản ghi/);
    await page.click('#confirmCancel');           // hủy → chưa nhập gì
    assert.equal(await stat(page, 'total'), 21);
    await page.click('#importRun');
    await page.click('#confirmOk');
    await page.waitForFunction(() => /Đã nhập/.test(document.querySelector('#importResult').textContent));
    const txt = await page.locator('#importResult').innerText();
    assert.match(txt, /Đã nhập: 1/);
    assert.match(txt, /trùng hoàn toàn: 1/);
    assert.match(txt, /Dòng lỗi: 1/);
    assert.match(txt, /Dòng 3/);
    await page.click('#importCancel');
    assert.equal(await stat(page, 'total'), 22);
  });

  await step('Nhập tệp CSV qua nút chọn tệp', async () => {
    const csv = 'Số container,Số Seal,Ngày lựa chọn soi chiếu,Địa điểm soi chiếu,Trạng thái soi chiếu,Tên hàng,Ghi chú\r\n' +
      'FILU2222222,SL2222,21/11/2026,ĐKTT Giang Nam,Đã soi,"Vải, sợi các loại",từ tệp\r\n';
    await page.click('#btnImport');
    await page.setInputFiles('#importFile', { name: 'thu.csv', mimeType: 'text/csv', buffer: Buffer.from('\ufeff' + csv) });
    await page.waitForFunction(() => document.querySelector('#importText').value.includes('FILU'));
    await page.click('#importRun');
    await page.click('#confirmOk');
    await page.waitForFunction(() => /Đã nhập: 1/.test(document.querySelector('#importResult').textContent));
    await page.click('#importCancel');
    await page.fill('#q', 'filu2222222');
    assert.equal(await page.locator('#tbody td[data-label="Tên hàng"]').innerText(), 'Vải, sợi các loại');
    await page.fill('#q', '');
  });

  await step('Xuất CSV theo bộ lọc, mở lại được', async () => {
    await page.selectOption('#fStatus', 'Đã soi');
    const n = await rows(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btnExport')]);
    assert.match(dl.suggestedFilename(), /^container-soi-chieu-\d{4}-\d{2}-\d{2}\.csv$/);
    const buf = fs.readFileSync(await dl.path());
    assert.deepEqual([...buf.slice(0, 3)], [0xef, 0xbb, 0xbf], 'UTF-8 BOM');
    const text = buf.toString('utf8');
    assert.equal(text.trim().split('\r\n').length, n + 1);
    assert.ok(text.startsWith('\ufeffSTT,Số container,Số Seal,Ngày lựa chọn soi chiếu,Đơn vị lựa chọn,Địa điểm soi chiếu,Trạng thái soi chiếu,Tên hàng,Ghi chú'));
    // Nhập lại chính tệp vừa xuất → toàn bộ bị bỏ qua vì trùng
    await page.click('#btnClearFilter');
    await page.click('#btnImport');
    await page.fill('#importText', text);
    await page.click('#importRun');
    const txt = await page.locator('#importResult').innerText();
    assert.match(txt, new RegExp('Đã nhập: 0.*trùng hoàn toàn: ' + n + '.*Dòng lỗi: 0', 's'));
    await page.click('#importCancel');
  });

  await step('Khôi phục dữ liệu mẫu (có xác nhận)', async () => {
    await page.click('#btnReset');
    await page.click('#confirmOk');
    await page.waitForFunction(() => document.querySelector('[data-stat="total"] .stat-val').textContent === '20');
    await page.reload();
    assert.equal(await stat(page, 'total'), 20);
  });

  await step('Tự chuyển dữ liệu V1.0 cũ sang V2.0', async () => {
    await page.evaluate(() => {
      localStorage.removeItem('qlcs_v2_records');
      localStorage.setItem('qlcs_v1_records', JSON.stringify([{ id: 'x1', soContainer: 'OLDU1234567', soVanDon: 'DEMO1',
        soToKhai: '100000000001', tenDoanhNghiep: 'Cty A', ngaySoi: '2026-11-02', diaDiem: 'Điểm soi chiếu số 1',
        trangThai: 'Chờ soi', ketQua: 'Chưa có kết quả', ghiChu: '' }]));
    });
    await page.reload();
    await page.waitForSelector('#tbody tr');
    assert.equal(await stat(page, 'total'), 1);
    assert.equal(await stat(page, 'incomplete'), 1);
    assert.match(await page.locator('#tbody td[data-label="Số Seal"]').innerText(), /cần bổ sung/);
    assert.match(await page.locator('#tbody td[data-label="Ghi chú"]').innerText(), /TK 100000000001/);
    // Bổ sung thông tin → hết cảnh báo
    await page.click('#tbody button[data-act="edit"]');
    await fillForm(page, { soSeal: 'SL0001', diaDiem: 'Cảng Cát Lái', tenHang: 'Hàng cũ' });
    await page.click('#formSave');
    await page.waitForSelector('#formModal', { state: 'hidden' });
    assert.equal(await page.locator('[data-stat="incomplete"]').count(), 0);
  });

  await step('localStorage hỏng → tự nạp lại dữ liệu mẫu, không lỗi', async () => {
    await page.evaluate(() => { localStorage.removeItem('qlcs_v1_records'); localStorage.setItem('qlcs_v2_records', '{hỏng'); });
    await page.reload();
    await page.waitForSelector('#tbody tr');
    assert.equal(await stat(page, 'total'), 20);
  });

  await step('Không có lỗi JavaScript trên trang', async () => { assert.deepEqual(errors, []); });
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'desktop.png'), fullPage: false });
  await ctx.close();
}

async function iphoneSuite(browser) {
  console.log('iPhone 13 (390x844, WebKit UA, cảm ứng):');
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await page.waitForSelector('#tbody tr');

  await step('Không bị cuộn ngang trang', async () => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.ok(w[0] <= 390 && w[1] === 390, 'scrollWidth/innerWidth = ' + JSON.stringify(w));
  });
  await step('Bảng hiển thị dạng thẻ, ẩn tiêu đề bảng', async () => {
    assert.equal(await page.locator('table.data thead').isVisible(), false);
    const disp = await page.locator('#tbody tr').first().evaluate((n) => getComputedStyle(n).display);
    assert.equal(disp, 'block');
  });
  await step('Ô nhập cỡ chữ ≥16px (iPhone không tự phóng to) và nút ≥ 40px', async () => {
    const fs = await page.locator('#q').evaluate((n) => parseFloat(getComputedStyle(n).fontSize));
    assert.ok(fs >= 16);
    const h = await page.locator('#btnAdd').evaluate((n) => n.getBoundingClientRect().height);
    assert.ok(h >= 40);
  });
  await step('Thêm bản ghi bằng chạm trên iPhone (form vừa màn hình)', async () => {
    await page.tap('#btnAdd');
    const box = await page.locator('#recordForm').boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 390, JSON.stringify(box));
    await fillForm(page, { soContainer: 'IPHU3333333', soSeal: 'SL3333', tenHang: 'Hàng từ iPhone' });
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'iphone-form.png') });
    await page.tap('#formSave');
    await page.waitForSelector('#formModal', { state: 'hidden' });
    assert.equal(await stat(page, 'total'), 21);
    assert.equal(await stat(page, 'today'), 1); // ngày mặc định là hôm nay
  });
  await step('Xóa bằng chạm có xác nhận', async () => {
    await page.fill('#q', 'iphu');
    await page.tap('#tbody button[data-act="del"]');
    await page.tap('#confirmOk');
    assert.equal(await stat(page, 'total'), 20);
    await page.fill('#q', '');
  });
  await step('Không có lỗi JavaScript trên iPhone', async () => { assert.deepEqual(errors, []); });
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'iphone.png'), fullPage: true });
  await ctx.close();
}

(async () => {
  const server = serve();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    await desktopSuite(browser);
    await iphoneSuite(browser);
  } finally {
    await browser.close();
    server.close();
  }
  console.log('\nĐạt: ' + passed + (process.exitCode ? ' — CÓ BƯỚC LỖI' : ' — tất cả thành công'));
})();
