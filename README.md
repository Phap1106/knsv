<div align="center">

<img src="./docs/assets/readme-hero-banner.svg" alt="PactVault v6.0 — Dual-Safe Deal Room" width="100%" />

<br />

[![CI/CD Pipeline](https://github.com/Phap1106/knsv/actions/workflows/ci.yml/badge.svg)](https://github.com/Phap1106/knsv/actions/workflows/ci.yml)
[![Release v6.0.0](https://img.shields.io/badge/Release-v6.0.0-0071E3?style=flat-square&logo=github)](https://github.com/Phap1106/knsv/releases)
[![Next.js 14](https://img.shields.io/badge/Frontend-Next.js%2014%20App%20Router-111318?style=flat-square&logo=next.js)](./frontend)
[![NestJS 10](https://img.shields.io/badge/Backend-NestJS%2010%20%2B%20Socket.io-E0234E?style=flat-square&logo=nestjs)](./backend)
[![MySQL 8.0](https://img.shields.io/badge/Database-MySQL%208.0-00758F?style=flat-square&logo=mysql)](./backend/database/mysql_schema.sql)
[![Google Gemini AI](https://img.shields.io/badge/AI-Google%20Gemini%20%2B%20Vercel%20AI%20SDK-16A34A?style=flat-square&logo=google)](./backend/src/ai)
[![Code Quality](https://img.shields.io/badge/Clean%20Code-100%25%20%3C%20500%20Lines%2FFile-15803D?style=flat-square)](./tests/run-ci-quality-gate.mjs)

**[Điểm Khác Biệt](#-1-giải-pháp--6-điểm-khác-biệt-cốt-lõi)** · **[Kiến Trúc Hệ Thống](#-2-kiến-trúc-kỹ-thuật--bảo-mật-hai-chiều)** · **[Khởi Chạy Nhanh (3 Phút)](#-3-hướng-dẫn-khởi-chạy-nhanh-cho-giám-khảo--developer)** · **[Cấu Trúc Mã Nguồn](#-4-bản-đồ-mã-nguồn-cho-developer-kế-nhiệm)** · **[Kiểm Thử & CI/CD](#-5-kiểm-thử-tự-động--quy-trình-nhánh-chuẩn-senior)** · **[Tài Liệu](#-6-hệ-thống-tài-liệu-chuyên-sâu)**

</div>

---

## 🌟 1. Giải Pháp & 6 Điểm Khác Biệt Cốt Lõi

Tại Việt Nam, hơn **85% giao dịch dịch vụ sáng tạo & kỹ thuật số** (Thiết kế, Sản xuất TVC, Lập trình, Nhiếp ảnh, Nội dung số) được xác lập qua tin nhắn nhanh mà thiếu văn bản thỏa thuận chuẩn hóa — dẫn đến **tình trạng phát sinh yêu cầu ngoài phạm vi cam kết (Scope Creep)**, rủi ro **chậm thanh toán công nợ sau khi bàn giao tệp gốc**, hoặc **người thuê thiếu cơ sở kiểm chứng chất lượng sản phẩm trước khi tất toán**.

**PactVault** giải quyết toàn diện bài toán niềm tin này bằng kiến trúc **Phòng Giao Dịch Đôi Bảo Vệ Hai Chiều (Dual-Safe Deal Room)** — **0% phí hoa hồng nền tảng, không giữ tiền trung gian**:

<div align="center">
  <img src="./docs/assets/readme-workflow-cards.svg" alt="Luồng hoạt động 4 chặng của PactVault" width="100%" />
</div>

<br />

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>⚡ 01. AI Chuẩn Hóa Yêu Cầu Giao Dịch (2 Giây)</h3>
      <p>Phân tích chính xác tiếng Việt không dấu, từ viết tắt và cách ghi giá trị giao dịch thực tế (<code>"2tr4"</code>, <code>"cọc 30%"</code>, <code>"sửa miễn phí 2 lượt"</code>) để khởi tạo Hợp đồng điện tử kèm Mã phòng 6 số &amp; Mã PIN 4 số.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🤖 02. Trợ Lý <code>PactVault Bot ✓ AI</code> Kiểu Discord</h3>
      <p>Tích hợp <strong>Google Gemini</strong> đọc dữ liệu thực tế cô lập theo đúng <code>dealId</code>: tự động giải đáp tiến độ/công nợ, gửi thông báo đẩy tức thì <code>0ms</code> và tách yêu cầu làm thêm thành <strong>Phụ lục Hợp đồng v2.0+</strong>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🔍 03. Két Watermark C++ &amp; Kính Lúp Soi Nét 1:1</h3>
      <p>Tự động đốt cứng dấu chéo bảo vệ bản xem trước bằng <code>Sharp</code>, trích xuất mẫu <strong>Pixel gốc 1:1 không làm mờ</strong> và quét bảng <code>Central Directory</code> của gói <code>.ZIP</code> để cảnh báo tệp rỗng <code>0 KB</code> hoặc không hợp lệ.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🔐 04. Mở Nhanh W3C Face ID &amp; Cô Lập Đa Phòng</h3>
      <p>Sử dụng trực tiếp <strong>Face ID / Touch ID / Windows Hello</strong> sẵn có trên thiết bị (chuẩn <code>W3C WebAuthn Passkey ES256</code>). Hệ thống không thu thập dữ liệu khuôn mặt; mỗi mã phòng có khóa độc lập.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>💳 05. Hybrid VietQR &amp; Mở Khóa Tệp Gốc 3 Giây</h3>
      <p>Hỗ trợ song song <strong>VietQR động NAPAS</strong> và <strong>Ảnh QR cá nhân xóa sạch EXIF/GPS</strong>. Tiền chảy thẳng 100% về tài khoản Freelancer; <code>SePay Webhook</code> đối soát ACID và mở khóa két tự động.</p>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ 06. Hồ Sơ Bằng Chứng Pháp Lý <code>SHA-256</code></h3>
      <p>Báo lỗi giao sai cam kết gốc không bị trừ lượt sửa miễn phí. Khi có tranh chấp, hai bên xuất ngay hồ sơ bằng chứng điện tử ký chuỗi băm <code>SHA-256 Hash Chain</code> chống chỉnh sửa ngầm.</p>
    </td>
  </tr>
</table>

---

## 🏗️ 2. Kiến Trúc Kỹ Thuật & Bảo Mật Hai Chiều

```mermaid
flowchart LR
  subgraph Client["Giao diện Người dùng (Next.js 14 · Mobile & Desktop)"]
    FL["Freelancer Workspace\n(/dashboard)"]
    CR["Client Deal Room\n(/room/:code · No App)"]
    WS["Shared WebSocket Singleton\n& Instant 0ms Bell"]
  end

  subgraph Server["PactVault Backend (NestJS 10 · TypeScript)"]
    AUTH["JWT + AES-256-GCM PIN\n+ W3C WebAuthn Passkey"]
    BOT["Gemini AI SDK + @bot Triage\n(5-Layer dealId Isolation)"]
    VAULT["Sharp Watermark + 1:1 Crop\n+ ZIP 0KB Inspector"]
    PAY["Hybrid VietQR + SePay ACID\nReconciliation & HMAC Links"]
  end

  subgraph Infra["Hạ tầng & Dịch vụ"]
    DB[("MySQL 8.0\n(ACID Transactions)")]
    GEMINI["Google Gemini API"]
    SEPAY["SePay Bank Webhook"]
  end

  FL & CR <-->|"REST + HTTP Headers"| AUTH & BOT & VAULT & PAY
  WS <-->|"1 Multiplexed Socket"| Server
  AUTH & BOT & VAULT & PAY <--> DB
  BOT <--> GEMINI
  SEPAY -->|"Idempotent Webhook"| PAY
```

> [!IMPORTANT]
> **5 Nguyên tắc Kiến trúc Bất biến (Architectural Invariants) dành cho Giám khảo & Developer:**
> 1. **Giới hạn Clean Code nghiêm ngặt:** `100%` tệp mã nguồn & kiểm thử bắt buộc `< 500` dòng (`tests/run-ci-quality-gate.mjs` tự động chặn CI nếu vượt ngưỡng hoặc phát hiện rò rỉ khóa bí mật).
> 2. **Cô lập Ngữ cảnh AI 5 Lớp:** `ProjectDataSnapshotService` chỉ truy vấn đúng `dealId` đang mở và loại bỏ hoàn toàn mã băm mật khẩu/PIN trước khi đưa vào prompt Gemini.
> 3. **Đơn kết nối Realtime tối ưu:** Toàn bộ tab trình duyệt dùng chung đúng **1 kết nối WebSocket** (`realtime-socket.singleton.ts`) kết hợp bộ đệm `O(1)` trên Backend giúp giao diện mượt `60fps`.
> 4. **Bảo mật Sinh trắc học Chuẩn W3C:** Chức năng Face ID chỉ lưu khóa công khai `ECDSA P-256` trên MySQL, tuyệt đối không mở camera thu thập ảnh khuôn mặt người dùng.
> 5. **Tách biệt Kho Tệp Vật lý:** Tệp gốc nằm trong `private-vault/` ngoài thư mục tĩnh; chỉ xuất link tải ký `HMAC-SHA256` ngắn hạn khi `paidAmount >= totalAmount`.

---

## 🚀 3. Hướng Dẫn Khởi Chạy Nhanh Cho Giám Khảo & Developer

### Yêu cầu môi trường
- **Node.js** `>= 20.x` (khuyến nghị `v22 LTS`) & **npm** *(hoặc chỉ cần **Docker Desktop** nếu chạy Cách 0 bên dưới)*
- **MySQL** `8.0+` (đã tích hợp sẵn trong [docker-compose.yml](./docker-compose.yml))

### Cách 0 — Chạy trọn bộ bằng Docker (Khuyên dùng • 1 lệnh • Giới hạn RAM chống tràn)

Toàn bộ stack (`MySQL 8.0` + `NestJS Backend` + `Next.js 14 Frontend`) được đóng gói multi-stage với trần bộ nhớ an toàn **`~1.6 GB RAM`** (`mysql ≤ 768 MB`, `backend ≤ 512 MB`, `frontend ≤ 384 MB`), giới hạn CPU/PID, `NODE_OPTIONS` và log rotation (`10m × 3`):

```bash
# (Tuỳ chọn) Sao chép cấu hình để điền GEMINI_API_KEY / đổi giới hạn RAM
cp .env.docker.example .env

# Build & khởi chạy cả 3 container tự động theo thứ tự healthcheck
docker compose up -d --build
```

> Xem hướng dẫn đầy đủ về giới hạn bộ nhớ, backup, chế độ dev lai & xử lý lỗi tại **[docs/06-HUONG-DAN-DOCKER.md](./docs/06-HUONG-DAN-DOCKER.md)**.

### Bước 1 — Cài đặt thư viện & Khởi tạo cấu hình
```bash
# Cài đặt dependencies cho Backend và Frontend
npm --prefix backend install
npm --prefix frontend install

# Sao chép tệp biến môi trường mẫu
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

> [!TIP]
> Mở `backend/.env` và cập nhật thông tin kết nối `MYSQL_*` cùng khóa `GEMINI_API_KEY` (lấy miễn phí tại [Google AI Studio](https://aistudio.google.com/apikey)). Hệ thống tự động khởi tạo bảng MySQL chuẩn `utf8mb4` ngay lần chạy đầu tiên (hoặc nạp thủ công từ [mysql_schema.sql](./backend/database/mysql_schema.sql)).

### Bước 2 — Khởi chạy hoàn chỉnh Backend (`:4000`) & Frontend (`:3000`)

**Cách 1 — Khởi chạy tự động trên Windows PowerShell (1 lệnh):**
```powershell
.\start-all.ps1
```

**Cách 2 — Khởi chạy từng tiến trình trên mọi hệ điều hành:**
```bash
# Terminal 1 — Khởi chạy NestJS Backend (http://localhost:4000)
cd backend && npm run build && npm run start

# Terminal 2 — Khởi chạy Next.js Frontend (http://localhost:3000)
cd frontend && npm run dev
```

| Phân hệ | Địa chỉ truy cập | Mô tả |
| :--- | :--- | :--- |
| **Trang chủ & Phim Demo `1080p`** | `http://localhost:3000` | Trình phát Demo song ngữ `VI/EN`, `#features` Streaming Text & `iPhone 18 Dual` |
| **Không gian Freelancer / Studio** | `http://localhost:3000/dashboard` | Quản lý dự án, AI tạo phòng, Hộp thư `@bot`, Cấu hình Hybrid QR & SePay |
| **Cổng Phòng Giao Dịch Khách Hàng** | `http://localhost:3000/room` | Khách nhập Mã phòng 6 số + PIN 4 số (hoặc mở nhanh bằng Face ID thiết bị) |
| **Healthcheck API Backend** | `http://localhost:4000/api/health` | Kiểm tra trạng thái kết nối REST API, MySQL & AI Engine |

---

## 🧭 4. Bản Đồ Mã Nguồn Cho Developer Kế Nhiệm

Mã nguồn được phân tách theo kiến trúc **Modular Domain-Driven Monorepo**, mỗi tệp đảm nhận một trách nhiệm rõ ràng (`< 500` dòng/tệp) giúp kỹ sư mới đọc hiểu và mở rộng nhanh chóng:

```text
pactvault/
├── .github/workflows/             # Pipeline CI/CD tự động (MySQL 8.0 E2E) & Semantic Release
├── docker-compose.yml             # Stack Docker đầy đủ 3 service kèm giới hạn RAM/CPU/PID & log rotation
├── docker-compose.dev.yml         # Override gọn nhẹ (512 MB) khi chỉ chạy MySQL trong Docker
├── .env.docker.example            # Mẫu biến môi trường & cấu hình giới hạn tài nguyên Docker
├── backend/                       # NestJS 10 + TypeORM + MySQL 8.0 + Sharp + Socket.io
│   ├── Dockerfile                 # Multi-stage production (node:20-bookworm-slim, Sharp, non-root)
│   ├── database/mysql_schema.sql  # Lược đồ CSDL chuẩn hóa cho toàn bộ bảng giao dịch
│   └── src/
│       ├── ai/                    # Cấu hình Google Gemini / Vercel AI SDK, Prompts & Ngữ nghĩa Tiếng Việt
│       ├── auth/                  # JWT Auth, Khóa tài khoản tạm thời & W3C Face ID Passkey (ES256)
│       ├── deals/                 # Quản lý Phòng, Hợp đồng SHA-256, @bot Triage & Project Snapshot
│       ├── entities/              # Định nghĩa các thực thể TypeORM (Deal, RoomMessage, ScopeRequest...)
│       ├── files/                 # Kho khóa tệp gốc, Sharp Burn-in Watermark, Soi nét 1:1 & Quét .ZIP
│       ├── notifications/         # Web Push VAPID, Chuông thông báo phiên Cookie & Hydrator O(1)
│       ├── payments/              # VietQR động, QR cá nhân xóa EXIF/GPS & Đối soát SePay ACID
│       ├── realtime/              # Cổng WebSocket (Socket.io) đồng bộ phòng & tài khoản tức thì
│       └── reviews/               # Đánh giá 5 sao kèm bằng chứng & Trọng tài kháng cáo tự động
├── frontend/                      # Next.js 14 App Router + React 18 + TypeScript + Tailwind CSS 3.4
│   ├── Dockerfile                 # Multi-stage Next.js standalone (node:20-alpine, non-root)
│   ├── public/                    # Phim Demo 1080p (VI/EN), Service Worker (sw.js) & Tài nguyên tĩnh
│   └── src/
│       ├── app/                   # Các tuyến trang: Trang chủ (/), Dashboard (/dashboard/*), Phòng (/room/*)
│       ├── components/
│       │   ├── auth/              # Hộp thoại & nút mở nhanh W3C Face ID tách biệt từng phòng
│       │   ├── chat/              # Khung chat thông minh kiểu Discord, gợi ý lệnh @bot & Hàng đợi Task
│       │   ├── dashboard/         # Biểu đồ doanh thu, Bảng dự án & Thẻ tối ưu riêng cho Mobile
│       │   ├── deal/              # Tờ hợp đồng tô sáng biến số, Lưới Proofing & Studio Soi Nét 1:1
│       │   ├── landing/           # Trang chủ song ngữ, Streaming Text, iPhone 18 Dual & Video Player
│       │   ├── layout/            # Khung điều hướng Freelancer (WorkspaceShell) & Khách (ClientRoomShell)
│       │   └── notifications/     # Điều phối thông báo toàn cục 0ms & Chuông thông báo gọn nhẹ
│       └── lib/                   # HTTP Client, Singleton WebSocket, Cookie Session & Tiện ích định dạng
├── docs/                          # Hồ sơ khởi nghiệp, đặc tả kiến trúc, báo cáo kiểm thử & SVG README
└── tests/                         # Cổng kiểm định Clean Code (<500 dòng), Unit Crypto & E2E thực tế
```

<details>
<summary><strong>🔧 Hướng dẫn mở rộng nhanh cho Developer mới (Click để mở)</strong></summary>

<br />

1. **Thêm kỹ năng mới cho Trợ lý `@bot`:**
   - Mở `backend/src/deals/project-data-snapshot.service.ts` để bổ sung trường dữ liệu dự án cần cung cấp cho AI (tuân thủ nguyên tắc lọc theo `dealId`).
   - Cập nhật schema đầu ra tại `backend/src/ai/ai.schemas.ts` và hướng dẫn hệ thống tại `backend/src/ai/ai.prompts.ts`.
2. **Thêm cổng thanh toán / ngân hàng mới:**
   - Mở `frontend/src/lib/constants.ts` (`VIETNAM_BANKS`) để thêm mã BIN NAPAS hoặc mở rộng bộ nhận diện biên lai/webhook tại `backend/src/payments/payment-reconciliation.service.ts`.
3. **Kiểm tra chất lượng trước khi tạo Pull Request:**
   - Luôn chạy `npm run ci:verify` để đảm bảo không có tệp nào vượt `499` dòng và `100%` bài kiểm thử mã hóa đều xanh.

</details>

---

## 🧪 5. Kiểm Thử Tự Động & Quy Trình Nhánh Chuẩn Senior

Hệ thống áp dụng quy trình phát triển theo nhánh kiểm định nghiêm ngặt (**Feature/Release Branch `phaple` → Kiểm định `ci:verify` 0 lỗi → Merge `--no-ff` sang `main`**):

```bash
# 1. Chạy trọn gói Cổng chất lượng (<500 dòng/file), Typecheck, Production Build & Unit Tests
npm run ci:verify

# 2. Chạy riêng bộ kiểm tra giới hạn dòng code & quét rò rỉ khóa bí mật
npm run check:quality

# 3. Chạy bộ kiểm thử Unit & Mật mã học (AES-256-GCM, SHA-256, ES256 VAPID, Ngữ nghĩa Tiếng Việt, .ZIP 0KB)
npm run test:unit

# 4. Chạy trọn bộ E2E thực tế với MySQL 8.0 (Bao gồm ma trận 22 Jobs đa ngành nghề Việt Nam)
npm run test:e2e
```

---

## 📚 6. Hệ Thống Tài Liệu Chuyên Sâu

- 📘 **[PACTVAULT-DOCUMENTATION.md](./PACTVAULT-DOCUMENTATION.md)** — Đặc tả kiến trúc v6.0, luồng `@bot` Gemini, W3C Face ID & 4 lớp bảo vệ hai chiều.
- 🕒 **[CHANGELOG.md](./CHANGELOG.md)** — Nhật ký phát hành chi tiết từ `v1.0.0` đến `v6.0.0 Commercial Edition`.
- 📊 **[docs/04-BAO-CAO-KIEM-THU-THUC-TE-USECASES.md](./docs/04-BAO-CAO-KIEM-THU-THUC-TE-USECASES.md)** — Báo cáo kiểm thử thực tế đa ngành nghề & E2E assertions.
- 🐳 **[docs/06-HUONG-DAN-DOCKER.md](./docs/06-HUONG-DAN-DOCKER.md)** — Hướng dẫn triển khai Docker trọn bộ, giới hạn RAM/CPU/PID chống tràn bộ nhớ & xử lý sự cố.
- 🚀 **[docs/01-KE-HOACH-KHOI-NGHIEP-DI-THI.md](./docs/01-KE-HOACH-KHOI-NGHIEP-DI-THI.md)** — Kế hoạch khởi nghiệp, mô hình doanh thu & tuân thủ pháp lý.
- 🏛️ **[docs/02-KIEN-TRUC-MVP-NEXTJS-NESTJS-MYSQL.md](./docs/02-KIEN-TRUC-MVP-NEXTJS-NESTJS-MYSQL.md)** — Thiết kế cơ sở dữ liệu MySQL & kiến trúc bảo mật kho tệp.

---

<div align="center">
  <sub>Phát triển với tư duy Clean Architecture &amp; Bảo vệ công bằng cho cộng đồng Sáng tạo Việt Nam · <strong>PactVault v6.0</strong></sub>
</div>
