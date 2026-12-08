# TRA CỨU CONTAINER SOI CHIẾU – V2.0

Ứng dụng web nhỏ để học **Vibe Coding**: tra cứu và quản lý danh sách container được lựa chọn soi chiếu.
Viết bằng **HTML + CSS + JavaScript thuần**, không cần máy chủ cơ sở dữ liệu, chạy được trên **iPhone** và **máy tính**.

> ⚠️ Toàn bộ dữ liệu mẫu là **dữ liệu giả lập**. Không đưa dữ liệu nghiệp vụ thực tế lên GitHub.

## Cấu trúc dữ liệu

| # | Cột | Bắt buộc | Quy tắc |
|---|---|---|---|
| 1 | STT | – | Tự đánh số |
| 2 | Số container | ✅ | 4 chữ cái + 7 chữ số (vd `ABCU1234567`), tự viết hoa, bỏ khoảng trắng |
| 3 | Số Seal | ✅ | 4–20 ký tự gồm chữ, số, `-`, `/`; tự viết hoa |
| 4 | Ngày lựa chọn soi chiếu | ✅ | `DD/MM/YYYY` hoặc `YYYY-MM-DD`, phải là ngày có thật |
| 5 | Đơn vị lựa chọn | – | Gõ tự do, tối đa 100 ký tự; tự gợi ý các đơn vị đã nhập |
| 6 | Địa điểm soi chiếu | ✅ | Cảng Cát Lái · ĐKTT Giang Nam · Cảng SP-ITC (gõ không dấu cũng nhận) |
| 7 | Trạng thái soi chiếu | ✅ | Chờ soi · Đang soi · Đã soi |
| 8 | Tên hàng | ✅ | 2–300 ký tự |
| 9 | Ghi chú | – | Tối đa 500 ký tự |

## Chức năng

| Chức năng | Mô tả |
|---|---|
| Tra cứu | Tìm theo số container, số Seal, tên hàng – không phân biệt chữ hoa/thường, có dấu/không dấu |
| Lọc | Theo khoảng ngày, đơn vị lựa chọn, địa điểm, trạng thái; chỉ hiện bản ghi trùng |
| Thêm / Sửa / Xóa | Form có kiểm tra dữ liệu, báo lỗi từng ô |
| Phát hiện trùng lặp | Trùng số container → tô đỏ, nhãn "Trùng", hỏi xác nhận khi lưu. Trùng cả container **và** Seal → chặn không cho lưu |
| Thống kê tự động | Tổng số, chọn soi hôm nay, theo trạng thái, theo địa điểm, theo đơn vị lựa chọn, số bản ghi trùng, số bản ghi cần bổ sung |
| Nhập CSV / TSV | Chọn tệp hoặc dán nội dung copy từ Excel; tự nhận dấu phân cách (Tab, `,`, `;`); cột có thể đảo thứ tự; báo lỗi từng dòng; bỏ qua dòng trùng |
| Xuất CSV | UTF-8 có BOM để Excel hiển thị đúng tiếng Việt; Seal toàn số giữ số 0 đầu; xuất theo bộ lọc đang chọn |
| Xác nhận | Hỏi lại trước khi: xóa, lưu container trùng, nhập dữ liệu, khôi phục dữ liệu mẫu |
| Lưu trữ | `localStorage` của trình duyệt (khóa `qlcs_v2_records`) – còn nguyên sau khi tải lại trang |
| Dữ liệu mẫu | 20 bản ghi giả lập (`data.json`), có sẵn 1 cặp trùng số container |

### Nâng cấp từ V1.0
Lần đầu mở V2.0, nếu trình duyệt còn dữ liệu V1.0, ứng dụng tự chuyển sang:
- Giữ số container, ngày, trạng thái, ghi chú.
- Số vận đơn, tờ khai, doanh nghiệp, kết quả cũ được ghi vào cuối **Ghi chú** dạng `[V1: VĐ …; TK …; DN …; KQ …]`.
- Số Seal, Tên hàng, Địa điểm để trống → hiện "— cần bổ sung" và thẻ thống kê **Cần bổ sung thông tin**. Bấm **Sửa** để điền.

## Cách chạy

**Cách 1 – Mở trực tiếp:** mở tệp `index.html` bằng trình duyệt. (Một số trình duyệt chặn đọc `data.json` khi mở trực tiếp; khi đó ứng dụng tự tạo 20 bản ghi mẫu giống hệt.)

**Cách 2 – Máy chủ tĩnh (khuyên dùng):**
```bash
python3 -m http.server 8000
# mở http://localhost:8000
```

**Cách 3 – GitHub Pages (dùng trên iPhone):** Settings → Pages → chọn nhánh → mở đường link được cấp bằng Safari. Có thể "Thêm vào Màn hình chính".

## Định dạng tệp nhập

Dòng đầu là tiêu đề cột (có dấu hoặc không dấu, thứ tự tùy ý):

```
Số container	Số Seal	Ngày lựa chọn soi chiếu	Đơn vị lựa chọn	Địa điểm soi chiếu	Trạng thái soi chiếu	Tên hàng	Ghi chú
TSTU7654321	SL999001	15/11/2026	Phòng Quản lý rủi ro	Cảng Cát Lái	Chờ soi	Hàng mẫu nhập thử	Dòng mẫu
```

Cột "Đơn vị lựa chọn" và "Ghi chú" có thể bỏ trống (tệp cũ không có cột đơn vị vẫn nhập được). Tệp do chính ứng dụng xuất ra có thể nhập lại.

## Cấu trúc thư mục

```
index.html        Giao diện
style.css         Màu xanh đậm/trắng, responsive (iPhone: bảng chuyển thành thẻ)
app.js            Phần CORE (xử lý dữ liệu thuần) + phần UI
data.json         20 bản ghi giả lập (khớp Core.generateSampleData(20))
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
# Nếu đã có sẵn Chromium ở chỗ khác: CHROMIUM_PATH=/duong/dan/chrome node tests/e2e.test.js
```

## Hạn chế của V2.0
- Dữ liệu chỉ lưu trong trình duyệt đang dùng: không đồng bộ giữa iPhone và máy tính, mất khi xóa dữ liệu duyệt web. Hãy **Xuất CSV** để sao lưu.
- Chưa có đăng nhập, phân quyền, lịch sử chỉnh sửa.
- Chưa đọc trực tiếp tệp `.xlsx` (hãy lưu thành CSV hoặc copy-dán từ Excel).
- Excel bản tiếng Việt dùng dấu `;` có thể cần dùng *Data → From Text/CSV* để tách cột đúng.
- Kiểm thử giao diện chạy trên Chromium giả lập iPhone, chưa phải Safari trên iPhone thật.
