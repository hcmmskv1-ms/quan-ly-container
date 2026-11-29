# QUẢN LÝ CONTAINER SOI CHIẾU – V1.0

Ứng dụng web nhỏ để học **Vibe Coding**: quản lý danh sách container được lựa chọn soi chiếu.
Viết bằng **HTML + CSS + JavaScript thuần**, không cần máy chủ cơ sở dữ liệu, chạy được trên **iPhone** và **máy tính**.

> ⚠️ Toàn bộ dữ liệu trong ứng dụng là **dữ liệu giả lập**. Không nhập dữ liệu nghiệp vụ thực tế hay thông tin cá nhân.

## Chức năng

| Chức năng | Mô tả |
|---|---|
| Dữ liệu mẫu | 20 bản ghi giả lập (`data.json`), có sẵn 1 cặp trùng số container để thử chức năng phát hiện trùng |
| Tra cứu | Tìm theo số container, số vận đơn, số tờ khai – không phân biệt chữ hoa/thường |
| Lọc | Theo khoảng ngày, địa điểm, trạng thái; chỉ hiện bản ghi trùng |
| Thêm / Sửa / Xóa | Form có kiểm tra dữ liệu; xóa luôn hỏi xác nhận |
| Phát hiện trùng lặp | Trùng số container → tô đỏ + hỏi xác nhận khi lưu; trùng cả container **và** tờ khai → chặn không cho lưu |
| Thống kê tự động | Tổng số, theo trạng thái, theo kết quả, theo địa điểm, số bản ghi trùng |
| Nhập CSV / TSV | Chọn tệp hoặc dán trực tiếp nội dung copy từ Excel; tự nhận dấu phân cách (Tab, `,`, `;`); báo lỗi từng dòng |
| Xuất CSV | UTF-8 có BOM để Excel hiển thị đúng tiếng Việt; số tờ khai giữ nguyên 12 chữ số; xuất theo bộ lọc đang chọn |
| Lưu trữ | `localStorage` của trình duyệt – dữ liệu còn nguyên sau khi tải lại trang |

### Quy tắc kiểm tra dữ liệu
- **Số container**: 4 chữ cái + 7 chữ số (vd `ABCU1234567`), tự viết hoa, bỏ khoảng trắng.
- **Số vận đơn**: 4–30 ký tự gồm chữ, số, `-`, `/`.
- **Số tờ khai**: đúng 12 chữ số.
- **Tên doanh nghiệp**: 2–200 ký tự.
- **Ngày**: `DD/MM/YYYY` hoặc `YYYY-MM-DD`, phải là ngày có thật.
- **Địa điểm / Trạng thái / Kết quả**: phải thuộc danh sách cho phép.
- Chỉ ghi **kết quả** khi trạng thái là **"Đã soi"**; "Đã soi" thì bắt buộc có kết quả.
- **Ghi chú**: tối đa 500 ký tự.

## Cách chạy

**Cách 1 – Mở trực tiếp:** mở tệp `index.html` bằng trình duyệt. (Một số trình duyệt chặn đọc `data.json` khi mở trực tiếp; khi đó ứng dụng tự tạo 20 bản ghi mẫu giống hệt.)

**Cách 2 – Máy chủ tĩnh (khuyên dùng):**
```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

**Cách 3 – GitHub Pages (dùng trên iPhone):** Settings → Pages → chọn nhánh → mở đường link được cấp bằng Safari. Có thể "Thêm vào Màn hình chính".

## Định dạng tệp nhập

Dòng đầu là tiêu đề cột (có dấu hoặc không dấu đều được):

```
Số container	Số vận đơn	Số tờ khai	Tên doanh nghiệp	Ngày lựa chọn soi chiếu	Địa điểm soi chiếu	Trạng thái soi chiếu	Kết quả soi chiếu	Ghi chú
TSTU7654321	DEMO999001	109876543210	Công ty TNHH Mẫu Nhập	15/11/2026	Điểm soi chiếu số 1	Chờ soi	Chưa có kết quả	Dòng mẫu
```

Cột "Kết quả soi chiếu" và "Ghi chú" có thể bỏ trống. Tệp do chính ứng dụng xuất ra có thể nhập lại.

## Cấu trúc thư mục

```
index.html        Giao diện
style.css         Màu xanh đậm/trắng, responsive (iPhone: bảng chuyển thành thẻ)
app.js            Phần CORE (xử lý dữ liệu thuần) + phần UI
data.json         20 bản ghi giả lập
tests/            Kiểm thử tự động
CLAUDE.md         Hướng dẫn cho trợ lý AI khi làm việc với dự án
```

## Kiểm thử

```bash
# Kiểm thử đơn vị (chỉ cần Node.js ≥ 18)
node --test tests/unit.test.js

# Kiểm thử giao diện trên Chromium – máy tính và iPhone 13 giả lập (cần Playwright)
npm install --no-save playwright && npx playwright install chromium
node tests/e2e.test.js
```

## Hạn chế của V1.0
- Dữ liệu chỉ lưu trong trình duyệt đang dùng: không đồng bộ giữa iPhone và máy tính, mất khi xóa dữ liệu duyệt web. Hãy **Xuất CSV** để sao lưu.
- Chưa có đăng nhập, phân quyền, lịch sử chỉnh sửa.
- Chưa đọc trực tiếp tệp `.xlsx` (hãy lưu thành CSV hoặc copy-dán từ Excel).
- Excel bản tiếng Việt dùng dấu `;` có thể cần dùng *Data → From Text/CSV* để tách cột đúng.
- Kiểm thử giao diện chạy trên Chromium giả lập iPhone, chưa phải Safari trên iPhone thật.
