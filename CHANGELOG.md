# CHANGELOG — PACTVAULT

Tài liệu theo dõi lịch sử phát hành các phiên bản nâng cấp của nền tảng **PactVault** (`Pact` + `Vault`).

---

## [v5.0.0] — 2026-12-16
### Smart Vietnamese Colloquial `@bot`, Return-Visit Progress Concierge & CI/CD
- **AI hiểu tiếng Việt không dấu, viết tắt & từ lóng Zalo/Messenger:**
  - Tích hợp bộ giải nghĩa ngôn ngữ hội thoại thực tế Việt Nam (`vietnamese-slang.util.ts`) vào `Vercel AI SDK (ai@7.x)`: xử lý chính xác từ viết tắt (`tk`, `sp`, `hd`, `ck`, `bn/bnh`, `sz`, `dl`, `fix`, `bds`, `xnk`, `ko/dc`...) và từ lóng tiền tệ (`500k`, `950k`, `1tr2`, `2 củ rưỡi`, `3tr5`, `5 củ`, `cọc 30%`).
  - Mở rộng `IsolatedDealAiContext` cung cấp trạng thái tiến độ trực tuyến theo đúng `dealId` (số tệp đã tải lên, công nợ còn lại, lượt sửa miễn phí còn lại, số báo giá chờ duyệt) mà không rò rỉ thông tin nhạy cảm.
  - Bổ sung cơ chế chống đứt gãy khi cổng AI bên ngoài chạm giới hạn (`HTTP 429` resilience).
- **Bot Chào Đón & Báo Cáo Tiến Độ Tức Thì Khi Khách Quay Lại Link Dự Án:**
  - Theo dõi `visitCount` và `previousSeenAt` trên `room_participants`.
  - Xây dựng `BotProgressBriefingService` và giao diện `BotWelcomeBriefingCard`: chào đón khách quay lại theo tên, hiển thị thanh tiến trình 4 chặng và cho phép **duyệt báo giá lên Hợp đồng v2.0 chỉ với 1 chạm ngay đầu trang**.
- **Tối ưu UX Thao Tác Nhanh 1 Chạm:**
  - Thêm `ChatQuickActionsBar` (chip hỏi `@bot` tiến độ, kiểm tra lượt sửa, báo cáo tiến độ nhanh), `OwnerQuickActionStrip` và `BriefQuickTemplates`.
- **Kiểm thử & CI/CD Chuyên Nghiệp:**
  - Hoàn thành bộ kiểm thử **22 Jobs thực tế đa ngành nghề** (5 Freelancer Studios × 22 Khách hàng Việt Nam) đạt **251/251 assertions**; tổng cộng **317/317 E2E assertions** + **6/6 Unit checks** + Kiểm thử giao diện trực tiếp trên trình duyệt.
  - Thiết lập GitHub Actions CI/CD (`.github/workflows/ci.yml` với MySQL 8.0 service container & `.github/workflows/release.yml`).

---

## [v4.0.0] — 2026-12-16
### Automated `@bot` Task Queue, Multi-Version Contracts (`v2.0+`) & 4-Layer Client Trust Shield
- **Luồng `@bot` tự động trong khung chat:** Phân biệt tin nhắn thường (im lặng 100%), câu hỏi hợp đồng (`CONTRACT_QA`) và yêu cầu công việc mới (`TASK_REQUEST` -> đẩy vào Danh sách Task chờ `WAITING_FREELANCER`).
- **Hợp đồng đa phiên bản (`v1.0` → `v2.0` → `v3.0`):** Quy trình `WAITING_FREELANCER` → `NEGOTIATING` → `PENDING` → `APPROVED` tự động cộng hạng mục, chi phí, thời hạn, lượt sửa và tái niêm phong chuỗi băm `SHA-256`.
- **Hybrid QR & Bảo vệ Dữ liệu Cá nhân:** Cho phép tải ảnh QR cá nhân xóa sạch `EXIF/GPS` qua `Sharp` (`WebP`) song song với `DYNAMIC_VIETQR`.
- **4 Lớp Bảo vệ Khách hàng:** Mẫu soi nét gốc `1:1` (`240×240px`), kiểm định ruột tệp `.ZIP` chống file `0 KB`, cổng nghiệm thu trước khi mở QR (báo lỗi sai `WRONG_DELIVERABLE` không trừ lượt sửa), đóng băng khiếu nại xuất Hồ sơ bằng chứng `SHA-256` & Điểm Uy Tín công khai.

---

## [v3.0.0] — 2026-12-16
### Vercel AI SDK Deal-ID Isolation, Anti-Spam Capacity Gate & Subscription Quota
- Tích hợp chuẩn `Vercel AI SDK (ai@7.x)` với 5 lớp cô lập dữ liệu theo `dealId` chống Prompt Injection.
- Kiểm soát giới hạn số người vào phòng (`maxParticipants`), khóa thiết bị xâm nhập và thu hồi khóa phòng.
- Hệ thống hạn mức gói `FREE` (`HTTP 402` Paywall) và nâng cấp tự động gói `PRO` / `STUDIO` qua SePay VietQR Webhook + WebSocket.

---

## [v2.0.0] — 2026-12-16
### Dual-Safe Deal Room, Sharp Burn-in Watermark Vault & SePay Realtime Unlock
- Xác thực JWT, chống Brute-force mật khẩu & PIN phòng (`AES-256-GCM` + `bcrypt`).
- Kho lưu trữ tách biệt `private-vault/` và `public-previews/`, đóng dấu `Burn-in Watermark` bằng `Sharp` C++ và cấp link tải file gốc ký `HMAC-SHA256`.
- Xử lý Webhook SePay cá nhân (`/api/webhooks/sepay/u/:userWebhookKey`) chống cộng tiền trùng (`Idempotency`) mở khóa qua `Socket.io`.

---

## [v1.0.0] — 2026-12-16
### Core Monorepo Foundation & MySQL 8.0 Transaction Schema
- Khởi tạo kiến trúc Monorepo (`NestJS 10` Backend + `Next.js 14` Frontend + `MySQL 8.0`).
- Thiết kế toàn bộ Schema giao dịch ACID InnoDB và bộ công cụ mã hóa nền tảng.
