# 🏗️ KIẾN TRÚC KỸ THUẬT HỆ THỐNG PACTVAULT (NEXT.JS + TAILWIND + NESTJS + MYSQL)

Tài liệu này đặc tả thiết kế kỹ thuật tổng thể của nền tảng PactVault: kiến trúc bảo mật kho tệp hai chiều, đồng bộ thời gian thực và cơ chế đối soát thanh toán VietQR tự động trong 3 giây.

---

## 1. Sơ Đồ Kiến Trúc Tổng Thể Hệ Thống

```mermaid
flowchart TB
    subgraph Client["Tầng Giao Diện (Next.js App Router + React + Tailwind CSS)"]
        UI_Free["Freelancer Workspace<br/>(Khởi tạo HĐ AI, Quản trị Phụ lục, Tải tệp)"]
        UI_Cust["Client Deal Room (/room/:code)<br/>(Ký thỏa thuận, Kiểm định 1:1, Quét VietQR)"]
    end

    subgraph Backend["Tầng Backend API & Real-time (NestJS + TypeScript)"]
        API["REST Controllers + JWT Guards"]
        WS["WebSocket Gateway (Socket.io)<br/>Room theo deal_slug"]
        AI_Svc["AI Service<br/>(Brief Extractor & Scope Guardrail)"]
        Media_Svc["Media Watermark Worker<br/>(Sharp cho Ảnh / FFmpeg cho Video)"]
        Pay_Svc["VietQR Webhook Service<br/>(SePay / PayOS Signature & Idempotency)"]
    end

    subgraph Data["Tầng Dữ Liệu & Lưu Trữ"]
        MySQL[("MySQL 8.0 Database<br/>(ACID Transactions)")]
        PublicBucket["Storage 1: Public Previews<br/>(Chỉ chứa file đã đốt cứng Watermark)"]
        PrivateVault["Storage 2: Private Vault<br/>(Chứa File Gốc - Chặn 100% Public Access)"]
    end

    subgraph External["Dịch Vụ Tích Hợp"]
        LLM["Gemini 2.5 Flash / OpenAI API<br/>(Structured JSON Output)"]
        BankGW["SePay / PayOS Webhook<br/>(Biến động TK Ngân hàng Freelancer)"]
    end

    UI_Free <-->|"HTTPS REST"| API
    UI_Cust <-->|"HTTPS REST"| API
    UI_Cust <-->|"WebSocket Real-time"| WS

    API --> AI_Svc --> LLM
    API --> Media_Svc
    Media_Svc -->|"Lưu bản mờ"| PublicBucket
    Media_Svc -->|"Cất bản gốc"| PrivateVault

    BankGW -->|"POST /api/webhooks/payment"| Pay_Svc
    Pay_Svc -->|"SELECT FOR UPDATE"| MySQL
    Pay_Svc -->|"Emit event: DEAL_UNLOCKED"| WS
    API <--> MySQL
    API -->|"Cấp Pre-signed URL 15 phút khi đã PAID"| PrivateVault
```

---

## 2. Cơ Chế Bảo Vệ Kho Tệp Gốc (Chống Truy Cập Trái Phép Qua DevTools) & Mở Khóa VietQR Trong 3 Giây

### 2.1. Kết xuất Burn-in Watermark ở tầng Máy chủ (Không sử dụng lớp phủ CSS)
Một rủi ro phổ biến ở các ứng dụng web cơ bản là trả tệp gốc xuống trình duyệt và chỉ che phủ bằng lớp CSS `<div class="watermark">`, khiến người dùng có thể can thiệp qua công cụ `DevTools -> Network` để lấy tệp chưa thanh toán.

