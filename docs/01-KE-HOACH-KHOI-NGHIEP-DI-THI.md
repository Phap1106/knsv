# 📘 KẾ HOẠCH DỰ ÁN KHỞI NGHIỆP SINH VIÊN: PACTVAULT

---

## 1. Tóm Tắt Điều Hành (Executive Summary)

- **Tên dự án:** **PactVault** *(Nền tảng Phòng Giao Dịch Đôi & Két Bàn Giao VietQR Tự Động)*
- **Lĩnh vực:** Phần mềm dịch vụ ứng dụng Trí tuệ nhân tạo (AI Micro-SaaS) hỗ trợ Kinh tế Sáng tạo & Lao động Tự do (Creator & Gig Economy).
- **Vấn đề cốt lõi:** Hơn **80% người làm nghề tự do, sinh viên làm thêm và studio nhỏ tại Việt Nam** (thiết kế đồ họa, dựng video TikTok/Reels, nhiếp ảnh sự kiện, lập trình web, sản xuất nội dung, thiết kế kiến trúc...) xác lập công việc qua tin nhắn nhanh mà thiếu văn bản thỏa thuận chuẩn hóa. Hệ quả là họ thường mất **20%–35% thời gian cho các yêu cầu phát sinh ngoài phạm vi cam kết** (*Scope Creep*), đồng thời đối mặt với rủi ro chậm thanh toán hoặc thất thoát công nợ sau khi gửi đường dẫn bàn giao tệp gốc.
- **Giải pháp:** `PactVault` chuẩn hóa toàn bộ quy trình bảo vệ hai chiều trong **3 giai đoạn cốt lõi**:
  1. **Khởi Tạo Hợp Đồng Điện Tử Trong 30 Giây:** Dán nội dung trao đổi yêu cầu -> AI tự động trích xuất thành **Hợp đồng điện tử niêm phong SHA-256** để khách hàng xác nhận trực tiếp trên trình duyệt di động.
  2. **Trợ Lý `@bot` Quản Trị Phạm Vi & Phụ Lục:** Khi phát sinh yêu cầu mới trong khung trò chuyện -> AI đối chiếu điều khoản gốc, tự động khởi tạo Thẻ Báo Giá Phụ Lục minh bạch (`v2.0+`) để hai bên thống nhất trước khi thực hiện.
  3. **Két Bàn Giao Bảo Vệ Tệp Gốc & Đối Soát VietQR Tức Thì:** Tự động đóng dấu bảo vệ (Burn-in Watermark) lên bản xem trước kèm mẫu soi nét 1:1 -> Khách hàng nghiệm thu và quét VietQR chuyển khoản trực tiếp vào tài khoản ngân hàng của người thực hiện -> **3 giây sau hệ thống tự động mở khóa tệp gốc (0% phí hoa hồng nền tảng)**.

---

## 2. Phân Tích Thị Trường & Chân Dung Khách Hàng Mục Tiêu

### 2.1. Quy mô thị trường tại Việt Nam (TAM – SAM – SOM)
- **TAM (Tổng thị trường tiềm năng):** ~4,5 triệu người tham gia nền kinh tế tự do (Gig Workers), nhân sự làm thêm nghề sáng tạo, IT, truyền thông và các agency/studio quy mô siêu nhỏ tại Việt Nam.
- **SAM (Thị trường khả dụng):** ~1,2 triệu Freelancer số, Designer, Video Editor, Photographer (kỷ yếu, sự kiện, sản phẩm), Web Developer và Content Creator thường xuyên bàn giao sản phẩm số qua Internet và nhận thanh toán chuyển khoản VietQR.
- **SOM (Thị trường mục tiêu 12 tháng đầu):** Tiếp cận **15.000 người dùng đăng ký** (tập trung vào sinh viên khối Thiết kế - Truyền thông - CNTT - Kiến trúc và cộng đồng Freelancer trên Threads/Facebook), chuyển đổi **1.000 – 1.500 thuê bao trả phí** (~80 – 130 triệu VNĐ doanh thu đều đặn/tháng).

