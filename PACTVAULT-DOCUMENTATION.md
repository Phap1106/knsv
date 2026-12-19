# PACTVAULT — TÀI LIỆU KIẾN TRÚC, @BOT THÔNG MINH GEMINI, W3C FACE ID & KÉT BÀN GIAO BẢO VỆ HAI CHIỀU (v6.0)

> **Tên thương hiệu:** **PactVault** (`Pact` — Hợp đồng điện tử đa phiên bản niêm phong hai chiều + `Vault` — Két bàn giao khóa tệp gốc tự động mở qua Hybrid QR)  
> **Định vị sản phẩm:** Không gian giao dịch số bảo vệ công bằng hai chiều cho Freelancer, Designer, Video Editor, Developer, Photographer và Khách hàng tại Việt Nam.

---

## 1. Luồng Trợ Lý Tự Động `@bot`, Danh Sách Task Chờ & Hợp Đồng Phiên Bản v2.0+

Khác với các công cụ yêu cầu người dùng sao chép thủ công tin nhắn sang cửa sổ AI, **PactVault Bot (`@bot`)** hoạt động trực tiếp như một thành viên tự động ngay trong khung chat của từng phòng giao dịch:

### 1.1. Phân biệt hội thoại thường và thẻ gọi `@bot`
1. **Trò chuyện bình thường (Không có `@bot`):** Khi Khách hàng và Freelancer nhắn tin trao đổi thông thường, `@bot` giữ im lặng tuyệt đối — không làm phiền mạch hội thoại và tốn `0` lượt AI.
2. **Tra cứu hợp đồng (`@bot` + câu hỏi thông tin -> `CONTRACT_QA`):** Khi người dùng hỏi thông tin (ví dụ: *"@bot hợp đồng này còn mấy lượt sửa miễn phí?"*), `@bot` chỉ đọc đúng hồ sơ `<VERIFIED_DEAL_RECORD>` của `deal_id` hiện tại để trả lời chính xác, **không tạo Task rác** vào danh sách chờ.
3. **Yêu cầu thêm công việc mới (`@bot nội dung task` -> `TASK_REQUEST`):**
   - Khi Khách hàng nhắn `@bot thiết kế thêm 02 banner dọc TikTok 9:16`, `BotTaskTriageService` (`backend/src/deals/bot-task-triage.service.ts`) tự động bóc tách tiêu đề công việc, đánh giá phạm vi và ghi thẳng vào **Danh sách Task chờ (`WAITING_FREELANCER`)** của Freelancer.
   - Kể cả khi tài khoản miễn phí của Freelancer vừa hết lượt AI, cơ chế Fallback an toàn vẫn bảo toàn 100% yêu cầu `@bot` của khách vào Danh sách Task chờ để không bao giờ thất lạc yêu cầu của khách hàng.

### 1.2. Vòng đời Quản lý Task chờ & Nâng cấp Hợp đồng v2.0, v3.0...
Trên giao diện quản lý của Freelancer (`/dashboard/messages` và tab **Danh sách Task chờ** tại `/dashboard/deals/[id]`):
1. **`WAITING_FREELANCER` (Đang chờ xử lý):** Task mới do `@bot` tiếp nhận từ khách hàng.
2. **`NEGOTIATING` (Đang trao đổi):** Freelancer bấm chuyển sang **"Đang trao đổi"** để thảo luận rõ yêu cầu với khách trước khi chốt giá (hoặc khi khách bấm **"Trao đổi lại giá"** trên báo giá đã gửi).
3. **`PENDING` (Đã báo giá • Chờ khách đồng ý):** Freelancer nhập **Số tiền của Task yêu cầu thêm (VNĐ)**, số ngày cộng thêm và số lượt sửa miễn phí cộng thêm -> hệ thống đẩy Thẻ Báo Giá trực tiếp vào khung chat.
4. **`APPROVED` (Đã duyệt • Phát hành Hợp đồng v2.0+):** Ngay khi Khách hàng bấm **Đồng ý**:
   - Trạng thái Task chuyển sang **`APPROVED`** kèm dấu phiên bản `approvedContractVersion = 2` (`v3`, `v4`...).
   - Hạng mục **`[Hợp đồng v2] <Tên Task>`** được bổ sung tự động vào danh sách cam kết (`deal.deliverables`).
   - Cộng tự động chi phí phát sinh vào `extraAmount`, cập nhật số tiền cần thanh toán trên mã QR, cộng ngày bàn giao & lượt sửa miễn phí.
   - Nâng cấp phiên bản hợp đồng lên **`Hợp đồng v2.0`** và tái niêm phong chuỗi chữ ký số **`SHA-256` Hash Chain** (`prevHash + newVersion + canonicalPayload`).