**Kiến trúc bảo mật của `PactVault` xử lý triệt để tại Backend NestJS:**
1. Khi Freelancer tải tệp bàn giao lên NestJS:
   - **Bản gốc (`Original File`):** Được lưu trữ cô lập vào kho bảo mật `private-vault/` (nằm ngoài thư mục tĩnh công khai). **Không tồn tại bất kỳ URL công khai nào trỏ tới tệp gốc.**
   - **Bản xem trước (`Watermarked Preview`):**
     - **Nếu là Ảnh (`.jpg, .png, .webp`):** Sử dụng thư viện C++ `sharp` trên NestJS chuẩn hóa kích thước hiển thị và **đốt cứng (composite burn-in)** lưới dấu bảo vệ chéo góc (`"BẢN XEM TRƯỚC - PACTVAULT - CHƯA TẤT TOÁN"`) trực tiếp vào dữ liệu điểm ảnh -> Lưu sang `public-previews/`.
     - **Nếu là Video (`.mp4, .mov`):** Dùng `fluent-ffmpeg` hạ độ phân giải xuống `480p` kèm đóng watermark chữ mờ chạy giữa khung hình -> Lưu sang `public-previews/`.
     - **Nếu là File nén / Thiết kế gốc (`.psd, .ai, .zip, .fig`):** Freelancer tải kèm 1–3 ảnh chụp màn hình kết quả để hệ thống đốt watermark cho khách nghiệm thu, còn file `.zip/.psd` nằm khóa chặt trong `private-vault/`.
2. Chỉ khi `deals.payment_status = 'PAID'` (hoặc cột mốc tương ứng đã `PAID`), API `GET /api/public/deals/:slug/download/:fileId` mới sinh ra **One-time / Short-lived Signed Token (hết hạn sau 15 phút)** để stream file gốc từ `private-vault/` về máy khách.

### 2.2. Luồng Sequence Mở Khóa File Real-Time Trong 3 Giây Khi Quét VietQR

```mermaid
sequenceDiagram
    actor Customer as Khách Hàng (Điện thoại)
    participant NextJS as Trang Bàn Giao (Next.js)
    participant WS as NestJS WebSocket
    participant NestAPI as NestJS Payment Service
    participant DB as MySQL 8.0
    participant SePay as Ngân hàng / SePay (PayOS)

    Customer->>NextJS: Mở đường dẫn phòng giao dịch /room/928827
    NextJS->>WS: Kết nối Socket.io tham gia kênh phòng giao dịch
    NextJS-->>Customer: Hiển thị Bản xem trước (Burn-in Watermark) + Mã VietQR (Nội dung: PV928827)
    Customer->>SePay: Mở ứng dụng Ngân hàng quét VietQR thanh toán đúng giá trị hợp đồng
    SePay->>NestAPI: Gửi Webhook POST /api/webhooks/sepay (trong 1-2 giây)
    NestAPI->>NestAPI: Xác thực API Key / Chữ ký hợp lệ
    NestAPI->>DB: BEGIN TRANSACTION -> Kiểm tra chống trùng reference_code -> Đối chiếu số tiền thanh toán
    DB-->>NestAPI: Cập nhật trạng thái thanh toán 'PAID', lưu payment_transactions -> COMMIT
    NestAPI->>WS: Phát sự kiện "PAYMENT_CONFIRMED" tới phòng giao dịch
    WS-->>NextJS: Nhận tín hiệu thời gian thực + mã ký tải tệp
    NextJS-->>Customer: Mở khóa két bảo mật -> Hiển thị nút "Tải Tệp Gốc Chất Lượng Cao" tức thì!
```

---

## 3. Thiết Kế Cơ Sở Dữ Liệu MySQL 8.0 (Chuẩn Hóa & Sẵn Sàng Chạy Migration)

Dưới đây là toàn bộ cấu trúc bảng **MySQL 8.0** được thiết kế tối ưu cho **NestJS + TypeORM / Prisma**:

