# ⚡ NGHIÊN CỨU KIẾN TRÚC THAM CHIẾU GIẤY PHÉP MỞ (MIT/BSD) & LỘ TRÌNH PHÁT TRIỂN 4 TUẦN

Tài liệu này tổng hợp các mẫu kiến trúc giao diện và khung hệ thống mã nguồn mở đạt chuẩn **giấy phép thương mại tự do (`MIT` / `BSD-2-Clause`)**, tương thích hoàn toàn với nền tảng **Next.js + React + Tailwind CSS** và **NestJS + MySQL** của dự án **PactVault**.

---

## 1. Nguyên Tắc Tuân Thủ Bản Quyền Phần Mềm Khi Thương Mại Hóa

> **LƯU Ý PHÁP LÝ QUAN TRỌNG:**
> Nhiều dự án quản lý tài liệu trên GitHub sử dụng giấy phép **`AGPL-3.0`** (yêu cầu mở toàn bộ mã nguồn phái sinh khi triển khai dịch vụ mạng). Việc sao chép mã nguồn `AGPL-3.0` vào sản phẩm thương mại đóng sẽ gây rủi ro vi phạm bản quyền sở hữu trí tuệ.
>
> 👉 **Định hướng tuân thủ 100%:** Toàn bộ **4 kiến trúc tham chiếu dưới đây đều mang giấy phép `MIT` hoặc `BSD-2-Clause`** — hợp pháp hoàn toàn cho mục đích nghiên cứu, tùy biến thương hiệu độc lập, dự thi khởi nghiệp và vận hành thương mại.

---

## 2. 4 Kiến Trúc Tham Chiếu Tiêu Biểu Cho Giao Diện & Khung Hệ Thống

### ① Giao diện Giai đoạn 1 (Biểu mẫu Khởi tạo Hợp đồng Split-Screen)
- **Repository tham chiếu:** **`al1abb/invoify`** *(~5.000+ GitHub Stars — Giấy phép: **MIT**)*
- **Địa chỉ:** `https://github.com/al1abb/invoify`
- **Tech stack:** `Next.js (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui + React Hook Form + Zod`.
- **Giá trị kiến trúc:**
  - Bố cục **Split-Screen 2 cột thời gian thực**: Cột trái là biểu mẫu cấu hình điều khoản, cột phải là **Bản Xem Trước Hợp Đồng (Live Contract Preview)** hiển thị chuẩn xác trên cả máy tính và thiết bị di động.
- **Hướng tích hợp vào `PactVault`:**
  - Bổ sung khung nhập yêu cầu giao dịch ở đầu quy trình: *"Dán nội dung trao đổi yêu cầu -> Nhấn [AI Chuẩn hóa Hợp đồng]"*.
  - Khi Backend NestJS trả dữ liệu JSON đã cấu trúc, biểu mẫu tự động điền đầy đủ giá trị hợp đồng, hạng mục bàn giao và số lượt chỉnh sửa miễn phí để người dùng rà soát tức thì.

---

### ② Khung Quản Trị Workspace & Danh Sách Dự Án Cho Freelancer / Studio
- **Repository tham chiếu:** **`Kiranism/next-shadcn-dashboard-starter`** *(~4.000+ GitHub Stars — Giấy phép: **MIT**)*
- **Địa chỉ:** `https://github.com/Kiranism/next-shadcn-dashboard-starter`
- **Tech stack:** `Next.js App Router + React + Tailwind CSS + shadcn/ui + TanStack Table + Recharts`.
- **Giá trị kiến trúc:**
  - Chuẩn hóa hệ thống điều hướng Sidebar thu gọn, ngăn kéo Mobile Drawer, chế độ Sáng/Tối đồng bộ, thẻ chỉ số doanh thu (*"Tổng giá trị hợp đồng"*, *"Doanh thu phụ lục phát sinh"*), và bảng theo dõi vòng đời Phòng giao dịch (`Chờ ký xác nhận` / `Đang thực hiện` / `Chờ nghiệm thu & tất toán` / `Đã mở khóa bàn giao`).