### 2.2. 3 Phân khúc Khách hàng Trọng tâm (Nhu cầu cấp thiết nhất)
1. **Video Editor & Graphic Designer tự do (Sản xuất TVC TikTok/Reels, thiết kế nhận diện thương hiệu):** Thường xuyên gặp tình trạng phát sinh nhiều lượt chỉnh sửa ngoài phạm vi báo giá ban đầu.
2. **Nhiếp Ảnh Gia & Studio Sáng Tạo (Nhiếp ảnh thương mại, lookbook thời trang, sự kiện):** Cần giải pháp hiển thị bản xem trước chuyên nghiệp, bảo vệ tệp ảnh gốc độ phân giải cao cho đến khi hoàn tất đối soát thanh toán.
3. **Sinh viên CNTT / Freelance Web & App Developer / Thiết kế Kiến trúc - Nội thất:** Cần phân chia cột mốc nghiệm thu (Đặt cọc 30% – Bàn giao bản xem trước 40% – Tất toán mở khóa mã nguồn/hồ sơ gốc 30%) minh bạch mà không mất 15%–20% phí trung gian trên các sàn quốc tế.

---

## 3. Phân Tích Cạnh Tranh & Lợi Thế Cốt Lõi (USP)

Khi Hội đồng Giám khảo đặt câu hỏi: *"Trên thị trường đã có Google Drive, sàn Freelance và Hợp đồng điện tử B2B, vì sao người dùng lựa chọn `PactVault`?"*, bảng định vị dưới đây thể hiện rõ khoảng trống thị trường tại Việt Nam:

| Tiêu chí so sánh | Google Drive + Chat<br/>*(Thủ công)* | Sàn Freelance<br/>*(Upwork, Fiverr, vLance)* | Hợp đồng điện tử B2B<br/>*(FPT.eContract, DocuSign)* | **`PactVault`**<br/>*(Giải pháp đề xuất)* |
| :--- | :---: | :---: | :---: | :---: |
| **Mức phí hoa hồng trên mỗi dự án** | 0% | **Cao (10% – 20%)** | Chi phí gói doanh nghiệp cao | **0% hoa hồng**<br/>*(Mô hình SaaS 69.000đ/tháng)* |
| **Tốc độ thanh toán về tài khoản** | Phụ thuộc đối soát thủ công | Giữ tiền trung gian 7 – 14 ngày | Không tích hợp bàn giao tệp | **< 3 giây**<br/>*(VietQR chuyển thẳng về TK cá nhân)* |
| **Trải nghiệm của Khách hàng** | Thiếu văn bản chuẩn, dễ phát sinh tranh chấp | Yêu cầu đăng ký tài khoản phức tạp | Quy trình ký số nhiều bước | **Mở link nhập mã PIN / Face ID**, tinh gọn trên di động |
| **AI quản trị phạm vi & phụ lục** | ❌ Không hỗ trợ | ❌ Không hỗ trợ | ❌ Không hỗ trợ | ✅ **Trợ lý `@bot` đối chiếu hợp đồng & lập phụ lục `v2.0+`** |
| **Két bảo vệ tệp gốc mở khóa tự động** | ❌ Gửi link là mất quyền kiểm soát tệp | Thủ công qua khung chat sàn | ❌ Không hỗ trợ | ✅ **Đóng dấu Burn-in Watermark, soi nét 1:1 & mở khóa VietQR** |

---

## 4. Thiết Kế Tuân Thủ Pháp Lý & Quản Trị Rủi Ro Toàn Diện

Dự án được xây dựng theo kiến trúc tuân thủ chặt chẽ quy định pháp luật hiện hành tại Việt Nam:

1. **Không giữ tiền trung gian (Tuân thủ quy định về Dịch vụ Trung gian Thanh toán):**
   - Khác với mô hình ký quỹ (Escrow) thu hộ tiền về tài khoản nền tảng, `PactVault` áp dụng kiến trúc **Direct-to-Bank VietQR + Webhook đối soát (SePay)**.
   - Mã VietQR trên cổng bàn giao được sinh trực tiếp từ **tài khoản ngân hàng chính chủ của Freelancer/Studio**. Dòng tiền luân chuyển trực tiếp từ Ngân hàng Khách hàng sang Ngân hàng Người thực hiện; `PactVault` chỉ xử lý tín hiệu xác nhận giao dịch để mở khóa tệp tự động.
