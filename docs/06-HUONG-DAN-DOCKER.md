# 🐳 Hướng Dẫn Đóng Gói & Triển Khai PactVault v6.0 Bằng Docker

Tài liệu này hướng dẫn Ban Giám Khảo, người dùng và lập trình viên khởi chạy trọn bộ **PactVault v6.0 (`MySQL 8.0` + `NestJS Backend` + `Next.js 14 Frontend`)** chỉ bằng **1 câu lệnh**, kèm cơ chế **giới hạn tài nguyên chặt chẽ (RAM, CPU, PID, Node Heap, Log Rotation)** giúp máy không bị tràn bộ nhớ (OOM) ngay cả trên laptop `4 GB RAM`.

---

## 1. Kiến Trúc Container & Giới Hạn Tài Nguyên

```mermaid
flowchart LR
  User["Trình duyệt người dùng"] -->|"http://localhost:3000"| FE["pactvault_frontend\nNext.js 14 Standalone\nRAM ≤ 384 MB · Heap ≤ 256 MB"]
  User -->|"http://localhost:4000"| BE["pactvault_backend\nNestJS 10 + Sharp\nRAM ≤ 512 MB · Heap ≤ 384 MB"]
  FE -->|"API / WebSocket"| BE
  BE -->|"mysql:3306 (nội bộ)"| DB[("pactvault_mysql\nMySQL 8.0\nRAM ≤ 768 MB · InnoDB Pool 192 MB")]
  BE --- VS[("Volume: backend_storage\n/app/storage")]
  DB --- VD[("Volume: mysql_data\n/var/lib/mysql")]
```

| Service | Container | Base Image | Port Host | RAM Limit (`mem_limit`) | RAM Swap | CPU Limit | PID Limit | Giới hạn nội bộ (chống OOM) |
| :--- | :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **`mysql`** | `pactvault_mysql` | `mysql:8.0` | `127.0.0.1:3306` | **`768m`** | `768m` | `1.0` | `256` | `--innodb-buffer-pool-size=192M`, `--max-connections=80`, `--performance-schema=OFF` |
| **`backend`** | `pactvault_backend` | `node:20-bookworm-slim` | `4000` | **`512m`** | `512m` | `1.0` | `200` | `NODE_OPTIONS=--max-old-space-size=384`, non-root `pactvault`, `no-new-privileges` |
| **`frontend`** | `pactvault_frontend` | `node:20-alpine` (standalone) | `3000` | **`384m`** | `384m` | `0.75` | `150` | `NODE_OPTIONS=--max-old-space-size=256`, non-root `nextjs`, `no-new-privileges` |
| **Tổng trần** | **3 containers** | — | — | **`1,664 MB` (~1.6 GB)** | — | `2.75` | — | **Log rotation:** `json-file` tối đa `10m × 3` file/container (không tràn ổ đĩa) |

> [!TIP]
> **Vì sao cần đặt `NODE_OPTIONS=--max-old-space-size` thấp hơn `mem_limit`?**
> Trong Docker, nếu không giới hạn heap V8, Node.js có thể cấp phát bộ nhớ vượt quá trần container và bị Linux kernel giết đột ngột (`Exit Code 137 / OOMKilled`). Cấu hình hiện tại chừa khoảng **128 MB đệm an toàn** cho libvips (`Sharp`), buffers và OS overhead bên trong container.

---

## 2. Yêu Cầu Cài Đặt

- **Docker Desktop** (Windows/macOS) hoặc **Docker Engine `24+` + Compose v2** (Linux)
- Dung lượng RAM trống khuyến nghị tối thiểu: **`2.0 GB`**
- Ổ đĩa trống: **`~3.0 GB`** cho images, volumes & cache build

Kiểm tra nhanh:
```bash
docker --version
docker compose version
```

---

## 3. Khởi Chạy Trọn Bộ Chỉ Với 1 Lệnh (Dành Cho Giám Khảo & Người Dùng)

### Cách nhanh nhất (dùng cấu hình mặc định an toàn)
```bash
docker compose up -d --build
```
Docker Compose sẽ tự động thực hiện đúng thứ tự:
1. Khởi động `mysql` và tự nạp lược đồ `backend/database/mysql_schema.sql`.
2. Đợi `mysql` đạt trạng thái `healthy` → build & khởi động `backend` (`:4000`).
3. Đợi `backend` (`/api/health`) đạt trạng thái `healthy` → build & khởi động `frontend` (`:3000`).

### Cách tùy chỉnh đầy đủ (bật Google Gemini `@bot`, SePay Webhook, mật khẩu riêng)
```bash
# Sao chép file mẫu cấu hình Docker
cp .env.docker.example .env

# Chỉnh sửa GEMINI_API_KEY, JWT_SECRET, SEPAY_WEBHOOK_TOKEN... nếu cần
# Sau đó khởi chạy:
docker compose up -d --build
```

Sau khi chạy xong (~1–2 phút ở lần build đầu tiên), truy cập:
- **Trang chủ & Demo:** `http://localhost:3000`
- **Dashboard Freelancer:** `http://localhost:3000/dashboard`
- **Cổng Khách Hàng (mã phòng 6 số + PIN):** `http://localhost:3000/room`
- **Healthcheck Backend:** `http://localhost:4000/api/health`

---

## 4. Chế Độ Lai (Chạy Riêng MySQL Trong Docker — Hot Reload Local)

Phù hợp cho developer muốn sửa code Next.js / NestJS trực tiếp trên máy với hot reload và chỉ chạy MySQL 8.0 siêu nhẹ (`512 MB RAM` limit) trong Docker:

```bash
# Dùng cấu hình override gọn nhẹ (InnoDB pool 128M, RAM ≤ 512m)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d mysql

# Sau đó chạy Backend & Frontend local như hướng dẫn README.md
cd backend && npm run start:dev
cd frontend && npm run dev
```

---

## 5. Tùy Chỉnh Giới Hạn Bộ Nhớ Theo Cấu Hình Máy

Bạn có thể chỉnh trực tiếp trong file `.env` ở gốc dự án mà không cần sửa `docker-compose.yml`:

| Cấu hình máy | `MYSQL_MEM_LIMIT` / `INNODB_POOL` | `BACKEND_MEM_LIMIT` / `HEAP` | `FRONTEND_MEM_LIMIT` / `HEAP` | Tổng trần RAM |
| :--- | :---: | :---: | :---: | :---: |
| **Tiêu chuẩn (Mặc định — Laptop 4–8 GB)** | `768m` / `192M` | `512m` / `384` | `384m` / `256` | `~1.6 GB` |
| **Máy khỏe / VPS (8–16 GB)** | `1536m` / `512M` | `1024m` / `768` | `512m` / `384` | `~3.0 GB` |

Sau khi sửa `.env`, áp dụng lại bằng:
```bash
docker compose up -d
```

> [!NOTE]
> **Lưu ý riêng cho Windows (WSL2):** Docker Desktop trên Windows mặc định có thể dùng tới 50% RAM máy. Bạn có thể giới hạn thêm trong `C:\Users\<TenBan>\.wslconfig`:
> ```ini
> [wsl2]
> memory=3GB
> processors=2
> swap=1GB
> ```
> Sau đó chạy `wsl --shutdown` và mở lại Docker Desktop.

---

## 6. Các Lệnh Quản Trị Thường Dùng

```bash
# Xem trạng thái sức khỏe (healthy / starting) của các container
docker compose ps

# Theo dõi mức RAM / CPU thực tế theo thời gian thực
docker stats

# Xem log trực tiếp (giới hạn 100 dòng cuối)
docker compose logs -f --tail=100

# Rebuild riêng 1 service sau khi sửa code
docker compose up -d --build backend
docker compose up -d --build frontend

# Dừng hệ thống (GIỮ NGUYÊN dữ liệu MySQL & file két vault)
docker compose down

# Dừng và XÓA SẠCH toàn bộ dữ liệu volumes (chỉ dùng khi muốn reset trắng)
docker compose down -v
```

### Sao lưu & khôi phục dữ liệu
```bash
# Sao lưu database MySQL
docker exec pactvault_mysql mysqldump -u root -prootpassword keochuan_ai > backup_pactvault.sql

# Khôi phục database MySQL
docker exec -i pactvault_mysql mysql -u root -prootpassword keochuan_ai < backup_pactvault.sql
```

---

## 7. Xử Lý Sự Cố Thường Gặp (Troubleshooting)

1. **Lỗi trùng cổng `3000`, `4000` hoặc `3306` (`address already in use`):**
   - Tắt tiến trình cũ (VD: XAMPP MySQL hoặc `npm run dev` đang chạy), hoặc đổi cổng host trong `.env` (`MYSQL_PORT=3307`, `BACKEND_PORT=4001`, `FRONTEND_PORT=3001`).
2. **Container bị dừng với mã `137` (`OOMKilled`):**
   - Chạy `docker stats` để kiểm tra service chạm trần, sau đó tăng biến `*_MEM_LIMIT` và `*_NODE_HEAP_MB` tương ứng trong `.env` (xem mục 5).
3. **Frontend gọi sai địa chỉ Backend khi triển khai lên domain thật:**
   - Vì `NEXT_PUBLIC_API_URL` được gắn lúc build Next.js, hãy đặt giá trị mới trong `.env` rồi rebuild:
     ```bash
     docker compose build --no-cache frontend && docker compose up -d frontend
     ```
4. **Cảnh báo `GEMINI_API_KEY` chưa cấu hình:**
   - Hệ thống vẫn khởi động và chạy đầy đủ luồng tạo phòng, hợp đồng SHA-256, watermark, kính lúp `1:1`, kiểm tra `.ZIP` và VietQR. Điền `GEMINI_API_KEY` vào `.env` rồi chạy `docker compose up -d backend` để kích hoạt đầy đủ AI bóc tách & trợ lý `@bot`.
5. **Làm sạch cache build Docker để giải phóng ổ đĩa:**
   ```bash
   docker builder prune -f
   ```

---

## 8. Danh Sách Các Tệp Đóng Gói Docker Trong Repo

- [docker-compose.yml](../docker-compose.yml) — Stack đầy đủ 3 service (`mysql`, `backend`, `frontend`) kèm giới hạn RAM/CPU/PID & log rotation.
- [docker-compose.dev.yml](../docker-compose.dev.yml) — Override gọn nhẹ (`512m`) khi chỉ chạy MySQL trong Docker.
- [backend/Dockerfile](../backend/Dockerfile) — Multi-stage production build (`node:20-bookworm-slim`, prebuilt `sharp`, non-root user, healthcheck).
- [frontend/Dockerfile](../frontend/Dockerfile) — Multi-stage Next.js 14 standalone build (`node:20-alpine`, non-root user, healthcheck).
- [.env.docker.example](../.env.docker.example) — Mẫu biến môi trường & giới hạn RAM/CPU cho Docker Compose.
- [.dockerignore](../.dockerignore), [backend/.dockerignore](../backend/.dockerignore), [frontend/.dockerignore](../frontend/.dockerignore) — Loại trừ `node_modules`, `.next`, `storage`, `.env`, `video-production` khỏi ngữ cảnh build.