5. **Chế độ Thủ công 100% (`0` lượt AI):** Freelancer vẫn có nút **`+ Thêm Task thủ công`** khi hai bên đã thỏa thuận miệng hoặc qua điện thoại.

---

## 2. Bảo Vệ Dữ Liệu Cá Nhân & Cơ Chế Thanh Toán Hybrid QR

Tuân thủ **Luật Bảo vệ dữ liệu cá nhân** và **Nghị định 52/2024/NĐ-CP** (tiền thanh toán chảy trực tiếp 100% về tài khoản của Freelancer, nền tảng không giữ tiền trung gian trái phép):

1. **Upload Ảnh QR Cá Nhân Xóa Sạch EXIF/GPS (`POST /api/users/me/qr-image`):**
   - Freelancer có thể tải ảnh mã QR cá nhân (Ngân hàng, MoMo, ZaloPay, Viettel Money) tại `/dashboard/bank`.
   - `UserQrService` xử lý qua thư viện C++ `Sharp`: xoay chuẩn hướng, loại bỏ **100% siêu dữ liệu nhạy cảm (`EXIF`, tọa độ `GPS` nhà riêng, serial thiết bị)** và nén sang `WebP` sắc nét.
2. **Hai chế độ hiển thị thông minh (`Hybrid QR`):**
   - `UPLOADED_QR`: Ưu tiên hiển thị chính xác ảnh QR cá nhân do User tải lên kèm nút sao chép 1 chạm Số tiền và Mã định danh phòng (`PVxxxxxx`).
   - `DYNAMIC_VIETQR`: Tự sinh mã NAPAS VietQR điền sẵn số tiền + mã `PVxxxxxx`, tự động dự phòng (`onError fallback`) sang ảnh QR cá nhân nếu dịch vụ VietQR bên ngoài gián đoạn.

---

## 3. Hệ Thống 4 Lớp Bảo Vệ Khách Hàng & Xác Thực Chất Lượng Bàn Giao

1. **Lớp 1 — Kiểm định tệp thật trước thanh toán (`Zero-Fake File Proof`):**
   - **Với tệp Ảnh:** Tự động công khai độ phân giải gốc thật (`width × height px`) và cắt 1 mẫu **`Soi nét gốc 1:1` (`240×240px` không làm mờ)** bên cạnh bản xem trước đóng dấu `Burn-in Watermark` để khách kiểm chứng chất lượng nét thật.
   - **Với tệp Nén (`.ZIP`):** `inspectZipArchiveBuffer` đọc trực tiếp bảng `Central Directory` trên RAM để liệt kê danh sách tệp bên trong và cảnh báo ngay nếu phát hiện tệp `.zip` rỗng hoặc chứa tệp `0 KB` không hợp lệ.
   - **Đối chiếu số lượng cam kết:** Tự động nhắc khách kiểm tra nếu số tệp tải lên ít hơn số dòng hạng mục trong Hợp đồng hiện hành.
2. **Lớp 2 — Cổng Nghiệm Thu Bắt Buộc & Báo Lỗi Sai Không Trừ Lượt Sửa:**
   - Khi có tệp bàn giao mới, mã QR thanh toán tất toán được giữ sau **Cổng Nghiệm Thu**:
     - Khách bấm **`Sản phẩm đạt yêu cầu • Mở mã QR thanh toán`** (`POST /api/public/rooms/:code/accept-preview`) mới mở mã QR chuyển khoản.
     - Nếu sản phẩm giao sai cam kết hoặc lỗi kỹ thuật (`WRONG_DELIVERABLE`), khách bấm **`Báo chưa đạt / Yêu cầu sửa`**: hệ thống tạm khóa mã QR thanh toán (`REVISION_REQUESTED`) và **KHÔNG trừ lượt sửa miễn phí của khách (`usedRevisions` giữ nguyên)**.
