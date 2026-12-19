# CHANGELOG — PACTVAULT

Tài liệu theo dõi lịch sử phát hành các phiên bản nâng cấp của nền tảng **PactVault** (`Pact` + `Vault`).

---

## [v7.0.0] — 2026-12-20
### Startup Competition Edition: SePay Payment Gateway, Admin RBAC Suite, Pay-on-Conversion Affiliate, 3-Layer `HttpOnly` Session Guard & Blue Mountain Auth UI
- **Cổng thanh toán SePay Payment Gateway & Tự động dọn đơn treo 15 phút:**
  - Tích hợp SePay PG ký `HMAC-SHA256`, mở khóa gói `PRO` / `STUDIO` tự động sau `3–5 giây`, hỗ trợ đối soát thủ công qua API bằng mã giao dịch, chống chuyển khoản trùng lặp và tự động hủy đơn treo sau `15 phút` (`SubscriptionOrdersCleanupService`).
  - Phân tầng 3 gói cước thực chất (`Starter 0đ` cố định `02` phòng & `05` lượt AI / `Freelancer Pro 69.000đ` / `Studio & Agency 199.000đ`) bằng bộ quét dung lượng byte thực tế & định dạng tệp ở Backend (`15 MB` → `80 MB` → `250 MB/tệp`, chặn tuyệt đối tệp thực thi nguy hiểm).
- **Phân quyền Quản trị viên (`ADMIN` vs `USER`) & Sổ cái Doanh thu Thực tách bạch 100%:**
  - Khởi tạo tự động tài khoản Admin từ biến môi trường `.env` (`AdminBootstrapService`) và bộ 4 trang quản trị phẳng (`/admin`, `/admin/users`, `/admin/finance`, `/admin/referrals`).
  - Gói do Admin cấp miễn phí được gắn cờ `ADMIN_GRANT` (`0 đ`, `isRevenueCounted = false`), tuyệt đối không cộng trộn vào doanh thu thực thu qua SePay.
- **Chiến dịch Affiliate / Mã giới thiệu (REF) Chống Buff Tài Khoản Ảo 100%:**
  - Đăng ký bằng email miễn phí không cộng phòng hay lượt AI ảo; chỉ khi phát sinh thanh toán thực qua SePay mới mở khóa ưu đãi **giảm `10%` + tặng `+07` ngày (`37` ngày)** cho người mua lần đầu và trích **`20%` hoa hồng tiền mặt thực** vào Ví hoa hồng cho người giới thiệu (đổi gói ngay hoặc rút qua VietQR).
- **Bảo mật Phiên 3 Tầng (`HttpOnly` Cookie + MySQL `sessionVersion` + Next.js Server Middleware) & Khôi phục Mật khẩu An toàn:**
  - Phát hành `HttpOnly` Cookie `pv_auth_token` từ Backend, chống xung đột token (`Anti-Tamper`), khóa JWT trên kênh WebSocket, chặn truy cập `/dashboard` và `/admin` ngay từ tầng HTTP bằng `middleware.ts` (`HTTP 307`) và xóa bỏ lưu JWT trong `localStorage`.
  - Quên mật khẩu gửi Email thật kèm Link rút gọn `/r/<16-ký-tự>`, nút `Sao chép Link`, mã `8` chữ số và cam kết bảo toàn 100% mật khẩu cũ nếu người dùng không bấm lưu.
- **Giao diện Xác thực Blue Mountain, Captcha SVG Chống Spam, Trang 404 & Khóa Đồng thời:**
  - Đồng bộ bộ giao diện Đăng nhập, Đăng ký, Quên mật khẩu, Đặt lại mật khẩu kèm Captcha SVG phép tính một lần + Honeypot và trang `404` tùy chỉnh dùng chung minh họa 3 nhân vật `team.svg`.
  - Gia cố khóa dòng bi quan MySQL (`SELECT ... FOR UPDATE` + Idempotency) trên luồng thanh toán, lập phụ lục hợp đồng và chat phòng giao dịch cùng hàng đợi hộp thoại UI tuần tự.

---

## [v6.0.0] — 2026-12-18
### Commercial Edition: Gemini Smart Auto-Reply `@bot`, Native W3C Face ID, Instant `0ms` Notifications & Apple Silicon iPhone 18 Dual Showcase
- **Trợ lý `PactVault Bot ✓ AI` tự động kiểu Discord & Đọc dữ liệu cô lập theo dự án:**
  - Tích hợp Google Gemini (`@ai-sdk/google`) kèm bộ đọc dữ liệu thực tế cô lập theo `dealId` (`ProjectDataSnapshotService`): tự động nhận diện câu hỏi tiến độ, công nợ, mã chuyển khoản, tệp bàn giao để phản hồi thông minh kèm giao diện đường dẫn trả lời cong kiểu Discord, menu gợi ý lệnh `@bot` và lập Phụ lục `v2.0+`.
- **Đăng nhập nhanh `Face ID / Windows Hello` sẵn có của thiết bị (Chuẩn W3C WebAuthn Passkey):**
  - Không tự lưu sinh trắc học lên máy chủ; khách hàng lần đầu mở link bắt buộc xác thực PIN `4` số, sau đó hiển thị gợi ý bật mở nhanh bằng `Face ID` của thiết bị với cơ chế phân tách khóa `SHA-256` độc lập từng mã phòng.
- **Hệ thống Thông báo Tức thì `0ms` (Không lag, Không treo UI) & Gộp đơn kết nối WebSocket:**
  - Tối ưu `requestAndEnableDeviceNotifications` phản hồi tức thì `0ms`, thêm công tắc Bật/Tắt nhanh ngay trong menu chuông báo, gộp toàn bộ luồng Realtime về `1` kết nối WebSocket duy nhất (`realtime-socket.singleton.ts`) và bổ sung bộ đệm `O(1)` trên Backend.
- **Giao diện Thương mại Chuẩn Apple Silicon / iPhone 18 Dual 2 Màn hình & Tối ưu UX Mobile:**
  - Nâng cấp trang chủ với hiệu ứng `Streaming Text` từng cụm từ tại `#features`, cụm **`iPhone 18 Dual · Đồng bộ 2 màn hình`** tỉ lệ `19.5:9` hiển thị song song Freelancer & Khách hàng, trình phát video tự động dừng khi cuộn qua màn hình và hai phim Demo `1080p` mới (`VI` phiên âm chuẩn & `EN`, âm lượng `-14 LUFS`).
  - Thống nhất bảng chữ `Plus Jakarta Sans` + `Inter`, nâng cấp Dark Mode không dùng sắc tím, tinh gọn Sidebar, chuẩn hóa tiêu đề `1–2` dòng cân đối và tự động đóng mọi menu/modal khi bấm ra ngoài vùng.

---

## [v5.0.0] — 2026-12-16
### Smart Vietnamese Colloquial `@bot`, Return-Visit Progress Concierge & CI/CD
- **AI hiểu tiếng Việt không dấu, từ viết tắt & ngữ cảnh giao dịch thực tế:**
  - Tích hợp bộ chuẩn hóa ngôn ngữ hội thoại thực tế Việt Nam (`vietnamese-slang.util.ts`) vào `Vercel AI SDK (ai@7.x)`: xử lý chính xác từ viết tắt (`tk`, `sp`, `hd`, `ck`, `bn/bnh`, `sz`, `dl`, `fix`, `bds`, `xnk`...) và cách ghi giá trị rút gọn (`500k`, `950k`, `1tr2`, `3tr5`, `cọc 30%`).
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