2. **Giá trị pháp lý của thông điệp dữ liệu dân sự:**
   - Tuân thủ **Bộ luật Dân sự 2015** và **Luật Giao dịch điện tử 2023**: toàn bộ phạm vi công việc, chi phí, số lượt chỉnh sửa, lịch sử phụ lục và chữ ký băm `SHA-256` được lưu vết minh bạch, làm cơ sở đối chiếu rõ ràng cho cả hai bên.
3. **Kiểm soát an toàn Trí tuệ nhân tạo (Human-in-the-Loop):**
   - 100% dữ liệu đầu vào do người dùng chủ động cung cấp trong phạm vi phòng giao dịch.
   - AI chỉ đóng vai trò **trích xuất dự thảo hợp đồng** và **gợi ý phiếu yêu cầu phụ lục**; Freelancer và Khách hàng là người trực tiếp phê duyệt mức phí và xác nhận điều khoản -> đảm bảo độ chính xác nghiệp vụ 100%.
4. **Tuân thủ quy định Bảo vệ Dữ liệu Cá nhân:**
   - Không yêu cầu thu thập CCCD hay dữ liệu sinh trắc học thô (tính năng mở nhanh Face ID sử dụng chuẩn `W3C WebAuthn Passkey` lưu khóa công khai).
   - Loại bỏ toàn bộ siêu dữ liệu nhạy cảm (`EXIF/GPS`) trên ảnh mã QR tải lên và tự động dọn dẹp kho lưu trữ tạm thời sau khi dự án hoàn tất theo chu kỳ cấu hình.

---

## 5. Mô Hình Kinh Doanh, Định Giá & Hiệu Quả Tài Chính (Unit Economics)

### 5.1. Biểu phí thuê bao SaaS 3 cấp độ

| Gói dịch vụ | Mức phí | Quyền lợi cốt lõi | Vai trò tăng trưởng |
| :--- | :--- | :--- | :--- |
| **Gói Khởi Đầu (Starter)** | **0đ** | - Tối đa **02 Phòng giao dịch miễn phí**.<br/>- Trải nghiệm đầy đủ AI trích xuất Brief + **05 lượt trợ lý `@bot`**.<br/>- Bàn giao tệp đóng dấu Watermark, soi nét 1:1 & kiểm định `.ZIP`. | Giúp sinh viên & freelancer trải nghiệm thực tế không rào cản; lan tỏa thương hiệu tự nhiên qua mỗi đường dẫn gửi khách hàng. |
| **Gói Chuyên Nghiệp (Pro)** | **69.000đ / tháng**<br/>*(hoặc 590.000đ/năm)* | - **Không giới hạn** số phòng giao dịch & số lượt trợ lý `@bot` quản trị phạm vi.<br/>- Dung lượng tệp bàn giao tới **2GB/phòng** (Video Full HD/4K, bộ ảnh RAW/ZIP).<br/>- Kết nối Webhook VietQR tự động mở khóa tệp trong 3 giây.<br/>- Tối đa 20 thiết bị tham gia / phòng. | **Nguồn doanh thu định kỳ chủ lực (MRR)** — Chi phí hợp lý, mang lại hiệu quả thu hồi doanh thu rõ rệt ngay từ phụ lục phát sinh đầu tiên. |
| **Gói Doanh Nghiệp Nhỏ (Studio)** | **199.000đ / tháng** | - Dành cho đội nhóm thiết kế, Production House & Agency quy mô 3 – 10 thành viên.<br/>- Dung lượng lưu trữ tới **10GB/phòng**, tối đa 50 thành viên tham gia / phòng.<br/>- Báo cáo tổng hợp doanh thu, tiến độ và công nợ toàn studio. | Mở rộng doanh thu phân khúc B2B trên các tổ chức sáng tạo chuyên nghiệp. |