```sql
CREATE DATABASE IF NOT EXISTS keochuan_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE keochuan_ai;

-- 1. Bảng Người dùng (Freelancer / Studio)
CREATE TABLE users (
  id CHAR(36) PRIMARY KEY,                         -- UUID v4
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,                 -- NULL nếu đăng nhập Google OAuth
  full_name VARCHAR(120) NOT NULL,
  avatar_url VARCHAR(500) NULL,
  brand_name VARCHAR(120) NULL,                    -- Tên hiển thị trên trang bàn giao
  plan_tier ENUM('FREE', 'PRO', 'STUDIO') NOT NULL DEFAULT 'FREE',
  plan_expires_at DATETIME NULL,
  -- Cấu hình nhận tiền VietQR trực tiếp về tài khoản cá nhân của Freelancer
  bank_bin VARCHAR(20) NULL,                       -- Mã BIN ngân hàng (VD: 970422 cho MB Bank)
  bank_short_name VARCHAR(50) NULL,                -- MB, VCB, TCB, ACB...
  bank_account_no VARCHAR(50) NULL,
  bank_account_name VARCHAR(120) NULL,
  webhook_secret_token VARCHAR(191) NULL,          -- Token đối thực Webhook SePay/PayOS của user
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Bảng Hợp Đồng & Phòng Giao Dịch (Deals)
CREATE TABLE deals (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  public_slug VARCHAR(32) NOT NULL UNIQUE,         -- Định danh đường dẫn chia sẻ phòng giao dịch
  payment_code VARCHAR(20) NOT NULL UNIQUE,        -- Mã nội dung chuyển khoản định danh: VD "PV892041"
  title VARCHAR(255) NOT NULL,                     -- VD: "Dựng 3 video TikTok thời trang 60s"
  client_name VARCHAR(120) NOT NULL,
  client_contact VARCHAR(120) NULL,                -- Zalo / Email khách (tùy chọn)
  raw_brief_text TEXT NULL,                        -- Đoạn tin nhắn gốc freelancer dán vào
  deliverables_json JSON NOT NULL,                 -- Danh sách hạng mục bàn giao chuẩn hóa
  out_of_scope_json JSON NULL,                     -- Các hạng mục KHÔNG bao gồm để chắn trước
  max_free_revisions INT NOT NULL DEFAULT 2,       -- Số lần sửa miễn phí tối đa
  used_revisions INT NOT NULL DEFAULT 0,           -- Số lần khách đã yêu cầu sửa
  extra_revision_fee BIGINT NOT NULL DEFAULT 100000, -- Đơn giá mỗi lần sửa thêm (VNĐ)
  base_amount BIGINT NOT NULL,                     -- Giá gốc thỏa thuận (VNĐ)
  extra_amount BIGINT NOT NULL DEFAULT 0,          -- Tổng phụ phí phát sinh khách đã duyệt (VNĐ)
  deposit_amount BIGINT NOT NULL DEFAULT 0,        -- Số tiền cọc ban đầu (nếu có)
  paid_amount BIGINT NOT NULL DEFAULT 0,           -- Tổng tiền khách đã chuyển khoản thành công
  deadline_at DATETIME NULL,
  deal_status ENUM(
    'DRAFT',             -- Mới tạo nháp
    'WAITING_CONFIRM',   -- Đã gửi link chờ khách bấm xác nhận
    'IN_PROGRESS',       -- Khách đã ký xác nhận thỏa thuận, đang triển khai
    'DELIVERED_LOCKED',  -- Đã up file preview, chờ khách quét VietQR mở khóa
    'COMPLETED_UNLOCKED',-- Đã nhận đủ tiền & mở khóa file gốc
    'CANCELLED'
  ) NOT NULL DEFAULT 'DRAFT',
  client_confirmed_at DATETIME NULL,
  client_confirm_ip VARCHAR(64) NULL,              -- Lưu dấu vết xác nhận điện tử
  client_confirm_ua VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_deals_user_status (user_id, deal_status),
  CONSTRAINT fk_deals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Bảng Quản Trị Phạm Vi & Phụ Lục Phát Sinh (Giai đoạn 2: AI Đối Chiếu Phạm Vi)
CREATE TABLE scope_requests (
  id CHAR(36) PRIMARY KEY,
  deal_id CHAR(36) NOT NULL,
  client_message TEXT NOT NULL,                    -- Yêu cầu bổ sung/chỉnh sửa từ khách hàng
  ai_verdict ENUM('IN_SCOPE', 'REVISION_LIMIT_EXCEEDED', 'OUT_OF_SCOPE') NOT NULL,
  ai_reason VARCHAR(500) NOT NULL,                 -- Phân tích ngắn gọn căn cứ đối chiếu phạm vi
  suggested_fee BIGINT NOT NULL DEFAULT 0,         -- Phụ phí đề xuất (VNĐ)
  polite_reply_soft TEXT NOT NULL,                 -- Câu trả lời mẫu: Mềm mỏng thân tình
  polite_reply_pro TEXT NOT NULL,                  -- Câu trả lời mẫu: Lịch sự chuyên nghiệp
  addon_token VARCHAR(32) UNIQUE NULL,             -- Link riêng để khách bấm "Đồng ý làm thêm (+X đ)"
  addon_status ENUM('PENDING', 'APPROVED', 'DECLINED') NOT NULL DEFAULT 'PENDING',
  approved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_scope_deal (deal_id),
  CONSTRAINT fk_scope_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Bảng Tệp Bàn Giao & Kho Khóa Watermark (Bước 3)
CREATE TABLE deliverable_files (
  id CHAR(36) PRIMARY KEY,
  deal_id CHAR(36) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  file_kind ENUM('IMAGE', 'VIDEO', 'DOCUMENT', 'ARCHIVE') NOT NULL,
  preview_storage_url VARCHAR(500) NULL,           -- URL bản đã đốt cứng Watermark (cho khách xem)
  original_vault_key VARCHAR(500) NOT NULL,        -- Key nội bộ trong Private Vault (CẤM lộ ra API public)
  watermark_status ENUM('PROCESSING', 'READY', 'FAILED') NOT NULL DEFAULT 'PROCESSING',
  auto_delete_at DATETIME NOT NULL,                -- Tự động dọn file sau 14-30 ngày
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_files_deal (deal_id),
  CONSTRAINT fk_files_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Bảng Giao Dịch Thanh Toán VietQR (Chống trùng lặp Webhook 100%)
CREATE TABLE payment_transactions (
  id CHAR(36) PRIMARY KEY,
  deal_id CHAR(36) NOT NULL,
  gateway ENUM('SEPAY', 'PAYOS', 'MANUAL_DEMO') NOT NULL,
  gateway_tx_id VARCHAR(120) NOT NULL,             -- Mã tham chiếu ngân hàng / SePay ID
  amount BIGINT NOT NULL,
  transfer_content VARCHAR(255) NOT NULL,
  raw_webhook_json JSON NOT NULL,
  processed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gateway_tx (gateway, gateway_tx_id), -- Chống cộng tiền 2 lần khi webhook retry
  INDEX idx_tx_deal (deal_id),
  CONSTRAINT fk_tx_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;
```