---

### ③ Giao Diện Giai Đoạn 3 (Tải Tệp Bàn Giao & Cổng Nghiệm Thu Khách Hàng)
Kết hợp 2 mẫu thiết kế chuẩn MIT/BSD tối ưu cho truyền tải và kiểm định tệp dung lượng lớn:

1. **Vùng Tải Tệp Kéo-Thả (Drag & Drop):** **`sadmann7/file-uploader`** *(~1.400+ Stars — Giấy phép: **MIT**)*
   - **Địa chỉ:** `https://github.com/sadmann7/file-uploader`
   - **Stack:** `Next.js + React + Tailwind CSS + react-dropzone`.
   - **Ứng dụng:** Vùng kéo thả ảnh, video và gói nén `.ZIP` hiển thị thanh tiến trình trực quan, kiểm tra định dạng và sinh ảnh thu nhỏ tức thì.
2. **Trải nghiệm Cổng Nhận Tệp Tinh Gọn (`/room/:code`):** **`stonith404/pingvin-share`** *(Giấy phép: **BSD-2-Clause**, kiến trúc **Next.js + NestJS**)*
   - **Địa chỉ:** `https://github.com/stonith404/pingvin-share`
   - **Giá trị UX:** Tối giản tối đa thao tác cho khách hàng mở đường dẫn trên điện thoại mà không yêu cầu cài đặt ứng dụng.
   - **Nâng cấp độc bản trên `PactVault`:** Tích hợp **Khung Kiểm Định Bản Xem Trước Burn-in Watermark + Kính Lúp Soi Nét 1:1** cùng **Thẻ Đối Soát Hybrid VietQR tự động mở khóa tệp gốc sau 3 giây**.

---

### ④ Khung Backend Chuẩn Production (NestJS + MySQL)
- **Repository:** **`brocoders/nestjs-boilerplate`** *(~4.400+ GitHub Stars — Giấy phép: **MIT**)*
- **Link clone:** `git clone https://github.com/brocoders/nestjs-boilerplate.git`
- **Tech stack sẵn có:** `NestJS + TypeScript + TypeORM + JWT Auth (Email & Google Login) + File Upload (Local / S3-compatible R2) + Swagger API Docs + Docker`.
- **Cách cấu hình kết nối MySQL 8.0:**
  - Bộ khung sử dụng `TypeORM` chuẩn của NestJS. Cài đặt `npm install mysql2` và khai báo biến môi trường trong `.env`:
    ```env
    DATABASE_TYPE=mysql
    DATABASE_HOST=localhost
    DATABASE_PORT=3306
    DATABASE_USERNAME=root
    DATABASE_PASSWORD=secret
    DATABASE_NAME=keochuan_ai
    ```
  - Toàn bộ phân hệ Đăng ký, Đăng nhập, Phân quyền, Tải tệp và tài liệu API hoạt động đồng bộ 100%.

---

## 3. Sơ Đồ Tích Hợp Kiến Trúc Giao Diện (UI Architecture Map)