### 5.2. Phân tích Chi phí Đơn vị trên 1 Thuê bao Trả phí (Unit Economics)
Với 1 khách hàng gói **Pro (69.000đ/tháng)** trung bình vận hành 15 phòng giao dịch/tháng:
- **Chi phí AI API** (Google Gemini Flash: ~30 lượt trích xuất hợp đồng & phân tích phụ lục): **~600 VNĐ / tháng**.
- **Chi phí Lưu trữ & Băng thông đối tượng** (Cloudflare R2 — miễn phí băng thông tải xuống Egress, lưu trữ theo chu kỳ dự án): **~2.500 VNĐ / tháng**.
- **Chi phí Hạ tầng Máy chủ Backend + MySQL phân bổ:** **~1.500 VNĐ / tháng**.
- 👉 **Tổng giá vốn hàng bán (COGS) / 1 thuê bao Pro:** **~4.600 VNĐ / tháng**.
- 👉 **Lợi nhuận gộp (Gross Margin):** **64.400 VNĐ / thuê bao (~93% biên lợi nhuận gộp)**.
- **Điểm hòa vốn vận hành (Break-even):** Chỉ cần **15 thuê bao trả phí đầu tiên (~1.035.000đ/tháng)** để trang trải toàn bộ chi phí hạ tầng máy chủ, tên miền và dịch vụ AI.

---

## 6. Chiến Lược Tiếp Cận Thị Trường (Go-To-Market)

1. **Triển khai tại Hệ sinh thái Đại học (Giai đoạn 1):**
   - Hợp tác trực tiếp với các CLB Truyền thông, Thiết kế, Nhiếp ảnh, Khoa Mỹ thuật Công nghiệp, Khoa Kiến trúc và Khoa CNTT tại các trường đại học.
   - Tài trợ **gói Pro 3 tháng cho 50 sinh viên làm nghề tự do tiêu biểu** nhằm thu thập dữ liệu vận hành thực tế và hoàn thiện trải nghiệm người dùng.
2. **Truyền thông Chuyên môn trên Cộng đồng Sáng tạo (Giai đoạn 2):**
   - Chia sẻ các tình huống quản trị dự án thực tế và video hướng dẫn chuẩn hóa quy trình ký kết hợp đồng số, nghiệm thu 1:1 và đối soát thanh toán tự động trên các cộng đồng Designer, Video Editor và Freelance Developer Việt Nam.
3. **Hiệu ứng Lan truyền Tự nhiên theo Giao dịch (Product-Led Viral Loop):**
   - Mỗi Freelancer sử dụng `PactVault` gửi đường dẫn phòng giao dịch cho 5 Khách hàng/Đối tác -> 5 Khách hàng trực tiếp trải nghiệm quy trình ký kết, nghiệm thu soi nét 1:1 và mở khóa VietQR chuyên nghiệp, từ đó nhân rộng nhận diện thương hiệu với chi phí thu hút khách hàng (`CAC`) tối ưu.

---

## 7. Cấu Trúc Thuyết Trình 5 Phút & Kịch Bản Trình Diễn Thực Tế (Live Demo)

### Bố cục bài thuyết trình 5 phút trước Hội đồng Giám khảo:
- **0:00 – 0:45 (Đặt vấn đề & Số liệu thị trường):** Trình bày thực trạng 80% giao dịch dịch vụ sáng tạo nhỏ lẻ thiếu hợp đồng chuẩn hóa dẫn đến phát sinh công việc ngoài phạm vi (*Scope Creep*) và chậm thu hồi công nợ.
- **0:45 – 1:30 (Kiến trúc Giải pháp 3 Giai đoạn):** Giới thiệu `PactVault`: **Hợp đồng điện tử SHA-256 -> Trợ lý `@bot` Quản trị Phụ lục -> Két Bàn Giao Tự Mở Khóa VietQR (0% phí hoa hồng, không giữ tiền trung gian)**.
- **1:30 – 3:15 (TRÌNH DIỄN HỆ THỐNG TRỰC TIẾP CÙNG HỘI ĐỒNG GIÁM KHẢO):**
  - Hiển thị mã QR dẫn tới Phòng giao dịch thực tế và mời **thành viên Hội đồng Giám khảo** truy cập trực tiếp trên điện thoại cá nhân (vai trò Khách hàng).
  - Trên màn hình điều hành, khách hàng gửi yêu cầu `@bot bổ sung 02 banner kích thước 9:16` -> Hệ thống tự động ghi nhận vào hàng đợi phụ lục, Freelancer gửi báo giá `+2.000đ` (mức phí minh họa trực tiếp) và nâng cấp lên **Hợp đồng v2.0**.
  - Trên điện thoại của Giám khảo hiển thị bản xem trước đã đóng dấu Watermark kèm mẫu soi nét 1:1 và mã **VietQR 2.000đ**. Khi Giám khảo quét mã thanh toán qua ứng dụng Ngân hàng -> Chỉ sau **2–3 giây**, hệ thống đối soát Webhook thời gian thực và tự động mở khóa tệp gốc độ phân giải cao ngay trên màn hình.