3. **Lớp 3 — Khiếu Nại Đóng Băng & Hồ Sơ Bằng Chứng Pháp Lý `SHA-256`:**
   - Khách có thể mở khiếu nại chính thức (`POST /api/public/rooms/:code/disputes`) để đóng băng phòng (`DISPUTED`) và tải ngay tệp **Hồ sơ Bằng chứng Giao dịch Điện tử (`.JSON`)** được ký chữ ký số `SHA-256` gồm toàn bộ các phiên bản hợp đồng, mã băm tệp đã giao, biên lai thanh toán và định danh tài khoản nhận tiền.
4. **Lớp 4 — Điểm Uy Tín Thực Thi Công Khai (`Trust Profile`):**
   - Hiển thị công khai số dự án hoàn tất & số khiếu nại đang mở ngay trên đầu tờ hợp đồng. Tài khoản Freelancer có từ `2` khiếu nại mở chưa khắc phục sẽ bị khóa quyền tạo phòng giao dịch mới (`HTTP 403`).

---

## 4. Quy Tắc Code Chuẩn Senior & Cấu Hình Vận Hành

- **100% tệp mã nguồn `< 500` dòng:** Toàn bộ tệp nguồn thuộc `backend/src`, `frontend/src` và `tests/` đều được chia nhỏ theo đúng đơn trách nhiệm (Single Responsibility) và kiểm soát tự động qua `npm run check:quality` trên GitHub Actions CI/CD.
- **Hiểu sâu tiếng Việt không dấu, viết tắt & Báo cáo tiến độ khi khách quay lại (`v5.0`):** `vietnamese-slang.util.ts` chuẩn hóa từ viết tắt giao dịch & biểu đạt giá trị tiền tệ thông dụng; `BotProgressBriefingService` tự động chào đón khách quay lại link dự án kèm thẻ tiến độ 4 chặng và nút duyệt báo giá 1 chạm ngay đầu phòng.
- **0% Dữ liệu Mock & Cô lập AI theo đúng `dealId`:** Chạy 100% trên MySQL (`keochuan_ai`, 9 bảng InnoDB) và `Vercel AI SDK (ai@7.x)`, đã kiểm chứng qua **22 Jobs thực tế đa ngành nghề (323/323 assertions PASS)**.

```powershell
# Kiểm định chất lượng code, TypeScript, Build Production & Unit Tests
npm run ci:verify

# Chạy trọn bộ Kiểm thử E2E Thực tế (v3 Core + v4 Trust + v5 22 Jobs Việt Nam)
npm run test:e2e
```

---

## 5. Đóng Gói & Triển Khai Nhanh Bằng Docker (Giới Hạn Bộ Nhớ Chống Tràn)

Hệ thống đã được đóng gói multi-stage cho cả 3 dịch vụ (`mysql:8.0`, `backend`, `frontend`) với tổng trần RAM mặc định **`1,664 MB` (~1.6 GB)**:
- **`mysql`:** `mem_limit: 768m` · `--innodb-buffer-pool-size=192M` · `--performance-schema=OFF` · bind nội bộ `127.0.0.1:3306`.
- **`backend`:** `mem_limit: 512m` · `NODE_OPTIONS=--max-old-space-size=384` · non-root `pactvault` · volume `backend_storage:/app/storage`.
- **`frontend`:** `mem_limit: 384m` · Next.js standalone · `NODE_OPTIONS=--max-old-space-size=256` · non-root `nextjs`.
- **Log rotation:** `json-file` (`max-size: 10m`, `max-file: 3`) tránh tràn ổ đĩa.

```bash
cp .env.docker.example .env   # (Tuỳ chọn: điền GEMINI_API_KEY, đổi giới hạn RAM)
docker compose up -d --build
```

Chi tiết kiến trúc, tùy chỉnh RAM theo cấu hình máy (4–16 GB), chế độ lai dev (`docker-compose.dev.yml`) và xử lý sự cố xem tại **[docs/06-HUONG-DAN-DOCKER.md](./docs/06-HUONG-DAN-DOCKER.md)**.
