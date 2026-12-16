# ⚡ TUYỂN TẬP OPEN SOURCE CLONE GIAO DIỆN DÙNG NGAY & LỘ TRÌNH CODE MVP 4 TUẦN

Để không phải ngồi tự vẽ CSS từng nút bấm từ con số 0 mà vẫn có **giao diện đạt chuẩn SaaS quốc tế, mượt trên điện thoại Zalo và 100% SẠCH BẢN QUYỀN khi mang đi thi cũng như thương mại hóa**, dưới đây là bộ 4 kho mã nguồn mở tốt nhất trên GitHub khớp hoàn toàn với stack **Next.js + React + Tailwind CSS** và **NestJS + MySQL** của anh.

---

## 1. Quy Tắc Vàng Tránh Bị "Đánh Bản Quyền" Khi Clone Open Source Đi Thi

> **CẢNH BÁO QUAN TRỌNG:**
> Trên GitHub có một số dự án chia sẻ tài liệu/hợp đồng rất nổi tiếng dùng Next.js như `mfts/papermark` hay `documenso/documenso`, nhưng họ gắn giấy phép **`AGPL-3.0`**. Nếu anh copy mã nguồn `AGPL-3.0` vào sản phẩm thương mại đóng mã nguồn sẽ **vi phạm giấy phép bản quyền**!
>
> 👉 **Giải pháp an toàn 100%:** Toàn bộ **4 kho mã nguồn mở được chọn lọc dưới đây đều mang giấy phép `MIT` hoặc `BSD-2-Clause`** — cho phép anh **clone về chỉnh sửa, đổi giao diện thương hiệu riêng, đem đi thi và bán thương mại thu tiền hợp pháp 100%** mà không có bất kỳ ràng buộc mở mã nguồn nào!

---

## 2. Top 4 Kho Open Source Đánh Giá Cao Nhất Để Clone Giao Diện & Khung Hệ Thống

### ① Giao diện Bước 1 ("Thẻ Chốt Kèo 30 Giây" Split-Screen cực mượt)
- **Repository:** **`al1abb/invoify`** *(~5.000+ GitHub Stars — Giấy phép: **MIT**)*
- **Link clone:** `git clone https://github.com/al1abb/invoify.git`
- **Tech stack sẵn có:** `Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui + React Hook Form + Zod`.
- **Vì sao giao diện này được đánh giá cực cao:**
  - Thiết kế **Split-Screen 2 cột thời gian thực**: Cột bên trái là Form nhập/chỉnh thông tin, cột bên phải là **Thẻ Xem Trước (Live Preview Card)** cực kỳ sang trọng, sạch sẽ, tự co giãn đẹp mắt trên màn hình điện thoại và hỗ trợ xuất PDF nét căng.
- **Cách lấy về dùng ngay cho `KèoChuẩn AI`:**
  - Giữ nguyên bố cục Split-Screen và bộ UI Card của `Invoify`, chỉ thêm **1 ô Textarea ở trên cùng**: *"Dán đoạn tin nhắn Zalo của khách vào đây -> Bấm nút [AI Tách Kèo 30s]"*.
  - Khi Backend NestJS trả JSON về, gọi hàm `form.reset(aiExtractedData)` của `react-hook-form` có sẵn trong `Invoify` -> Toàn bộ Thẻ Chốt Kèo bên phải tự động nhảy số tiền, hạng mục, số lần sửa miễn phí mượt như phép thuật!

---

### ② Khung Quản Trị Dashboard & Quản Lý Danh Sách Kèo Cho Freelancer
- **Repository:** **`Kiranism/next-shadcn-dashboard-starter`** *(~4.000+ GitHub Stars — Giấy phép: **MIT**)*
- **Link clone:** `git clone https://github.com/Kiranism/next-shadcn-dashboard-starter.git`
- **Tech stack sẵn có:** `Next.js 15 App Router + React + Tailwind CSS + shadcn/ui + TanStack Table + Recharts`.
- **Vì sao nên dùng làm bộ khung chính cho `frontend/`:**
  - Đã tối ưu sẵn toàn bộ trải nghiệm Sidebar thu gọn, Mobile Bottom/Drawer Menu, Dark/Light Mode, Thẻ thống kê doanh thu (*"Tổng tiền đã chốt tháng này"*, *"Số tiền AI giúp thu thêm từ sửa phát sinh"*), và Bảng quản lý trạng thái Kèo (`Chờ khách xác nhận` / `Đang làm` / `Chờ quét QR mở khóa` / `Đã hoàn tất`).

---

### ③ Giao Diện Bước 3 (Kéo-Thả Upload File & Trang Public Nhận File Cho Khách Hàng)
Kết hợp 2 kho MIT/BSD chuyên biệt cho trải nghiệm truyền tải file đỉnh cao:

1. **Component Upload Kéo-Thả hiện đại:** **`sadmann7/file-uploader`** *(~1.400+ Stars — Giấy phép: **MIT**)*
   - **Link clone:** `git clone https://github.com/sadmann7/file-uploader.git`
   - **Stack:** `Next.js + React + Tailwind CSS + shadcn/ui + react-dropzone`.
   - **Lấy dùng ngay:** Khu vực kéo thả ảnh/video/file thiết kế có thanh tiến trình `%` mượt mà, kiểm tra dung lượng file và hiển thị thumbnail ngay lập tức.
2. **UX Trang Cổng Nhận File Công Khai (`/d/:slug`):** **`stonith404/pingvin-share`** *(hoặc nhánh cộng đồng `smp46/pingvin-share-x` — Giấy phép: **BSD-2-Clause**, dùng đúng cặp **Next.js + NestJS**!)*
   - **Link tham khảo/clone UI:** `git clone https://github.com/stonith404/pingvin-share.git`
   - **Vì sao UX cực hợp:** Trang nhận file của `Pingvin Share` nổi tiếng vì sự tối giản tuyệt đối cho người nhận không rành công nghệ (mở link trên Zalo điện thoại là thấy ngay danh sách tệp rõ ràng, không rối mắt).
   - **Cách nâng cấp thành độc bản `KèoChuẩn AI`:** Đặt khung **Preview Ảnh/Video đã đóng Watermark** ở nửa trên màn hình + Đặt **Thẻ Mã VietQR Động & Trạng Thái "Đang chờ thanh toán... Tự động mở khóa sau 3 giây"** ở nửa dưới màn hình!

---

### ④ Khung Backend Chuẩn Production (NestJS + MySQL)
- **Repository:** **`brocoders/nestjs-boilerplate`** *(~4.400+ GitHub Stars — Giấy phép: **MIT**)*
- **Link clone:** `git clone https://github.com/brocoders/nestjs-boilerplate.git`
- **Tech stack sẵn có:** `NestJS + TypeScript + TypeORM + JWT Auth (Email & Google Login) + File Upload (Local / S3-compatible R2) + Swagger API Docs + Docker`.
- **Cách cấu hình sang MySQL trong 2 phút:**
  - Bộ khung này dùng `TypeORM` chuẩn của NestJS. Anh chỉ cần cài `npm install mysql2` và đổi biến môi trường trong `.env`:
    ```env
    DATABASE_TYPE=mysql
    DATABASE_HOST=localhost
    DATABASE_PORT=3306
    DATABASE_USERNAME=root
    DATABASE_PASSWORD=secret
    DATABASE_NAME=keochuan_ai
    ```
  - Toàn bộ hệ thống Đăng ký, Đăng nhập, Refresh Token, Phân quyền, Upload File và tài liệu Swagger đã chạy sẵn 100%!

---

## 3. Bản Đồ Lắp Ráp Giao Diện (UI Assembly Map)

```mermaid
flowchart LR
    R1["Kiranism/next-shadcn-dashboard<br/>(MIT)"] -->|"Lấy Layout, Sidebar,<br/>Bảng quản lý & Thống kê"| M1["Khung Chính Frontend<br/>(/dashboard)"]
    R2["al1abb/invoify<br/>(MIT)"] -->|"Lấy Split-Screen Form<br/>& Live Preview Card"| M2["Bước 1: Tạo Thẻ Chốt Kèo 30s<br/>(/dashboard/deals/new)"]
    R3["sadmann7/file-uploader<br/>(MIT)"] -->|"Lấy Drag-Drop Zone<br/>& Progress Bar"| M3["Bước 3: Khu Upload Sản Phẩm<br/>(/dashboard/deals/[id])"]
    R4["pingvin-share UI + VietQR Card<br/>(BSD-2)"] -->|"Lấy Bố cục Trang Nhận File<br/>tối giản trên Mobile"| M4["Cổng Khách Hàng Mở Từ Zalo<br/>(/d/[slug])"]
    R5["brocoders/nestjs-boilerplate<br/>(MIT)"] -->|"Chuyển DB sang MySQL +<br/>Thêm AI, Sharp & Socket.io"| M5["Backend NestJS + MySQL<br/>(/api & WebSocket)"]
```

---

## 4. Danh Sách Thư Viện Cần Cài Đặt Chuẩn Xác