- **3:15 – 4:15 (Lợi thế cạnh tranh & Hiệu quả tài chính):** Đối chiếu mô hình với các nền tảng hiện hữu, trình bày biên lợi nhuận gộp 93% và kết quả kiểm thử thực tế đa ngành nghề.
- **4:15 – 5:00 (Tầm nhìn & Tác động xã hội):** Kiến tạo chuẩn mực giao dịch số minh bạch, văn minh và bảo vệ công bằng quyền lợi cho lực lượng lao động sáng tạo trẻ Việt Nam.

### Giải đáp 3 Câu hỏi Phản biện Trọng tâm của Hội đồng Giám khảo:
1. **Câu hỏi 1:** *"Việc khóa tệp gốc cho đến khi quét mã QR thanh toán có gây tâm lý thiếu thoải mái cho khách hàng không?"*
   - **Phản hồi:** *"Hệ thống được thiết kế theo chuẩn trải nghiệm Studio quốc tế: Khách hàng vẫn được **xem toàn cảnh bố cục bản xem trước, bật kính lúp kiểm chứng mẫu điểm ảnh gốc 1:1 và kiểm tra danh mục bên trong gói `.ZIP`** trước khi mở cổng thanh toán. Toàn bộ thông điệp trên giao diện đều chuẩn mực, minh bạch như quy trình tải tài nguyên bản quyền trên các nền tảng thiết kế chuyên nghiệp, giúp gia tăng sự tin cậy cho cả hai phía."*
2. **Câu hỏi 2:** *"Nếu người dùng sử dụng công cụ F12 DevTools trên trình duyệt để tìm đường dẫn tải tệp gốc khi chưa thanh toán thì hệ thống ngăn chặn thế nào?"*
   - **Phản hồi:** *"Về kiến trúc bảo mật, lớp Watermark không phải là lớp phủ CSS trên giao diện mà được Backend NestJS **kết xuất trực tiếp (burn-in) vào điểm ảnh của bản xem trước**, trong khi tệp gốc được lưu trữ tách biệt hoàn toàn tại thư mục bảo mật `private-vault/` nằm ngoài phạm vi truy cập công khai. Khi trạng thái thanh toán trên MySQL chưa hoàn tất, máy chủ tuyệt đối không cấp chữ ký `HMAC-SHA256` để mở luồng tải tệp gốc."*
3. **Câu hỏi 3:** *"Nền tảng có giữ tiền trung gian không và cơ chế bảo vệ người mua khi sản phẩm chưa đạt cam kết hoạt động ra sao?"*
   - **Phản hồi:** *"Hệ thống **không giữ tiền trung gian**, khoản thanh toán VietQR chuyển thẳng vào tài khoản ngân hàng của người thực hiện để tuân thủ tuyệt đối quy định pháp luật tài chính. Đồng thời, quyền lợi người mua được bảo vệ bởi 4 lớp kiểm soát: nghiệm thu mẫu nét thật 1:1 trước khi mở mã QR, cơ chế báo lỗi giao sai cam kết không bị trừ lượt sửa miễn phí, chức năng đóng băng phòng khiếu nại kèm xuất Hồ sơ bằng chứng pháp lý `SHA-256`, và chỉ số uy tín thực thi hiển thị công khai trên đầu hợp đồng."*
