import http from 'node:http';
import crypto from 'node:crypto';
import {
  API_BASE,
  assertCond,
  createSampleArtworkPngBuffer,
  httpJson,
  resultsLedger,
  waitForBackendReady,
} from './test-helpers.mjs';

async function createPhotoshopTaggedReceiptBuffer() {
  const basePng = await createSampleArtworkPngBuffer();
  const marker = Buffer.from('Software: Adobe Photoshop CC FakeBill Generator');
  return Buffer.concat([basePng.slice(0, 33), marker, basePng.slice(33)]);
}

function generateValidWebPushClientKeys() {
  const ecdh = crypto.createECDH('prime256v1');
  const pub = ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  const toB64Url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return { p256dh: toB64Url(pub), auth: toB64Url(auth) };
}

async function runV7UpgradeSuite() {
  console.log('=========================================================================');
  console.log(' PACTVAULT v6.0 — MULTI-CHANNEL @BOT PUSH, SHIELDSTREAM v2, <15M SLA & AI ARBITRATOR');
  console.log('=========================================================================\n');

  await waitForBackendReady();
  const runTag = Date.now();

  // Khởi chạy Mock Push Endpoint & Mock SePay API v2 Server cục bộ để kiểm thử thực tế 100% qua HTTP
  const receivedWebPushes = [];
  let mockSepayTransactions = [];

  const mockExternalServer = http.createServer((req, res) => {
    if (req.url?.startsWith('/webpush-endpoint')) {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        receivedWebPushes.push({
          authHeader: req.headers['authorization'],
          encoding: req.headers['content-encoding'],
          bytes: Buffer.concat(chunks).length,
        });
        res.writeHead(201);
        res.end('Created');
      });
      return;
    }

    if (req.url?.startsWith('/sepay-v2/transactions')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'success',
          data: mockSepayTransactions,
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => mockExternalServer.listen(4099, '127.0.0.1', resolve));
  const mockPort = 4099;
  const mockPushUrl = `http://127.0.0.1:${mockPort}/webpush-endpoint`;

  try {
    // 1. Đăng ký tài khoản Freelancer PRO & liên kết sepayApiToken
    const ownerEmail = `v6.upgrade.${runTag}@pactvault.io`;
    const reg = await httpJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Đặng Hoàng Nam',
        brandName: 'Nam Motion & Brand Studio',
        email: ownerEmail,
        password: 'PactVault@2026Strong',
        bankBin: '970422',
        bankShortName: 'MBBank',
        bankAccountNo: '0977889900',
        bankAccountName: 'DANG HOANG NAM',
      }),
    });
    assertCond(reg.status === 201, 'V6-01-REG', 'Khởi tạo tài khoản Freelancer v6.0 thành công');
    const authHeaders = { Authorization: `Bearer ${reg.body.accessToken}` };

    // Gắn sepayApiToken cho Freelancer qua hồ sơ ngân hàng
    await httpJson('/api/users/me/bank-config', {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        bankBin: '970422',
        bankShortName: 'MBBank',
        bankAccountNo: '0977889900',
        bankAccountName: 'DANG HOANG NAM',
        sepayApiToken: `sepay_live_token_${runTag}`,
      }),
    });

    // Tạo Phòng #1
    const roomRes = await httpJson('/api/deals', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Thiết kế Key Visual Chiến Dịch Mega Sale 12.12',
        clientName: 'Chị Hương',
        baseAmount: 1600000,
        maxFreeRevisions: 2,
        deadlineDays: 3,
        deliverables: ['01 Key Visual Master 1200x800px'],
        outOfScope: ['Không bao gồm dựng TVC 3D'],
        customPin: '6868',
      }),
    });
    const deal1 = roomRes.body;

    const joinRes = await httpJson('/api/public/rooms/join', {
      method: 'POST',
      body: JSON.stringify({
        roomCode: deal1.roomCode,
        pin: '6868',
        participantKey: `pk_huong_${runTag}`,
        displayName: 'Chị Hương',
      }),
    });
    const guestHeaders = { 'x-room-token': joinRes.body.roomAccessToken };

    await httpJson(`/api/public/rooms/${deal1.roomCode}/confirm`, {
      method: 'POST',
      headers: guestHeaders,
    });

    // HẠNG MỤC 1: XIN QUYỀN ACCEPT THÔNG BÁO (WEB PUSH VAPID + TELEGRAM DEEP-LINK)
    console.log('\n[V6-NOTIFY] Kiểm tra xin quyền Web Push VAPID (aes128gcm) & Telegram Deep-Link...');
    const vapidInfo = await httpJson('/api/public/notifications/vapid-public-key');
    assertCond(
      vapidInfo.status === 200 && vapidInfo.body.vapidPublicKey.length >= 80,
      'V6-02-VAPID-KEY',
      'Cung cấp VAPID Public Key chuẩn P-256 cho trình duyệt',
    );

    const clientKeys = generateValidWebPushClientKeys();
    const subClientPush = await httpJson(
      `/api/public/rooms/${deal1.roomCode}/notifications/subscribe`,
      {
        method: 'POST',
        headers: guestHeaders,
        body: JSON.stringify({
          channelType: 'WEB_PUSH',
          pushSubscription: {
            endpoint: `${mockPushUrl}/client-1`,
            keys: clientKeys,
          },
        }),
      },
    );
    assertCond(
      subClientPush.status === 200 && subClientPush.body.subscribed === true,
      'V6-03-CLIENT-ACCEPT-PUSH',
      'Customer cấp quyền Accept thông báo Web Push thành công',
    );

    const subOwnerInApp = await httpJson('/api/notifications/owner/subscribe', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ channelType: 'IN_APP' }),
    });
    const ownerNotifStatus = await httpJson('/api/notifications/owner/status', {
      headers: authHeaders,
    });
    assertCond(
      subOwnerInApp.body.subscribed === true &&
        ownerNotifStatus.body.acceptedPermission === true,
      'V6-04-OWNER-WEB-POPUP-ACCEPT',
      'Freelancer cấp quyền nhận thông báo Popup & Tiếng chuông trực tiếp trên Web/App thành công',
    );

    // HẠNG MỤC 2: NÂNG CẤP UX CHAT & @BOT
    console.log('\n[V6-UX-CHAT] Kiểm tra 0-Quota QA, Chuyển tin quên @bot thành Task 1 chạm & Đính kèm ảnh...');
    await httpJson(`/api/public/rooms/${deal1.roomCode}/messages`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({
        content: '@bot bao cao nhanh tien do va so luot sua mien phi con lai giup chi',
      }),
    });
    const profileAfterQa = await httpJson('/api/users/me', { headers: authHeaders });
    assertCond(
      profileAfterQa.body.quota.aiCallsUsedCount === 0,
      'V6-05-ZERO-QUOTA-QA',
      'Khách bấm hỏi @bot tiến độ/lượt sửa trả lời tức thì và tốn 0 lượt AI miễn phí của Freelancer!',
    );

    // Khách nhắn thường quên gõ @bot -> Freelancer bấm 1 chạm chuyển tin đó thành Task chờ!
    const forgottenMsg = await httpJson(`/api/public/rooms/${deal1.roomCode}/messages`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({
        content: 'Nam ơi thiết kế thêm cho chị 02 standee trưng bày cửa hàng kích thước 60x160cm nhé',
      }),
    });
    const convertRes = await httpJson(
      `/api/deals/${deal1.id}/messages/${forgottenMsg.body.id}/convert-to-task`,
      { method: 'POST', headers: authHeaders },
    );
    assertCond(
      convertRes.status === 200 &&
        convertRes.body.createdTask?.addonStatus === 'WAITING_FREELANCER',
      'V6-06-ONE-CLICK-MSG-TO-TASK',
      'Chuyển tin nhắn thường khách quên gõ @bot thành Task chờ báo giá chỉ bằng 1 chạm',
    );

    // Đính kèm ảnh mẫu trong khung chat (xóa EXIF, nén WebP)
    const sampleImg = await createSampleArtworkPngBuffer();
    const chatImgFd = new FormData();
    chatImgFd.append('file', new Blob([sampleImg], { type: 'image/png' }), 'tone-mau-mau.png');
    chatImgFd.append('content', 'Làm theo tone màu sang trọng như ảnh mẫu này nhé em');
    const chatImgRes = await fetch(
      `${API_BASE}/api/public/rooms/${deal1.roomCode}/messages/image`,
      { method: 'POST', headers: guestHeaders, body: chatImgFd },
    );
    const chatImgBody = await chatImgRes.json();
    assertCond(
      chatImgRes.status === 201 &&
        String(chatImgBody.attachmentUrl || '').endsWith('.webp'),
      'V6-07-CHAT-IMAGE-WEBP',
      'Gửi ảnh mẫu trực tiếp trong khung Chat (chuẩn hóa WebP & xóa sạch EXIF/GPS)',
    );

    // HẠNG MỤC 3: SHIELDSTREAM v2 ANTI-CRACK PREVIEW
    console.log('\n[V6-SHIELDSTREAM] Kiểm tra lưới 4x4 mảnh xáo trộn & Kính lúp động giới hạn < 8% diện tích...');
    const fileFd = new FormData();
    fileFd.append('file', new Blob([sampleImg], { type: 'image/png' }), 'kv-master-1212.png');
    const uploadRes = await fetch(`${API_BASE}/api/deals/${deal1.id}/files`, {
      method: 'POST',
      headers: authHeaders,
      body: fileFd,
    });
    const uploadedFile = await uploadRes.json();

    assertCond(
      receivedWebPushes.length >= 1 &&
        receivedWebPushes[0].encoding === 'aes128gcm',
      'V6-08-REAL-WEBPUSH-DISPATCHED',
      'Freelancer giao tệp -> @bot mã hóa aes128gcm và bắn Web Push thực tế tới thiết bị của Customer!',
    );

    const shieldTiles = await httpJson(
      `/api/public/rooms/${deal1.roomCode}/files/${uploadedFile.id}/shield-tiles`,
      { headers: guestHeaders },
    );
    assertCond(
      shieldTiles.status === 200 &&
        shieldTiles.body.gridCols === 4 &&
        shieldTiles.body.tileOrder.length === 16 &&
        shieldTiles.body.buyerFingerprint.includes('Chị Hương'),
      'V6-09-SCRAMBLED-4X4-TILES',
      'Trả về lưới 4x4 (16 mảnh xáo trộn chống F12) kèm dấu định danh người mua khắc trên ảnh',
    );

    // Chấm 5 vị trí khác nhau trên ảnh -> Tổng diện tích lộ ra luôn < 8%, điểm thứ 6 bị chặn HTTP 429!
    let fifthLoupe = null;
    for (const [nx, ny] of [[0.1, 0.1], [0.3, 0.3], [0.5, 0.5], [0.7, 0.7], [0.9, 0.9]]) {
      const r = await httpJson(`/api/public/rooms/${deal1.roomCode}/files/${uploadedFile.id}/loupe`, {
        method: 'POST', headers: guestHeaders, body: JSON.stringify({ nx, ny }),
      });
      fifthLoupe = r.body;
    }
    const sixthBlocked = await httpJson(`/api/public/rooms/${deal1.roomCode}/files/${uploadedFile.id}/loupe`, {
      method: 'POST', headers: guestHeaders, body: JSON.stringify({ nx: 0.1, ny: 0.9 }),
    });
    const revisitFirstFree = await httpJson(`/api/public/rooms/${deal1.roomCode}/files/${uploadedFile.id}/loupe`, {
      method: 'POST', headers: guestHeaders, body: JSON.stringify({ nx: 0.1, ny: 0.1 }),
    });
    assertCond(
      fifthLoupe?.probesUsed === 5 &&
        fifthLoupe?.exposedAreaPercent < 8.0 &&
        sixthBlocked.status === 429 &&
        revisitFirstFree.status === 200,
      'V6-10-LOUPE-SPATIAL-BUDGET-CAP',
      `Kính lúp soi 5 điểm nét gốc chỉ bộc lộ ${fifthLoupe?.exposedAreaPercent}% (< 8%) diện tích ảnh và chặn điểm thứ 6 bằng HTTP 429!`,
    );

    // HẠNG MỤC 4A: KIỂM ĐỊNH BILL GIẢ & ĐỐI SOÁT < 15 PHÚT QUA MÃ GIAO DỊCH
    console.log('\n[V6-PAYMENT-SLA] Kiểm tra bắt Bill giả Photoshop & Đối soát thanh toán < 15 phút...');
    await httpJson(`/api/public/rooms/${deal1.roomCode}/accept-preview`, {
      method: 'POST',
      headers: guestHeaders,
    });

    // Khách thử tải lên ảnh biên lai có chữ ký chỉnh sửa Photoshop
    const fakeBillBuf = await createPhotoshopTaggedReceiptBuffer();
    const fakeClaimFd = new FormData();
    fakeClaimFd.append('claimedAmount', '1600000');
    fakeClaimFd.append('receipt', new Blob([fakeBillBuf], { type: 'image/png' }), 'fake-bill.png');
    const fakeClaimRes = await fetch(
      `${API_BASE}/api/public/rooms/${deal1.roomCode}/payment-claims`,
      { method: 'POST', headers: guestHeaders, body: fakeClaimFd },
    );
    const fakeClaimBody = await fakeClaimRes.json();
    assertCond(
      fakeClaimBody.forensicVerdict === 'SUSPECTED_FAKE_RECEIPT' &&
        fakeClaimBody.reconciliationStatus === 'REJECTED_FAKE_OR_INVALID',
      'V6-11-FAKE-BILL-BLOCKED',
      '@bot phát hiện dấu vết chỉnh sửa Photoshop trên biên lai giả, giữ khóa Két và gửi cảnh báo pháp lý rõ ràng',
    );

    // Khách chuyển tiền thật nhưng QUÊN ghi mã PVxxxxxx, chỉ nhập mã giao dịch FT... -> @bot tự động gọi API ngân hàng đối soát và mở khóa Két (< 15 phút)!
    const realBankRef = `FT2699${runTag}`;
    mockSepayTransactions = [
      {
        id: `tx-api-${runTag}`,
        account_number: '0977889900',
        amount_in: 1600000,
        transaction_content: 'CHI HUONG CHUYEN TIEN QUEN MA PHONG',
        reference_number: realBankRef,
        bank_brand_name: 'MBBank',
      },
    ];
    const autoPollClaim = await httpJson(
      `/api/public/rooms/${deal1.roomCode}/payment-claims`,
      {
        method: 'POST',
        headers: guestHeaders,
        body: JSON.stringify({
          claimedAmount: 1600000,
          bankRefCode: realBankRef,
          transferNoteRaw: 'CHI HUONG CHUYEN TIEN QUEN MA PHONG',
        }),
      },
    );
    const room1AfterPoll = await httpJson(`/api/deals/${deal1.id}`, {
      headers: authHeaders,
    });
    assertCond(
      autoPollClaim.status === 200 &&
        autoPollClaim.body.reconciliationStatus === 'MATCHED_AUTO_UNLOCKED' &&
        room1AfterPoll.body.dealStatus === 'COMPLETED_UNLOCKED',
      'V6-11B-AUTO-API-RECONCILE-UNLOCK',
      'Freelancer không bấm xác nhận nhưng @bot chủ động đối soát API mã giao dịch FT... và TỰ ĐỘNG MỞ KHÓA Két trong < 15 phút!',
    );

    // HẠNG MỤC 4B: ĐÁNH GIÁ 1-5 SAO SHOPEE/GRAB + KHÁNG CÁO & TRỌNG TÀI @BOT
    console.log('\n[V6-REVIEWS-ARBITRATOR] Kiểm tra đánh giá 5★ kèm ảnh & Trọng tài @bot tự xóa đánh giá 1★ vu khống...');
    const rev1Fd = new FormData();
    rev1Fd.append('starRating', '5');
    rev1Fd.append('quickTags', JSON.stringify(['Giao đúng hạn cam kết', 'Đúng brief & chất lượng sắc nét']));
    rev1Fd.append('commentText', 'Thiết kế rất đẹp, đúng hạn, giao tiếp chuyên nghiệp!');
    rev1Fd.append('images', new Blob([sampleImg], { type: 'image/png' }), 'ket-qua-1.png');
    const rev1Res = await fetch(
      `${API_BASE}/api/public/rooms/${deal1.roomCode}/reviews`,
      { method: 'POST', headers: guestHeaders, body: rev1Fd },
    );
    const rev1Body = await rev1Res.json();
    assertCond(
      rev1Res.status === 201 &&
        rev1Body.freelancerRating.ratingAvg === 5 &&
        rev1Body.review.imageUrls.length === 1,
      'V6-12-SHOPEE-5STAR-REVIEW',
      'Khách hàng đánh giá 5 sao kèm Tag nhanh + Ảnh xác thực thành công (Điểm trung bình: 5.0★)',
    );

    // Tạo Phòng #2: Freelancer giao đúng hạn (chỉ sau vài giây so với hạn 3 ngày), khách nghiệm thu & mở khóa,
    // nhưng khách đòi làm thêm ngoài hợp đồng không được nên đánh giá 1 sao vu khống "Giao trễ hạn deadline, thiếu file"!
    const room2Res = await httpJson('/api/deals', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Thiết kế Banner Shopee Mall',
        clientName: 'Khách Khó Tính',
        baseAmount: 900000,
        deadlineDays: 3,
        deliverables: ['01 Banner Shopee Mall'],
        customPin: '7979',
      }),
    });
    const deal2 = room2Res.body;
    const join2 = await httpJson('/api/public/rooms/join', {
      method: 'POST',
      body: JSON.stringify({
        roomCode: deal2.roomCode,
        pin: '7979',
        participantKey: `pk_unfair_${runTag}`,
        displayName: 'Khách Đòi Free',
      }),
    });
    const guest2Headers = { 'x-room-token': join2.body.roomAccessToken };

    await httpJson(`/api/public/rooms/${deal2.roomCode}/confirm`, {
      method: 'POST',
      headers: guest2Headers,
    });
    const f2Fd = new FormData();
    f2Fd.append('file', new Blob([sampleImg], { type: 'image/png' }), 'shopee-banner.png');
    await fetch(`${API_BASE}/api/deals/${deal2.id}/files`, {
      method: 'POST',
      headers: authHeaders,
      body: f2Fd,
    });
    await httpJson(`/api/public/rooms/${deal2.roomCode}/accept-preview`, {
      method: 'POST',
      headers: guest2Headers,
    });
    await httpJson(`/api/deals/${deal2.id}/confirm-bank-receipt`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ amount: 900000 }),
    });

    // Khách gửi đánh giá 1 sao vu khống sai sự thật -> Kéo điểm trung bình của Freelancer từ 5.0 tụt xuống 3.0!
    const unfairRev = await httpJson(`/api/public/rooms/${deal2.roomCode}/reviews`, {
      method: 'POST',
      headers: guest2Headers,
      body: JSON.stringify({
        starRating: 1,
        quickTags: ['Bàn giao chậm tiến độ'],
        commentText: 'Làm ăn trễ hạn deadline, giao thiếu file không chịu sửa!',
      }),
    });
    assertCond(
      unfairRev.status === 201 && unfairRev.body.freelancerRating.ratingAvg === 3,
      'V6-13-UNFAIR-1STAR-DRAG',
      'Đánh giá 1★ vu khống tạm thời kéo điểm trung bình của Freelancer từ 5.0★ xuống 3.0★',
    );

    // Freelancer mở Chatbot Trọng tài @bot kháng cáo (Lượt 1: Mở biên bản đối chiếu -> Lượt 2: Chốt phán quyết)
    const appealTurn1 = await httpJson(
      `/api/reviews/${unfairRev.body.review.id}/appeal/chat`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          message: 'Em bàn giao ngay trong ngày đầu tiên sớm hơn hạn 3 ngày và khách đã ký nghiệm thu đủ tệp.',
          finalizeVerdict: false,
        }),
      },
    );
    assertCond(
      appealTurn1.status === 200 &&
        appealTurn1.body.appeal.arbitrationStatus === 'CHATTING' &&
        appealTurn1.body.appeal.chatTranscript.length === 2,
      'V6-14-ARBITRATOR-CHAT-OPEN',
      'Chatbot Trọng tài @bot mở phiên hội thoại và trích xuất Sổ cái Sự thật Bất biến từ MySQL',
    );

    const appealTurn2 = await httpJson(
      `/api/reviews/${unfairRev.body.review.id}/appeal/chat`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          message: 'Đề nghị Trọng tài @bot ra phán quyết công tâm khôi phục điểm cho em.',
          finalizeVerdict: true,
        }),
      },
    );
    assertCond(
      appealTurn2.status === 200 &&
        appealTurn2.body.appeal.arbitrationStatus === 'UPHELD_REVIEW_REMOVED' &&
        appealTurn2.body.review.reviewStatus === 'REMOVED_BY_BOT_ARBITRATION' &&
        appealTurn2.body.freelancerRating.ratingAvg === 5 &&
        appealTurn2.body.freelancerRating.ratingCount === 1,
      'V6-15-AUTO-REMOVE-AND-RESTORE-5STAR',
      'Trọng tài @bot phát hiện đánh giá sai sự thật khách quan -> Tự động XÓA đánh giá 1★ và KHÔI PHỤC điểm uy tín về lại 5.0★!',
    );

    console.log(
      `\n[V6 UPGRADE E2E SUITE PASSED]: ${resultsLedger.length}/${resultsLedger.length} CHECKS GREEN!`,
    );
  } finally {
    mockExternalServer.close();
  }
}

runV7UpgradeSuite().catch((err) => {
  console.error('\n[V6 UPGRADE E2E SUITE FAILED]:', err);
  process.exit(1);
});
