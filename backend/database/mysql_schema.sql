CREATE DATABASE IF NOT EXISTS keochuan_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE keochuan_ai;

-- 1. Bảng Tài khoản Người dùng, Chế độ QR Kép (Hybrid QR) & Điểm Uy Tín Thực Thi
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(36) PRIMARY KEY,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  brand_name VARCHAR(120) NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'USER',
  account_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  session_version INT NOT NULL DEFAULT 1,
  plan_tier VARCHAR(20) NOT NULL DEFAULT 'FREE',
  plan_source VARCHAR(24) NOT NULL DEFAULT 'DEFAULT',
  plan_grant_note VARCHAR(255) NULL,
  plan_expires_at DATETIME NULL,
  free_rooms_limit INT NOT NULL DEFAULT 2,
  rooms_created_count INT NOT NULL DEFAULT 0,
  free_ai_limit INT NOT NULL DEFAULT 5,
  ai_calls_used_count INT NOT NULL DEFAULT 0,
  bank_bin VARCHAR(20) NULL,
  bank_short_name VARCHAR(50) NULL,
  bank_account_no VARCHAR(50) NULL,
  bank_account_name VARCHAR(120) NULL,
  payment_qr_mode VARCHAR(24) NOT NULL DEFAULT 'DYNAMIC_VIETQR',
  custom_qr_file_name VARCHAR(255) NULL,
  payment_note VARCHAR(255) NULL,
  completed_deals_count INT NOT NULL DEFAULT 0,
  open_disputes_count INT NOT NULL DEFAULT 0,
  rating_avg DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  rating_count INT NOT NULL DEFAULT 0,
  sla_late_confirm_count INT NOT NULL DEFAULT 0,
  user_webhook_key VARCHAR(64) NOT NULL UNIQUE,
  sepay_api_token VARCHAR(191) NULL,
  referral_code VARCHAR(24) NULL UNIQUE,
  referred_by_user_id VARCHAR(36) NULL,
  signup_ip VARCHAR(64) NULL,
  commission_balance INT NOT NULL DEFAULT 0,
  total_commission_earned INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Bảng Đơn nâng cấp Gói trả phí (PRO / STUDIO) qua SePay VietQR