### 4.1. Phía Frontend (`Next.js + React + Tailwind CSS + CSS`)
```bash
# Khởi tạo từ starter Next.js + Tailwind + shadcn/ui, sau đó cài bổ sung:
npm install socket.io-client lucide-react framer-motion canvas-confetti
npm install react-hook-form @hookform/resolvers zod
npm install @tanstack/react-query axios sonner
npm install -D @types/canvas-confetti
```
- `framer-motion` + `canvas-confetti`: Tạo hiệu ứng **ổ khóa bật mở + tung pháo giấy chúc mừng** ngay khoảnh khắc khách quét VietQR xong (cực kỳ ăn điểm cảm xúc khi Demo trước Ban Giám Khảo!).
- `socket.io-client`: Lắng nghe sự kiện `PAYMENT_CONFIRMED` từ NestJS trong thời gian thực (< 3 giây).
- `sonner`: Hiển thị thông báo Toast hiện đại, mượt mà.

### 4.2. Phía Backend (`NestJS + MySQL`)
```bash
# Cài đặt MySQL driver, WebSocket, Xử lý Watermark Ảnh/Video & Gọi AI:
npm install mysql2 @nestjs/typeorm typeorm
npm install @nestjs/websockets @nestjs/platform-socket.io socket.io
npm install sharp fluent-ffmpeg
npm install @google/genai openai axios class-validator class-transformer
npm install -D @types/fluent-ffmpeg @types/multer
```
- `sharp`: Thư viện xử lý ảnh bằng C++ siêu nhanh trên Node.js/NestJS (đốt cứng lưới chữ Watermark lên tấm ảnh 10MB chỉ mất **0.15 giây**, tốn cực ít RAM).
- `fluent-ffmpeg`: Xuất video preview 480p gắn watermark mờ cho các freelancer dựng clip TikTok/Reels.

---

## 5. Lộ Trình Thực Thi MVP Trong 4 Tuần (Sẵn Sàng Mang Đi Thi & Thu Tiền)

### 🗓️ Tuần 1: Dựng Khung Monorepo + Database MySQL + Bước 1 (Chốt Kèo 30 Giây)
- Khởi tạo `backend/` từ `brocoders/nestjs-boilerplate`, kết nối **MySQL 8.0** qua Docker và chạy script tạo 5 bảng cốt lõi (`users`, `deals`, `scope_requests`, `deliverable_files`, `payment_transactions`).
- Khởi tạo `frontend/` từ `Kiranism/next-shadcn-dashboard-starter` + ghép màn hình Split-Screen Card từ `al1abb/invoify`.
- Tích hợp API `POST /api/ai/extract-deal` (dùng Gemini 2.5 Flash Structured JSON) -> Hoàn thành luồng: **Dán đoạn chat -> Ra Thẻ Chốt Kèo -> Copy link gửi Zalo -> Khách bấm Xác nhận**.

### 🗓️ Tuần 2: Bước 2 (AI Đỡ Lời Chống Sửa Chùa) + Bước 3 (Kho Khóa Watermark)
- Xây dựng màn hình **AI Đỡ Lời**: Dán tin nhắn khách -> Hiển thị nhãn cảnh báo (`Trong phạm vi` / `Vượt số lần sửa` / `Ngoài thỏa thuận`) + Nút **Copy 1 chạm câu trả lời khéo léo** kèm link duyệt phụ phí.
- Xây dựng `FilesModule` trên NestJS với `sharp` đốt cứng watermark chéo lên ảnh thiết kế & tách 2 kho lưu trữ (`public-previews` và `private-vault`). Ghép component `sadmann7/file-uploader` lên Frontend.

### 🗓️ Tuần 3: VietQR Auto-Unlock 3 Giây (SePay/PayOS Webhook + Socket.io)
- Sinh mã **VietQR chuẩn NAPAS** tự động điền sẵn số tài khoản của Freelancer, đúng số tiền cần thanh toán và mã nội dung `KCxxxxxx`.
- Viết Webhook `POST /api/webhooks/sepay` có khóa chống trùng giao dịch MySQL + bắn sự kiện qua `Socket.io` lên trang `/d/[slug]`.
- Thiết kế nút dự phòng **"Xác nhận đã nhận tiền thủ công"** cho chủ kèo + hiệu ứng mở khóa pháo giấy `canvas-confetti` mượt 100% trên cả iPhone và Android.

### 🗓️ Tuần 4: Đóng Gói Thương Hiệu, Kéo 50–100 User Thật & Luyện Live Demo Đi Thi
- Triển khai Frontend lên Vercel, Backend NestJS + MySQL lên VPS/Railway + Cloudflare R2 (gói Free 10GB đủ chạy hàng trăm kèo đầu tiên tốn **0đ**!).
- Đưa cho 30–50 bạn sinh viên Thiết kế, Chụp ảnh kỷ yếu, Edit video dùng giao dịch thật để lấy **số liệu thực tế (Traction)** và **feedback người dùng thật** gắn thẳng vào Hồ sơ dự thi & Slide thuyết trình.