---

## 4. Thiết Kế System Prompts Tiếng Việt Chuẩn Xác Cho 2 Động Cơ AI

### 4.1. AI Engine 1 — Trích xuất yêu cầu trao đổi thành Hợp đồng Điện tử (`POST /api/ai/extract-brief`)
- **Mục tiêu:** Trả về `JSON` nghiêm ngặt theo JSON Schema, không suy diễn sai lệch số liệu; các thông số chưa nêu rõ được thiết lập giá trị mặc định chuẩn của ngành dịch vụ sáng tạo để người dùng rà soát nhanh.
- **System Prompt chuẩn:**
  ```text
  Bạn là trợ lý nghiệp vụ chuyên chuẩn hóa hợp đồng dịch vụ cho Freelancer và Studio tại Việt Nam.
  Nhiệm vụ: Phân tích nội dung trao đổi yêu cầu giữa khách hàng và đơn vị thực hiện, trích xuất thành JSON chuẩn theo schema sau:
  {
    "title": "Tiêu đề ngắn gọn chuyên nghiệp của công việc",
    "client_name": "Tên khách hàng (nếu không rõ ghi 'Anh/Chị Khách hàng')",
    "deliverables": ["Danh sách từng đầu mục sản phẩm cụ thể, rõ số lượng và định dạng"],
    "out_of_scope": ["2-3 hạng mục dễ phát sinh hiểu nhầm KHÔNG bao gồm trong phạm vi báo giá này"],
    "base_amount": 500000,
    "deposit_amount": 0,
    "max_free_revisions": 2,
    "extra_revision_fee": 100000,
    "deadline_days": 3
  }
  Quy tắc bắt buộc:
  1. Quy đổi chính xác các cách ghi giá trị tiền tệ tiếng Việt ("500k", "1tr5", "2tr2") ra số nguyên VNĐ (500000, 1500000, 2200000).
  2. Văn phong lịch sự, rõ ràng, chuẩn mực chuyên nghiệp.
  3. Chỉ xuất JSON hợp lệ, không kèm giải thích ngoài JSON.
  ```

