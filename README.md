# PACTVAULT — NỀN TẢNG PHÒNG GIAO DỊCH ĐÔI BẢO VỆ HAI CHIỀU, TRỢ LÝ `@BOT` TIẾNG VIỆT & KÉT BÀN GIAO HYBRID VIETQR (v5.0)

> **Định vị sản phẩm:** Không gian giao dịch số bảo vệ công bằng hai chiều cho Freelancer, Designer, Video Editor, Developer, Photographer, Copywriter và Khách hàng tại Việt Nam — **0% phí hoa hồng, không giữ tiền trung gian**.

---

## 1. Điểm Khác Biệt Cốt Lõi ("Điểm Ăn Tiền" Thực Tế)

1. **Chốt Thỏa Thuận 30 Giây — Hiểu Tiếng Việt Không Dấu, Viết Tắt & Từ Lóng Zalo:**
   - Dán trực tiếp tin nhắn chat nhanh của khách (*"c Thao dat tk 5 banner shopee sz 1:1 gia 1tr2 dl 3 ngay free fix 2 lan"* hoặc *"2 củ rưỡi cọc 30%"*) -> `Vercel AI SDK (ai@7.x)` tự động bóc tách thành Phòng Thỏa Thuận chuẩn có Mã Phòng 6 số + Mã PIN bảo mật.
2. **Trợ Lý `@bot` Tự Động & Hợp Đồng Đa Phiên Bản (`v1.0` → `v2.0` → `v3.0`):**
   - Chat thường không có `@bot`: Bot giữ im lặng tuyệt đối (`0` tốn quota AI, `0` task rác).
   - Hỏi thông tin / tiến độ (`"@bot tien do sao r, con bn luot fix free?"`): `@bot` đọc dữ liệu cô lập của đúng `dealId` báo cáo ngay trong chat.
   - Yêu cầu việc mới (`"@bot lam them giup c 2 banner doc tiktok sz 9:16 nha"`): `@bot` chuẩn hóa thành tên Task tiếng Việt rõ ràng đưa vào **Danh sách Task chờ** cho Freelancer báo giá -> Khách bấm **Đồng ý 1 chạm** tự nâng lên **Hợp đồng v2.0+** và tái niêm phong chuỗi `SHA-256`.
3. **Bot Chào Đón Thông Minh & Báo Cáo Tiến Độ Ngắn Gọn Mỗi Khi Khách Quay Lại Link:**
   - Mỗi lần khách mở lại đường dẫn dự án (`/room/[code]`), thẻ **PactVault Bot Concierge** chào mừng quay lại, hiển thị thanh tiến trình 4 chặng (`20%` → `50%` → `78%` → `90%` → `100%`) và cho phép ký hợp đồng / duyệt báo giá mới / nghiệm thu chỉ bằng **1 chạm** ngay đầu trang.
4. **4 Lớp Bảo Vệ Khách Hàng & Két Tệp Hybrid VietQR Mở Khóa 3 Giây:**
   - Tự cắt mẫu **Soi nét gốc 1:1** bên cạnh bản xem trước đóng dấu `Sharp Burn-in Watermark`, kiểm định ruột `.ZIP` chống file `0 KB`, cổng nghiệm thu bắt buộc trước khi mở QR (báo giao sai không trừ lượt sửa), hồ sơ bằng chứng pháp lý `SHA-256` và mở khóa tệp gốc tức thì qua SePay VietQR Webhook.

---

## 2. Cấu Trúc Dự Án & Quy Chuẩn Kỹ Thuật

- **`backend/` (`NestJS 10 + TypeScript + TypeORM + MySQL 8.0 + Sharp + Socket.io + Vercel AI SDK ai@7.x`):** REST API, WebSocket Real-time, 5 lớp cô lập dữ liệu AI theo `dealId`, xử lý ảnh C++ `Sharp` xóa `EXIF/GPS` & đóng dấu Watermark.
- **`frontend/` (`Next.js 14 App Router + React 18 + TypeScript + Tailwind CSS`):** Không gian quản trị tối giản cho Freelancer (`/dashboard`) và cổng phòng giao dịch thân thiện trên di động/máy tính cho Khách hàng (`/room/[code]`).
- **`tests/` & `.github/workflows/`:** Bộ kiểm định chất lượng mã nguồn (`100%` tệp `< 500` dòng, `0` rò rỉ khóa bí mật), Unit tests và **317 assertions E2E thực tế** (gồm ma trận **22 Jobs đa ngành nghề Việt Nam**) tích hợp sẵn trên GitHub Actions CI/CD với MySQL 8.0.

---

## 3. Khởi Chạy Nhanh & Các Lệnh Kiểm Tra Hệ Thống

```bash
# 1. Cấu hình biến môi trường từ tệp mẫu
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

# 2. Cài đặt thư viện
npm --prefix backend ci
npm --prefix frontend ci

# 3. Kiểm tra chuẩn Code Senior (<500 dòng/file), Typecheck, Build & Unit Tests
npm run ci:verify

# 4. Khởi chạy Backend (http://localhost:4000) & Frontend (http://localhost:3000)
npm --prefix backend run start
npm --prefix frontend run start

# 5. Chạy trọn bộ Kiểm thử E2E Thực tế trên MySQL (v3 + v4 + 22 Jobs v5)
npm run test:e2e
```

## 4. Hệ Thống Tài Liệu Chi Tiết

- [PACTVAULT-DOCUMENTATION.md](./PACTVAULT-DOCUMENTATION.md) — Kiến trúc kỹ thuật v5.0, luồng `@bot` tiếng Việt, Bot chào đón tiến độ & 4 lớp bảo vệ hai chiều.
- [CHANGELOG.md](./CHANGELOG.md) — Lịch sử các phiên bản phát hành `v1.0.0` → `v5.0.0`.
- [docs/04-BAO-CAO-KIEM-THU-THUC-TE-USECASES.md](./docs/04-BAO-CAO-KIEM-THU-THUC-TE-USECASES.md) — Báo cáo kết quả kiểm thử **323/323 checks (22 Jobs thực tế + E2E + Unit + UI Browser)**.
- [docs/01-KE-HOACH-KHOI-NGHIEP-DI-THI.md](./docs/01-KE-HOACH-KHOI-NGHIEP-DI-THI.md) — Kế hoạch khởi nghiệp, pháp lý & mô hình thương mại hóa.
- [docs/02-KIEN-TRUC-MVP-NEXTJS-NESTJS-MYSQL.md](./docs/02-KIEN-TRUC-MVP-NEXTJS-NESTJS-MYSQL.md) — Đặc tả cơ sở dữ liệu MySQL & luồng bảo mật chống F12.