```mermaid
flowchart LR
    R1["Kiranism/next-shadcn-dashboard<br/>(MIT)"] -->|"Bố cục Workspace, Sidebar<br/>& Thống kê doanh thu"| M1["Không Gian Freelancer<br/>(/dashboard)"]
    R2["al1abb/invoify<br/>(MIT)"] -->|"Biểu mẫu Split-Screen<br/>& Bản xem trước Hợp đồng"| M2["Giai đoạn 1: Khởi Tạo Hợp Đồng<br/>(/dashboard/deals/new)"]
    R3["sadmann7/file-uploader<br/>(MIT)"] -->|"Kéo-thả tệp bàn giao<br/>& Thanh tiến trình"| M3["Giai đoạn 3: Kho Tệp Watermark<br/>(/dashboard/deals/[id])"]
    R4["pingvin-share UI + VietQR<br/>(BSD-2)"] -->|"Cổng nghiệm thu tinh gọn<br/>trên trình duyệt di động"| M4["Phòng Giao Dịch Khách Hàng<br/>(/room/[code])"]
    R5["brocoders/nestjs-boilerplate<br/>(MIT)"] -->|"MySQL 8.0 + Gemini AI,<br/>Sharp C++ & Socket.io"| M5["Backend NestJS + MySQL<br/>(/api & WebSocket)"]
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
- `framer-motion` + `canvas-confetti`: Tạo chuyển động phản hồi trực quan ngay thời điểm giao dịch VietQR hoàn tất đối soát và mở khóa kho tệp gốc.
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

## 5. Lộ Trình Phát Triển Sản Phẩm Trong 4 Tuần

### 🗓️ Tuần 1: Khởi Tạo Kiến Trúc Monorepo + Cơ Sở Dữ Liệu MySQL + Giai Đoạn 1 (Hợp Đồng Điện Tử)
- Thiết lập `backend/` trên nền NestJS + TypeORM, kết nối **MySQL 8.0** qua Docker và khởi tạo lược đồ cơ sở dữ liệu chuẩn hóa (`users`, `deals`, `scope_requests`, `deliverable_files`, `payment_transactions`).
- Thiết lập `frontend/` với Next.js App Router và tích hợp biểu mẫu xem trước hợp đồng trực tiếp.
- Tích hợp API trích xuất yêu cầu bằng Google Gemini Structured JSON -> Hoàn thiện luồng: **Nhập nội dung trao đổi -> Sinh Hợp đồng SHA-256 -> Cấp mã phòng & PIN -> Khách hàng ký xác nhận**.

### 🗓️ Tuần 2: Giai Đoạn 2 (Trợ Lý `@bot` Quản Trị Phụ Lục) + Giai Đoạn 3 (Két Bảo Vệ Watermark)
- Phát triển luồng **Trợ lý `@bot` trong khung trò chuyện**: Tự động phân loại câu hỏi tra cứu điều khoản và yêu cầu phát sinh hạng mục mới để lập Thẻ Báo Giá Phụ Lục (`v2.0+`).
- Xây dựng `FilesModule` trên NestJS với `sharp` đốt cứng watermark chéo lên ảnh thiết kế, trích xuất mẫu soi nét 1:1 và tách biệt 2 kho lưu trữ (`public-previews` và `private-vault`).

### 🗓️ Tuần 3: Đối Soát VietQR Mở Khóa 3 Giây (SePay Webhook + Socket.io)
- Sinh mã **Hybrid VietQR chuẩn NAPAS** điền sẵn tài khoản ngân hàng của Freelancer, số tiền cần thanh toán và mã định danh `PVxxxxxx`.
- Xây dựng Webhook `POST /api/webhooks/sepay` đảm bảo tính nguyên tử (ACID) chống trùng giao dịch trên MySQL và đồng bộ trạng thái tức thì qua `Socket.io`.
- Bổ sung chức năng **"Xác nhận thanh toán trực tiếp"** cho chủ phòng trên Dashboard kèm thông báo đẩy thời gian thực trên cả iOS, Android và Desktop.

### 🗓️ Tuần 4: Chuẩn Hóa Giao Diện Thương Mại, Kiểm Thử E2E & Triển Khai Thực Tế
- Triển khai Frontend trên Vercel, Backend NestJS + MySQL trên hạ tầng Cloud + lưu trữ đối tượng Cloudflare R2.
- Hoàn thiện bộ kiểm thử tự động toàn diện (Unit Crypto + 22 kịch bản ngành nghề thực tế) và thu thập dữ liệu vận hành thực tế phục vụ Hội đồng Đánh giá.