### 4.2. AI Engine 2 — Đối chiếu Phạm vi Cam kết & Khởi tạo Phụ lục (`POST /api/deals/:id/scope-check`)
- **System Prompt chuẩn:**
  ```text
  Bạn là trợ lý giao tiếp khéo léo bảo vệ quyền lợi cho Freelancer Việt Nam.
  Đầu vào gồm:
  1. Thỏa thuận gốc (JSON): Hạng mục bàn giao, các mục không bao gồm, số lần sửa tối đa (max_free_revisions), số lần đã sửa (used_revisions), phí sửa thêm (extra_revision_fee).
  2. Tin nhắn yêu cầu mới của khách hàng.

  Nhiệm vụ: Phân loại chính xác yêu cầu vào 1 trong 3 nhãn:
  - "IN_SCOPE": Sửa lỗi nhỏ thuộc phạm vi đã cam kết và còn lượt sửa miễn phí.
  - "REVISION_LIMIT_EXCEEDED": Sửa đúng hạng mục cũ nhưng ĐÃ VƯỢT QUÁ số lượt sửa miễn phí.
  - "OUT_OF_SCOPE": Yêu cầu làm thêm hạng mục mới / thay đổi lại toàn bộ kịch bản/bố cục ban đầu không có trong thỏa thuận gốc.

  Trả về JSON:
  {
    "ai_verdict": "OUT_OF_SCOPE",
    "ai_reason": "Giải thích ngắn gọn 1 câu cho Freelancer hiểu vì sao vượt phạm vi",
    "suggested_fee": 150000,
    "polite_reply_soft": "Tin nhắn gửi Zalo giọng lễ phép, tình cảm, khéo léo kiểu người Việt: ghi nhận ý tưởng hay của anh/chị, nhắc nhẹ thỏa thuận ban đầu một cách tinh tế để không mất lòng, và gửi kèm [LINK_XAC_NHAN_PHU_PHI] để anh/chị bấm duyệt trước khi em bắt tay làm ngay.",
    "polite_reply_pro": "Tin nhắn gửi khách doanh nghiệp/agency giọng chuyên nghiệp, rõ ràng tiến độ và chi phí bổ sung kèm [LINK_XAC_NHAN_PHU_PHI]."
  }
  ```

---

## 5. Thiết Kế REST API & WebSocket Endpoints (NestJS)

