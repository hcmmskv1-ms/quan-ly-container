# CLAUDE.md – Hướng dẫn cho trợ lý AI

## Dự án
Ứng dụng web "Quản lý Container Soi chiếu" V1.0 – dự án học Vibe Coding. Người dùng là người mới học, làm việc chủ yếu trên iPhone.
**Luôn giải thích bằng tiếng Việt, dễ hiểu.**

## Công nghệ – bắt buộc
- HTML, CSS, JavaScript thuần. Không framework, không thư viện CDN, không bước build.
- Lưu trữ: `localStorage` (khóa `qlcs_v1_records`). Chưa dùng cơ sở dữ liệu trực tuyến, không dùng API trả phí.

## Cấu trúc mã
- `app.js` gồm 2 phần:
  - **Core** (IIFE, xuất qua `module.exports`): hàm thuần – kiểm tra hợp lệ, lọc, thống kê, CSV. Không đụng DOM. Mọi logic mới đặt ở đây để kiểm thử được bằng Node.
  - **UI**: chỉ chạy khi có `document`.
- `data.json` phải khớp `Core.generateSampleData(20)` (có kiểm thử). Nếu đổi bộ sinh dữ liệu, tạo lại:
  `node -e 'require("fs").writeFileSync("data.json", JSON.stringify(require("./app.js").generateSampleData(20),null,2)+"\n")'`
- Giao diện: màu xanh đậm `#0b2e59` và trắng; ô nhập cỡ chữ ≥ 16px; nút cao ≥ 44px; dưới 700px bảng hiển thị dạng thẻ.
- Luôn escape HTML khi chèn dữ liệu người dùng (`esc()`), không dùng `innerHTML` với dữ liệu thô.

## Kiểm thử – chạy trước khi commit
```bash
node --test tests/unit.test.js
node tests/e2e.test.js        # cần Playwright + Chromium
```
Chỉ báo cáo chức năng đã kiểm thử đạt.

## Quy tắc Git
- Không commit trực tiếp / ghi đè nhánh `main`. Làm việc trên nhánh `feature/...`.
- Không tự động merge Pull Request – chờ chủ dự án kiểm tra.
- Không đưa mật khẩu, API key, tệp `.env` hay dữ liệu nghiệp vụ thực tế lên GitHub.
