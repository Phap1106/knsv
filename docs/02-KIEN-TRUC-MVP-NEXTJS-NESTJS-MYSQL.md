# 🏗️ KIẾN TRÚC KỸ THUẬT MVP: KÈOCHUẨN AI (NEXT.JS + TAILWIND + NESTJS + MYSQL)

Tài liệu này đặc tả toàn bộ thiết kế kỹ thuật để xây dựng bản MVP chạy thật, an toàn bảo mật, chịu tải tốt và phục vụ mượt màn Live Demo 3 giây mở khóa VietQR.

---

## 1. Sơ Đồ Kiến Trúc Tổng Thể Hệ Thống

```mermaid
flowchart TB
    subgraph Client["Tầng Giao Diện (Next.js App Router + React + Tailwind CSS)"]
        UI_Free["Freelancer Dashboard<br/>(Tạo Kèo AI, Soạn Đỡ Lời, Upload File)"]
        UI_Cust["Public Client Portal (/d/:slug)<br/>(Xác nhận Kèo, Xem Preview, Quét VietQR)"]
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

## 2. Cơ Chế Chống F12 Lấy Trộm File & Mở Khóa VietQR Trong 3 Giây

### 2.1. Tuyệt đối không dùng CSS phủ Watermark (Chống F12 DevTools 100%)
Nhiều sinh viên mắc lỗi: gửi ảnh/video gốc xuống trình duyệt rồi dùng thẻ `<div class="watermark">` đè lên bằng CSS. Khách hàng chỉ cần bấm `F12 -> Delete element` hoặc vào tab `Network` là tải được file gốc miễn phí!

**Kiến trúc chuẩn của `KèoChuẩn AI` xử lý triệt để ở Backend NestJS:**
1. Khi Freelancer upload file lên NestJS:
   - **Bản gốc (`Original File`):** Được lưu ngay vào kho kín `private-vault/` (trên ổ cứng ngoài thư mục public hoặc bucket Cloudflare R2 Private). **Không tồn tại bất kỳ URL công khai nào trỏ tới file này.**
   - **Bản xem trước (`Watermarked Preview`):**
     - **Nếu là Ảnh (`.jpg, .png, .webp`):** Dùng thư viện `sharp` trên NestJS nén kích thước chiều ngang tối đa `1080px` và **đốt cứng (composite burn-in)** lưới chữ chìm lặp lại chéo góc (`"BẢN XEM TRƯỚC - KÈOCHUẨN AI - CHƯA THANH TOÁN"`) trực tiếp vào từng pixel ảnh -> Lưu sang `public-previews/`.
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

    Customer->>NextJS: Mở link bàn giao /d/keo-abc123
    NextJS->>WS: Kết nối Socket.io join room "deal:keo-abc123"
    NextJS-->>Customer: Hiển thị File Preview (đã đốt Watermark) + Mã VietQR (Nội dung: KC88291)
    Customer->>SePay: Mở App Ngân hàng quét VietQR chuyển đúng số tiền (VD: 500.000đ, ND: KC88291)
    SePay->>NestAPI: Bắn Webhook POST /api/webhooks/sepay (trong 1-2 giây)
    NestAPI->>NestAPI: Kiểm tra API Key / Signature hợp lệ
    NestAPI->>DB: BEGIN TRANSACTION -> Check trùng reference_code -> Kiểm tra số tiền >= số tiền cần thu
    DB-->>NestAPI: Cập nhật deals.payment_status = 'PAID', lưu payment_transactions -> COMMIT
    NestAPI->>WS: Emit sự kiện "PAYMENT_CONFIRMED" tới room "deal:keo-abc123"
    WS-->>NextJS: Nhận tín hiệu real-time + unlock_token
    NextJS-->>Customer: Hiệu ứng pháo giấy mở ổ khóa -> Hiện nút "Tải File Gốc Nét Căng" ngay lập tức!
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

-- 2. Bảng Thẻ Chốt Kèo (Deals)
CREATE TABLE deals (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  public_slug VARCHAR(32) NOT NULL UNIQUE,         -- VD: "keo-8f92a1" dùng cho URL gửi Zalo
  payment_code VARCHAR(20) NOT NULL UNIQUE,        -- Mã nội dung CK duy nhất: VD "KC892041"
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
    'IN_PROGRESS',       -- Khách đã xác nhận kèo, đang làm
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

-- 3. Bảng Kiểm Tra Phạm Vi & Phụ Lục Làm Thêm (Bước 2: AI Đỡ Lời Chống Sửa Chùa)
CREATE TABLE scope_requests (
  id CHAR(36) PRIMARY KEY,
  deal_id CHAR(36) NOT NULL,
  client_message TEXT NOT NULL,                    -- Tin nhắn khách đòi sửa/thêm việc
  ai_verdict ENUM('IN_SCOPE', 'REVISION_LIMIT_EXCEEDED', 'OUT_OF_SCOPE') NOT NULL,
  ai_reason VARCHAR(500) NOT NULL,                 -- Giải thích ngắn gọn vì sao vượt kèo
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

### 4.1. AI Engine 1 — Bóc tách đoạn chat thành Thẻ Chốt Kèo (`POST /api/ai/extract-deal`)
- **Mục tiêu:** Trả về `JSON` nghiêm ngặt theo JSON Schema, không bịa số liệu, chỗ nào khách chưa nói rõ thì đặt giá trị mặc định hợp lý của ngành sáng tạo Việt Nam để freelancer chỉnh nhẹ 1 chạm.
- **System Prompt chuẩn:**
  ```text
  Bạn là trợ lý nghiệp vụ chuyên tóm tắt thỏa thuận công việc cho Freelancer tại Việt Nam.
  Nhiệm vụ: Đọc đoạn tin nhắn trao đổi thô giữa khách hàng và người làm, trích xuất thành JSON chuẩn theo schema sau:
  {
    "title": "Tiêu đề ngắn gọn chuyên nghiệp của công việc",
    "client_name": "Tên khách hàng (nếu không rõ ghi 'Anh/Chị Khách hàng')",
    "deliverables": ["Danh sách từng đầu mục sản phẩm cụ thể, rõ số lượng và định dạng"],
    "out_of_scope": ["2-3 hạng mục dễ bị hiểu lầm KHÔNG bao gồm trong giá này (ví dụ: không giao file project gốc .PSD/.PRPROJ, không bao gồm chạy quảng cáo...)"],
    "base_amount": 500000,
    "deposit_amount": 0,
    "max_free_revisions": 2,
    "extra_revision_fee": 100000,
    "deadline_days": 3
  }
  Quy tắc bắt buộc:
  1. Quy đổi mọi cách viết tiền tiếng Việt ("500k", "1 củ rưỡi", "2tr2") ra số nguyên VNĐ chính xác (500000, 1500000, 2200000).
  2. Văn phong lịch sự, rõ ràng, súc tích, không dùng từ ngữ pháp lý nặng nề.
  3. Chỉ xuất JSON hợp lệ, không kèm giải thích ngoài JSON.
  ```

### 4.2. AI Engine 2 — Đối chiếu Scope Creep & Soạn tin nhắn đỡ lời văn hóa Việt (`POST /api/ai/check-scope`)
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
| **Bước 1: Chốt Kèo** | `POST /api/ai/extract-deal` | Gửi tin nhắn thô -> Nhận JSON điền tự động lên Form Thẻ Chốt Kèo |
| | `POST /api/deals` | Lưu Thẻ Chốt Kèo vào MySQL & sinh `public_slug` + `payment_code` |
| | `GET /api/public/deals/:slug` | *(Public)* Khách mở link Zalo xem Thẻ Chốt Kèo & trạng thái bàn giao |
| | `POST /api/public/deals/:slug/confirm` | *(Public)* Khách bấm nút "Xác nhận Thỏa thuận" (ghi nhận timestamp, IP) |
| **Bước 2: Đỡ Lời** | `POST /api/deals/:id/scope-check` | Dán tin nhắn khách -> AI phân tích vượt rào & sinh 2 mẫu trả lời + link phụ phí |
| | `POST /api/public/addons/:token/approve` | *(Public)* Khách bấm duyệt gói sửa thêm -> Tự động cộng `extra_amount` vào Kèo |
| **Bước 3: Giao File & VietQR** | `POST /api/deals/:id/files` | Upload sản phẩm -> Tách lưu `Private Vault` & chạy `sharp`/`ffmpeg` tạo bản Preview có Watermark |
| | `GET /api/public/deals/:slug/vietqr` | *(Public)* Sinh URL ảnh mã VietQR chuẩn NAPAS khớp chính xác số tiền còn thiếu & nội dung `payment_code` |
| | `POST /api/webhooks/sepay` *(và `/payos`)* | Nhận webhook tiền vào -> Check chữ ký & chống trùng MySQL -> Mở khóa Deal -> Bắn Socket.io `PAYMENT_CONFIRMED` |
| | `POST /api/deals/:id/simulate-payment` | *(Chế độ dự phòng an toàn khi Demo sân khấu nếu mạng ngân hàng lag)* Chủ tài khoản bấm xác nhận đã nhận tiền để kích hoạt hiệu ứng mở khóa ngay |
| | `GET /api/public/deals/:slug/download/:fileId` | *(Public - Guarded)* Kiểm tra `paid_amount >= total_due` trong MySQL -> Trả về Pre-signed Stream tải file gốc nét căng |

---

## 6. Cấu Trúc Thư Mục Dự Án Chuẩn (Monorepo Tại `d:\khoinghiepsinhvien`)

```text
d:\khoinghiepsinhvien\
├── docs\                                   # Bộ tài liệu Kế hoạch đi thi & Kiến trúc MVP
├── frontend\                               # Next.js 15 (App Router) + React + Tailwind CSS
│   ├── src\
│   │   ├── app\
│   │   │   ├── (marketing)\                # Landing page giới thiệu 3 bước ăn tiền
│   │   │   ├── (auth)\                     # Đăng nhập / Đăng ký
│   │   │   ├── dashboard\                  # Khu vực của Freelancer
│   │   │   │   ├── deals\new\              # Bước 1: Dán chat -> Split-screen Thẻ Chốt Kèo
│   │   │   │   ├── deals\[id]\             # Quản lý Kèo + Bước 2 (AI Đỡ Lời) + Bước 3 (Upload File)
│   │   │   │   └── settings\bank\          # Cấu hình Ngân hàng VietQR
│   │   │   └── d\[slug]\                   # TRANG PUBLIC CHO KHÁCH HÀNG (Mobile-first cực đẹp!)
│   │   ├── components\
│   │   │   ├── ui\                         # Bộ component shadcn/ui + Tailwind
│   │   │   ├── deal-card\                  # Giao diện Thẻ Chốt Kèo (clone & tối ưu từ Invoify)
│   │   │   ├── scope-guard\                # Giao diện AI Đỡ Lời & Copy 1 chạm gửi Zalo
│   │   │   ├── file-vault\                 # Kéo thả upload & Khung xem trước Watermark
│   │   │   └── vietqr-unlock\              # Khung VietQR lắng nghe Socket.io + Pháo giấy mở khóa
│   │   └── lib\                            # API client, Socket.io hook, định dạng tiền VNĐ
│   └── tailwind.config.ts
│
├── backend\                                # NestJS + TypeScript + MySQL
│   ├── src\
│   │   ├── auth\                           # JWT Auth Module
│   │   ├── users\                          # Quản lý User & Cấu hình VietQR
│   │   ├── deals\                          # CRUD Thẻ Chốt Kèo & Public Slug Portal
│   │   ├── ai\                             # Kết nối LLM Structured Output (Bước 1 & Bước 2)
│   │   ├── files\                          # Upload, Private Vault & Sharp/FFmpeg Watermark Service
│   │   ├── payments\                       # VietQR Generator + SePay/PayOS Webhook + MySQL Transaction
│   │   └── realtime\                       # Socket.io WebSocket Gateway mở khóa 3 giây
│   └── docker-compose.yml                  # Khởi chạy nhanh MySQL 8.0 + Redis local chỉ bằng 1 lệnh
└── README.md
```