| Nhóm | Method & Endpoint | Mô tả chức năng |
| :--- | :--- | :--- |
| **Auth & Bank** | `POST /api/auth/register` / `login` | Đăng ký, đăng nhập JWT |
| | `PATCH /api/users/me/bank-config` | Cài đặt STK Ngân hàng nhận VietQR + liên kết SePay/PayOS |
| **Giai đoạn 1: Hợp Đồng** | `POST /api/ai/extract-brief` | Gửi nội dung yêu cầu -> Nhận JSON điền tự động lên biểu mẫu Hợp đồng điện tử |
| | `POST /api/rooms` | Lưu Phòng giao dịch vào MySQL & sinh `room_code` + `payment_code` |
| | `GET /api/public/rooms/:code` | *(Public)* Khách hàng truy cập phòng xem Hợp đồng điện tử & trạng thái bàn giao |
| | `POST /api/public/rooms/:code/sign` | *(Public)* Khách hàng ký xác nhận thỏa thuận (lưu vết thời gian, chuỗi băm `SHA-256`) |
| **Giai đoạn 2: Phụ Lục** | `POST /api/rooms/:id/scope-check` | Phân tích yêu cầu phát sinh -> Đối chiếu phạm vi & khởi tạo phiếu báo giá phụ lục |
| | `POST /api/public/addons/:token/approve` | *(Public)* Khách hàng phê duyệt phụ lục -> Tự động cộng `extra_amount` vào Hợp đồng `v2.0+` |
| **Giai đoạn 3: Két & VietQR** | `POST /api/rooms/:id/files` | Tải tệp sản phẩm -> Cô lập `Private Vault` & chạy `sharp` tạo bản xem trước gắn Watermark |
| | `GET /api/public/rooms/:code/vietqr` | *(Public)* Sinh mã VietQR chuẩn NAPAS khớp chính xác công nợ còn lại & mã `payment_code` |
| | `POST /api/webhooks/sepay` | Nhận webhook ngân hàng -> Kiểm tra chữ ký & chống trùng MySQL -> Mở khóa tệp -> Phát Socket.io |
| | `POST /api/rooms/:id/confirm-payment` | Chủ phòng xác nhận thanh toán trực tiếp trên Dashboard khi đối soát thủ công |
| | `GET /api/public/files/:fileId/download` | *(Guarded)* Kiểm tra `paid_amount >= total_due` & chữ ký `HMAC-SHA256` -> Truyền tải tệp gốc |

---

## 6. Cấu Trúc Thư Mục Dự Án Chuẩn (Monorepo Tại `d:\khoinghiepsinhvien`)

```text
d:\khoinghiepsinhvien\
├── docs\                                   # Bộ tài liệu Kế hoạch khởi nghiệp & Đặc tả kiến trúc
├── frontend\                               # Next.js 14 (App Router) + React + Tailwind CSS
│   ├── src\
│   │   ├── app\
│   │   │   ├── page.tsx                    # Trang chủ giới thiệu giải pháp & Demo trực quan
│   │   │   ├── login\ & register\          # Xác thực tài khoản & W3C Passkey
│   │   │   ├── dashboard\                  # Không gian quản trị của Freelancer / Studio
│   │   │   │   ├── deals\new\              # Giai đoạn 1: AI trích xuất Brief -> Hợp đồng điện tử
│   │   │   │   ├── deals\[id]\             # Quản trị Phòng + Phụ lục @bot + Kho tệp bàn giao
│   │   │   │   └── bank\                   # Cấu hình Hybrid VietQR & SePay Webhook
│   │   │   └── room\[code]\                # CỔNG PHÒNG GIAO DỊCH KHÁCH HÀNG (Tối ưu Mobile & Desktop)
│   │   ├── components\
│   │   │   ├── deal\                       # Biểu mẫu Hợp đồng SHA-256, Lưới Proofing & Studio 1:1
│   │   │   ├── chat\                       # Khung trao đổi trực tuyến & Trợ lý tự động @bot
│   │   │   ├── auth\                       # Xác thực W3C Face ID / Windows Hello độc lập từng phòng
│   │   │   └── landing\                    # Trình diễn song ngữ, Streaming Text & Phim Demo 1080p
│   │   └── lib\                            # API client, Singleton Socket.io, định dạng tiền tệ VNĐ
│   └── tailwind.config.ts
│
├── backend\                                # NestJS 10 + TypeScript + MySQL 8.0
│   ├── src\
│   │   ├── auth\                           # JWT Auth & W3C WebAuthn Passkey Module
│   │   ├── deals\                          # Quản lý Phòng giao dịch, Hợp đồng SHA-256 & @bot Triage
│   │   ├── ai\                             # Kết nối Google Gemini / Vercel AI SDK cô lập theo dealId
│   │   ├── files\                          # Private Vault, Sharp Burn-in Watermark, Soi nét 1:1 & Quét .ZIP
│   │   ├── payments\                       # Hybrid VietQR + Đối soát SePay ACID Transaction
│   │   └── realtime\                       # Socket.io WebSocket Gateway đồng bộ tức thì
└── README.md
```