CREATE TABLE IF NOT EXISTS subscription_orders (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  target_plan VARCHAR(20) NOT NULL,
  upgrade_code VARCHAR(24) NOT NULL UNIQUE,
  amount INT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  order_source VARCHAR(24) NOT NULL DEFAULT 'SEPAY',
  is_revenue_counted TINYINT(1) NOT NULL DEFAULT 1,
  admin_note VARCHAR(255) NULL,
  gateway_tx_id VARCHAR(120) NULL,
  expires_at DATETIME NULL,
  paid_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sub_user (user_id, status),
  CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Bảng Phòng Giao Dịch (Deals) có giới hạn max_participants, version SHA-256 & Cổng nghiệm thu Preview
CREATE TABLE IF NOT EXISTS deals (
  id VARCHAR(36) PRIMARY KEY,
  user_id VARCHAR(36) NOT NULL,
  room_code VARCHAR(16) NOT NULL UNIQUE,
  room_pin_hash VARCHAR(255) NOT NULL,
  room_pin_cipher VARCHAR(255) NOT NULL,
  invite_token VARCHAR(64) NOT NULL UNIQUE,
  max_participants INT NOT NULL DEFAULT 2,
  public_slug VARCHAR(32) NOT NULL UNIQUE,
  payment_code VARCHAR(24) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  client_name VARCHAR(120) NOT NULL,
  client_contact VARCHAR(120) NULL,
  raw_brief_text TEXT NULL,
  deliverables_json TEXT NOT NULL,
  out_of_scope_json TEXT NULL,
  max_free_revisions INT NOT NULL DEFAULT 2,
  used_revisions INT NOT NULL DEFAULT 0,
  extra_revision_fee INT NOT NULL DEFAULT 100000,
  base_amount INT NOT NULL,
  extra_amount INT NOT NULL DEFAULT 0,
  deposit_amount INT NOT NULL DEFAULT 0,
  paid_amount INT NOT NULL DEFAULT 0,
  deadline_days INT NOT NULL DEFAULT 3,
  deal_status VARCHAR(32) NOT NULL DEFAULT 'WAITING_CONFIRM',
  agreement_version INT NOT NULL DEFAULT 1,
  agreement_hash VARCHAR(64) NULL,
  client_confirmed_at DATETIME NULL,
  client_confirm_ip VARCHAR(64) NULL,
  client_confirm_ua VARCHAR(255) NULL,
  preview_accepted_at DATETIME NULL,
  client_transfer_notified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_deals_user_status (user_id, deal_status),
  CONSTRAINT fk_deals_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Bảng Người Tham Gia Phòng (Chống spam vượt quá max_participants)
CREATE TABLE IF NOT EXISTS room_participants (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  participant_key VARCHAR(64) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  ip_address VARCHAR(64) NULL,
  user_agent VARCHAR(255) NULL,
  is_blocked TINYINT(1) NOT NULL DEFAULT 0,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_deal_participant (deal_id, participant_key),
  INDEX idx_part_deal (deal_id),
  CONSTRAINT fk_part_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. Bảng Tin Nhắn Hội Thoại Trực Tiếp Trong Phòng
CREATE TABLE IF NOT EXISTS room_messages (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  sender_role VARCHAR(24) NOT NULL,
  sender_name VARCHAR(120) NOT NULL,
  message_type VARCHAR(24) NOT NULL DEFAULT 'TEXT',
  content TEXT NOT NULL,
  addon_scope_request_id VARCHAR(36) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_msg_deal_time (deal_id, created_at),
  CONSTRAINT fk_msg_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Bảng Phiếu Điều Chỉnh Hai Chiều & Phụ Lục Phát Sinh (AI Bán Thủ Công + Thủ Công 100%)
CREATE TABLE IF NOT EXISTS scope_requests (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  created_by_role VARCHAR(16) NOT NULL DEFAULT 'OWNER',
  creation_mode VARCHAR(20) NOT NULL DEFAULT 'AI_ASSISTED',
  client_message TEXT NOT NULL,
  ai_verdict VARCHAR(32) NOT NULL,
  ai_reason TEXT NOT NULL,
  requested_item_summary VARCHAR(255) NULL,
  added_deliverable VARCHAR(300) NULL,
  suggested_fee INT NOT NULL DEFAULT 0,
  added_deadline_days INT NOT NULL DEFAULT 0,
  added_free_revisions INT NOT NULL DEFAULT 0,
  polite_reply_soft TEXT NOT NULL,
  polite_reply_pro TEXT NOT NULL,
  addon_token VARCHAR(32) UNIQUE NULL,
  addon_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  approved_contract_version INT NULL,
  approved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_scope_deal (deal_id),
  CONSTRAINT fk_scope_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Bảng Tệp Bàn Giao, Mẫu Soi Gốc 1:1 & Kiểm Định Ruột Tệp
CREATE TABLE IF NOT EXISTS deliverable_files (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size_bytes INT NOT NULL,
  file_kind VARCHAR(24) NOT NULL,
  preview_file_name VARCHAR(255) NOT NULL,
  crop_sample_file_name VARCHAR(255) NULL,
  original_vault_key VARCHAR(255) NOT NULL,
  sha256_hash VARCHAR(64) NOT NULL,
  technical_meta_json TEXT NULL,
  watermark_status VARCHAR(20) NOT NULL DEFAULT 'READY',
  auto_delete_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_files_deal (deal_id),
  CONSTRAINT fk_files_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Bảng Biên Lai Giao Dịch Thanh Toán SePay VietQR
CREATE TABLE IF NOT EXISTS payment_transactions (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  gateway VARCHAR(24) NOT NULL,
  gateway_tx_id VARCHAR(120) NOT NULL,
  amount INT NOT NULL,
  transfer_content VARCHAR(255) NOT NULL,
  bank_brand VARCHAR(50) NULL,
  raw_webhook_json TEXT NOT NULL,
  processed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_gateway_tx (gateway, gateway_tx_id),
  INDEX idx_tx_deal (deal_id),
  CONSTRAINT fk_tx_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Bảng Yêu Cầu Sửa Lỗi Sai Cam Kết & Khiếu Nại Bảo Vệ Khách Hàng
CREATE TABLE IF NOT EXISTS deal_disputes (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  reporter_name VARCHAR(120) NOT NULL,
  issue_type VARCHAR(32) NOT NULL,
  reason_text TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN',
  resolution_note TEXT NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_dispute_deal (deal_id, status),
  CONSTRAINT fk_dispute_deal FOREIGN KEY (deal_id) REFERENCES deals(id) ON DELETE CASCADE
) ENGINE=InnoDB;


-- 10. Bảng Đăng Ký Nhận Thông Báo @bot Trực Tiếp Trên Web/App & Điện Thoại (Web Push VAPID & In-App Bell Popup)
CREATE TABLE IF NOT EXISTS notification_subscriptions (
  id VARCHAR(36) PRIMARY KEY,
  target_role VARCHAR(16) NOT NULL,
  channel_type VARCHAR(20) NOT NULL,
  user_id VARCHAR(36) NULL,
  deal_id VARCHAR(36) NULL,
  participant_key VARCHAR(64) NULL,
  push_endpoint TEXT NULL,
  push_p256dh VARCHAR(255) NULL,
  push_auth VARCHAR(120) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_notified_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id, is_active),
  INDEX idx_notif_deal_part (deal_id, target_role, is_active)
) ENGINE=InnoDB;

-- 11. Bảng Đối Soát Thanh Toán < 15 Phút, Kiểm Định Biên Lai AI & Chế Tài SLA
CREATE TABLE IF NOT EXISTS payment_claims (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL,
  participant_key VARCHAR(64) NOT NULL,
  reporter_name VARCHAR(120) NOT NULL,
  claimed_amount INT NOT NULL,
  bank_ref_code VARCHAR(80) NULL,
  sender_bank_name VARCHAR(80) NULL,
  transfer_note_raw VARCHAR(255) NULL,
  receipt_file_name VARCHAR(255) NULL,
  receipt_sha256 VARCHAR(64) NULL,
  forensic_verdict VARCHAR(36) NOT NULL DEFAULT 'CLEAN_OR_NONE',
  forensic_summary TEXT NULL,
  reconciliation_status VARCHAR(36) NOT NULL DEFAULT 'POLLING',
  poll_attempts INT NOT NULL DEFAULT 0,
  next_poll_at DATETIME NULL,
  sla_deadline_at DATETIME NOT NULL,
  sla_penalty_applied TINYINT(1) NOT NULL DEFAULT 0,
  matched_gateway_tx_id VARCHAR(120) NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_claim_deal_status (deal_id, reconciliation_status),
  INDEX idx_claim_receipt_hash (receipt_sha256)
) ENGINE=InnoDB;

-- 12. Bảng Đánh Giá 1-5 Sao Chuẩn Shopee/Grab Sau Khi Hoàn Tất Đơn Hàng
CREATE TABLE IF NOT EXISTS deal_reviews (
  id VARCHAR(36) PRIMARY KEY,
  deal_id VARCHAR(36) NOT NULL UNIQUE,
  room_code VARCHAR(16) NOT NULL,
  freelancer_user_id VARCHAR(36) NOT NULL,
  participant_key VARCHAR(64) NOT NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  star_rating INT NOT NULL,
  quick_tags_json TEXT NULL,
  comment_text TEXT NOT NULL,
  image_urls_json TEXT NULL,
  verified_on_time TINYINT(1) NOT NULL DEFAULT 1,
  verified_completed_deliverables TINYINT(1) NOT NULL DEFAULT 1,
  owner_reply_text TEXT NULL,
  review_status VARCHAR(36) NOT NULL DEFAULT 'PUBLISHED',
  system_verification_note VARCHAR(500) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_reviews_freelancer (freelancer_user_id, review_status)
) ENGINE=InnoDB;

-- 13. Bảng Kháng Cáo Đánh Giá & Phiên Chatbot Trọng Tài @bot AI Trung Thực
CREATE TABLE IF NOT EXISTS review_appeals (
  id VARCHAR(36) PRIMARY KEY,
  review_id VARCHAR(36) NOT NULL UNIQUE,
  deal_id VARCHAR(36) NOT NULL,
  freelancer_user_id VARCHAR(36) NOT NULL,
  appeal_reason TEXT NOT NULL,
  chat_transcript_json TEXT NOT NULL,
  immutable_facts_json TEXT NOT NULL,
  arbitration_status VARCHAR(32) NOT NULL DEFAULT 'CHATTING',
  bot_verdict_summary TEXT NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_appeals_freelancer (freelancer_user_id, arbitration_status)
) ENGINE=InnoDB;
