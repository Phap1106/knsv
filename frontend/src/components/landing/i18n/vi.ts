import type { LandingDict } from './types';

const vi: LandingDict = {
  meta: { htmlLang: 'vi', short: 'VI', nativeName: 'Tiếng Việt' },
  strip: {
    before: 'PactVault Dual-Safe Room — Tặng ngay',
    strong: '02 Phòng hợp đồng & 05 lượt AI/@bot miễn phí',
    after: 'cho Freelancer & Studio Việt Nam.',
    cta: 'Nhận miễn phí →',
  },
  nav: {
    features: 'Tính năng',
    demo: 'Demo 15 giây',
    useCases: 'Ngành nghề',
    pricing: 'Bảng giá',
    enterRoom: 'Vào phòng mã PIN',
    login: 'Đăng nhập',
    signup: 'Dùng miễn phí',
    workspace: 'Không gian của tôi',
    language: 'Ngôn ngữ',
  },
  theme: { toggle: 'Chế độ hiển thị', light: 'Giao diện sáng', dark: 'Giao diện tối' },
  hero: {
    eyebrow: 'NỀN TẢNG PHÒNG GIAO DỊCH ĐÔI · HỢP ĐỒNG ĐIỆN TỬ · VIETQR TỰ ĐỘNG',
    title: 'Hợp đồng điện tử, quản trị phạm vi & thanh toán VietQR tự động.',
    subtitleBefore:
      'Từ yêu cầu trao đổi ban đầu đến bản Hợp đồng SHA-256 chuẩn mực, trợ lý',
    subtitleAfter:
      'kiểm soát phát sinh minh bạch và két tệp gốc tự mở khóa ngay khi khách quét VietQR.',
    cta: 'Bắt đầu miễn phí ngay',
    roomPlaceholder: 'Mã phòng 6 số...',
    roomButton: 'Khách vào phòng',
    note: 'Miễn phí 02 phòng thực tế · Không thu % hoa hồng dự án · Khách hàng không cần tạo tài khoản',
    demoHint: 'Bấm thử demo trực tiếp 5 chặng của một dự án',
    windowLabel: 'DEMO TRỰC TIẾP',
    windowHint: 'Bấm trực tiếp vào các nút bên dưới để trải nghiệm luồng thật',
    imageAlt: 'PactVault: hợp đồng số, kiểm định tệp và thanh toán VietQR trên laptop và điện thoại',
  },
  stageTabs: {
    pipeline: 'Quản lý dự án',
    brief: 'AI Bóc tách Brief',
    contract: 'Hợp đồng & @bot',
    proofing: 'Soi nét 1:1 & ZIP',
    payment: 'Thanh toán VietQR',
  },
  chips: [
    { title: 'Hợp đồng v2.0 đã ký', sub: 'Niêm phong SHA-256 · 89139A37…' },
    { title: '+3.650.000 ₫ đã về tài khoản', sub: 'VietQR · Tự mở khóa tệp gốc' },
    { title: '@bot ghi nhận việc phát sinh', sub: '02 Standee 80×180cm → Phụ lục' },
  ],
  demoVideo: {
    watchCta: 'Xem phim Demo thực tế',
    liveBadge: 'QUAY MÀN HÌNH THỰC TẾ · DỮ LIỆU THẬT',
    voiceLabel: 'Giọng thuyết minh:',
    viVoice: 'Tiếng Việt',
    enVoice: 'English',
    listenWithSound: 'Bật thuyết minh & âm thanh',
    mute: 'Tắt tiếng',
    unmute: 'Bật tiếng',
    fullscreen: 'Toàn màn hình',
    chapters: [
      '01 · Quản lý dự án',
      '02 · Ký HĐ 5 giây',
      '03 · Phụ lục @bot v2.0',
      '04 · Soi nét 1:1 Studio',
      '05 · iOS & Mở khóa VietQR',
    ],
  },
  showcase: {
    eyebrow: 'MỘT ĐƯỜNG LINK · MỌI THIẾT BỊ',
    title: 'Trọn quy trình dự án trong một đường link.',
    freelancer: 'Màn hình Freelancer',
    client: 'Màn hình Khách hàng',
    deviceNote: 'Dùng trực tiếp trên trình duyệt máy tính và điện thoại — không cần cài đặt, mọi lúc, mọi nơi.',
    pause: 'Tạm dừng',
    play: 'Phát',
  },
  split: [
    {
      id: 'payments',
      pill: 'Thanh toán QR',
      eyebrow: 'GET PAID · THANH TOÁN & MỞ KHÓA TỰ ĐỘNG',
      headline: 'Thu tiền VietQR và mở khóa tệp gốc tự động.',
      description:
        'Loại bỏ hoàn toàn cảm giác ngại ngùng khi nhắc thanh toán. Khách nghiệm thu sản phẩm, quét mã VietQR trực tiếp về tài khoản ngân hàng của bạn và nhận tệp gốc không đóng dấu sau 3 giây.',
      bullets: [
        '0% phí hoa hồng dự án — tiền về thẳng tài khoản cá nhân / Studio',
        'Tự động cộng dồn gói gốc và các phụ lục phát sinh vào 1 mã QR duy nhất',
        'Hỗ trợ cả VietQR động theo ngân hàng và ảnh QR cá nhân xóa sạch EXIF/GPS',
      ],
    },
    {
      id: 'contracts',
      pill: 'Hợp đồng số',
      eyebrow: 'SMART CONTRACTS · NIÊM PHONG SHA-256',
      headline: 'Nắm rõ điều khoản và ký số trong 5 giây.',
      description:
        'Các biến số quan trọng (Tổng phí, Tiền cọc, Hạn giao, Số lượt sửa miễn phí) được tô sáng thông minh ngay trên văn bản pháp lý, đi kèm mã băm SHA-256 chống chỉnh sửa ngầm.',
      bullets: [
        'Khách hàng vào phòng bằng mã PIN 4 số — không bắt tải app hay đăng ký',
        'Tự động nâng cấp phiên bản Hợp đồng v1.0 → v2.0 khi duyệt thêm việc',
        'Xuất hồ sơ bằng chứng pháp lý chữ ký số SHA-256 bất cứ lúc nào',
      ],
    },
    {
      id: 'bot',
      pill: 'Phụ lục @bot',
      eyebrow: 'SCOPE GOVERNANCE · TRỢ LÝ @BOT TIẾNG VIỆT',
      headline: 'Chuẩn hóa mọi yêu cầu phát sinh thành phụ lục minh bạch.',
      description:
        'Trợ lý @bot phân tích chính xác tiếng Việt không dấu và từ viết tắt ("1tr8", "2tr5", "tk them banner"). Khi khách gõ @bot yêu cầu thêm hạng mục, hệ thống tự khởi tạo Thẻ Báo Giá Phụ Lục chuẩn mực.',
      bullets: [
        'Tự động chào & tóm tắt tiến độ ngắn gọn mỗi khi khách quay lại link phòng',
        'Phân biệt thông minh câu hỏi tiến độ thường với yêu cầu phát sinh hạng mục mới',
        'Báo lỗi giao sai cam kết gốc không bị trừ lượt sửa miễn phí của khách',
      ],
    },
    {
      id: 'proofing',
      pill: 'Soi nét 1:1',
      eyebrow: 'DUAL-SAFE VAULT · KIỂM ĐỊNH TRƯỚC KHI TRẢ TIỀN',
      headline: 'Bảo vệ tệp gốc Freelancer và niềm tin Khách hàng.',
      description:
        'Bảo vệ quyền sở hữu tệp gốc của Freelancer trước khi tất toán, đồng thời giúp Khách hàng kiểm chứng chất lượng điểm ảnh thực tế và tính toàn vẹn của gói tệp .ZIP.',
      bullets: [
        'Tự động đóng dấu Watermark chéo bảo vệ bản xem trước toàn cảnh',
        'Trích xuất mẫu cắt Pixel gốc 1:1 không làm mờ để khách kiểm chứng độ sắc nét',
        'Quét cấu trúc gói nén .ZIP để cảnh báo sớm tệp rỗng 0KB hoặc lỗi định dạng',
      ],
    },
  ],
  liveDemo: {
    eyebrow: 'DEMO NHANH LUỒNG HAI CHIỀU',
    title: 'Trải nghiệm luồng 2 chiều trong 15 giây.',
    clientTab: 'Trải nghiệm phía Khách hàng',
    freelancerTab: 'Trải nghiệm phía Freelancer',
    clientSteps: [
      { step: 'Bước 01', title: 'Mở link & nhập PIN 4 số', desc: 'Không cần đăng ký tài khoản hay cài ứng dụng. Nhận tóm tắt tiến độ tức thì từ @bot mỗi lần mở lại link.' },
      { step: 'Bước 02', title: 'Đọc 5 giây & Ký hợp đồng', desc: 'Kiểm tra nhanh các con số tô sáng vàng (chi phí, hạn giao, số lượt sửa miễn phí) và bấm ký điện tử SHA-256.' },
      { step: 'Bước 03', title: 'Soi nét 1:1 & Góp ý Studio', desc: 'Bật công tắc soi độ nét gốc 1:1 hoặc kiểm tra ruột file .ZIP. Báo lỗi giao sai cam kết không bị trừ lượt sửa.' },
      { step: 'Bước 04', title: 'Quét VietQR tải file gốc', desc: 'Nghiệm thu đạt yêu cầu để mở mã VietQR và tải ngay toàn bộ tệp gốc không đóng dấu.' },
    ],
    freelancerSteps: [
      { step: 'Bước 01', title: 'Dán tin nhắn Zalo → Hợp đồng', desc: 'AI tự động bóc tách giá tiền tiếng Việt, tiền cọc, deadline và hạng mục bàn giao chỉ trong 2 giây.' },
      { step: 'Bước 02', title: '@bot chuẩn hóa việc phát sinh', desc: 'Yêu cầu bổ sung hạng mục qua @bot được tự động ghi nhận thành phụ lục báo giá minh bạch theo hợp đồng.' },
      { step: 'Bước 03', title: 'Tải file vào két Watermark', desc: 'Hệ thống tự đóng dấu chéo bảo vệ, trích xuất mẫu soi nét 1:1 và khóa tệp gốc an toàn trong két.' },
      { step: 'Bước 04', title: 'Tiền về ngân hàng tự mở khóa', desc: 'Đối soát tự động qua SePay Webhook hoặc xác nhận 1 chạm trên Dashboard quản lý đa dự án.' },
    ],
    ctaText: 'Bạn đã có mã phòng 6 số do Freelancer / Studio gửi, hoặc muốn tự tạo phòng demo ngay?',
    ctaRoom: 'Nhập mã phòng khách hàng',
    ctaSignup: 'Mở Dashboard Freelancer miễn phí',
  },
  useCases: {
    eyebrow: 'THIẾT KẾ RIÊNG CHO NGƯỜI LÀM NGHỀ SÁNG TẠO',
    title: 'Quy trình bảo vệ chuẩn cho mọi ngành sáng tạo.',
    roles: [
      { role: 'Graphic & UI/UX Designer', pain: 'Khóa file AI/PSD/Figma gốc bằng Watermark + mẫu soi nét 1:1, quản lý chặt số lượt sửa thiết kế.', stat: 'Tiết kiệm ~4.5 giờ báo giá & đòi công nợ mỗi tuần' },
      { role: 'Video Editor & Motion VFX', pain: 'Tự động lập phụ lục khi khách yêu cầu xuất thêm tỉ lệ 9:16 / 16:9 hoặc thay đổi kịch bản phút chót.', stat: 'Thu hồi +28% doanh thu từ các task phát sinh nhỏ' },
      { role: 'Web / App Freelance Dev', pain: 'Kiểm định cấu trúc gói mã nguồn .ZIP minh bạch, chia rõ phạm vi tính năng cam kết và bảo hành.', stat: '100% đối soát thanh toán tự động qua mã nội dung PV' },
      { role: 'Photographer & Creative Studio', pain: 'Lưới Online Proofing cho khách thả tim chọn ảnh đạt chuẩn, giới hạn thiết bị vào phòng bằng mã PIN.', stat: 'Trải nghiệm sang trọng chuẩn Studio quốc tế trên di động' },
    ],
  },
  pricing: {
    eyebrow: 'BẢNG GIÁ MINH BẠCH · 0% HOA HỒNG DỰ ÁN',
    title: 'Giữ trọn 100% doanh thu dự án.',
    desc: 'Khác với các sàn trung gian giữ tiền và thu 15%–20% phí, PactVault chuyển thẳng 100% thanh toán VietQR về tài khoản ngân hàng của bạn.',
    tiers: [
      { name: 'Starter', badge: 'Miễn phí trọn đời', price: '0 ₫', period: '', desc: 'Dành cho Freelancer mới bắt đầu muốn trải nghiệm trên dự án thực tế.', featured: false, cta: 'Tạo phòng miễn phí', perks: ['02 Phòng giao dịch miễn phí / tài khoản', '05 lượt AI bóc tách Brief & trợ lý @bot', 'Tối đa 05 thiết bị tham gia / phòng', 'Đóng dấu Watermark, soi nét 1:1 & kiểm định .ZIP'] },
      { name: 'PactVault Pro', badge: 'Phổ biến nhất', price: '69.000 ₫', period: ' / 30 ngày', desc: 'Không giới hạn phòng và @bot cho Freelancer chuyên nghiệp chạy nhiều job.', featured: true, cta: 'Bắt đầu với gói Pro', perks: ['Không giới hạn số Phòng giao dịch & hợp đồng', 'Không giới hạn lượt AI bóc tách & trợ lý @bot', 'Tối đa 20 thành viên khách hàng / phòng', 'SePay Webhook mở khóa tệp gốc tự động 24/7'] },
      { name: 'PactVault Studio', badge: 'Agency & Đội nhóm', price: '199.000 ₫', period: ' / 30 ngày', desc: 'Dành cho Production House & Creative Agency cần bảo mật cao và thương hiệu riêng.', featured: false, cta: 'Mở tài khoản Studio', perks: ['Toàn bộ đặc quyền không giới hạn của gói Pro', 'Mở rộng tối đa 50 thành viên / phòng dự án', 'Quản lý thiết bị truy cập & đổi PIN thu hồi quyền tức thì', 'Đóng dấu thương hiệu Studio riêng trên hợp đồng & ảnh xem trước'] },
    ],
  },
  closing: {
    badge: 'Khởi tạo phòng hợp đồng đầu tiên chỉ mất 30 giây',
    title: 'Khởi tạo phòng hợp đồng chuyên nghiệp ngay hôm nay.',
    primary: 'Tạo tài khoản miễn phí',
    secondary: 'Đăng nhập vào Dashboard',
  },
  footer: {
    tagline: '— Minh bạch giao ước, bàn giao tự động cho người làm nghề sáng tạo.',
    enterRoom: 'Vào phòng bằng mã',
    login: 'Đăng nhập',
    register: 'Đăng ký',
  },
};

export default vi;
