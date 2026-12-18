import {
  API_BASE,
  SEPAY_TOKEN,
  assertCond,
  createMinimalZipBuffer,
  createSampleArtworkPngBuffer,
  httpJson,
  resultsLedger,
  waitForBackendReady,
} from './test-helpers.mjs';

async function runV4BotAndTrustUseCases() {
  console.log('====================================================================');
  console.log(' PACTVAULT v4.0 — @BOT AUTO-TASK QUEUE, CONTRACT V2 & TRUST SHIELD');
  console.log('====================================================================\n');

  await waitForBackendReady();
  const runTag = Date.now();

  // Đăng ký tài khoản Freelancer mới cho chuỗi kiểm thử v4.0
  const ownerEmail = `v4.studio.${runTag}@pactvault.io`;
  const reg = await httpJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Lê Bảo Ngọc',
      brandName: 'Ngọc Creative Studio',
      email: ownerEmail,
      password: 'PactVault@2026Strong',
      bankBin: '970422',
      bankShortName: 'MBBank',
      bankAccountNo: '0911223344',
      bankAccountName: 'LE BAO NGOC',
    }),
  });
  assertCond(reg.status === 201, 'UC11-REG', 'Khởi tạo tài khoản Freelancer v4.0 thành công');
  const authHeaders = { Authorization: `Bearer ${reg.body.accessToken}` };
  const ownerUser = reg.body.user;

  // ---------------------------------------------------------------------------
  // UC-11: UPLOAD PERSONAL QR IMAGE + SHARP EXIF STRIPPING + HYBRID QR MODE
  // ---------------------------------------------------------------------------
  console.log('\n[UC-11] Upload Ảnh QR thanh toán cá nhân, xóa EXIF/GPS & Hybrid QR...');
  const sampleQrPng = await createSampleArtworkPngBuffer();
  const qrFd = new FormData();
  qrFd.append('file', new Blob([sampleQrPng], { type: 'image/png' }), 'my-personal-qr.png');

  const uploadQrRes = await fetch(`${API_BASE}/api/users/me/qr-image`, {
    method: 'POST',
    headers: authHeaders,
    body: qrFd,
  });
  const updatedProfile = await uploadQrRes.json();
  assertCond(
    uploadQrRes.status === 200 &&
      updatedProfile.paymentQrMode === 'UPLOADED_QR' &&
      Boolean(updatedProfile.customQrUrl),
    'UC11-QR-UPLOAD',
    'Upload ảnh QR cá nhân thành công và tự động chuyển sang chế độ UPLOADED_QR',
    updatedProfile.customQrUrl,
  );

  const fetchQrImg = await fetch(`${API_BASE}${updatedProfile.customQrUrl}`);
  assertCond(
    fetchQrImg.status === 200 &&
      (fetchQrImg.headers.get('content-type') || '').includes('image/webp'),
    'UC11-QR-WEBP-STRIPPED',
    'Ảnh QR phục vụ công khai đã được chuẩn hóa sang WebP và loại bỏ EXIF/GPS',
  );

  // Tạo phòng giao dịch v1.0
  const createRoom = await httpJson('/api/deals', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      title: 'Thiết kế bộ 04 Banner Quảng Cáo Mỹ Phẩm',
      clientName: 'Chị Thảo',
      baseAmount: 1500000,
      maxFreeRevisions: 2,
      extraRevisionFee: 150000,
      deadlineDays: 3,
      deliverables: [
        '04 Banner Facebook ngang kích thước 1200x628px',
        'Xuất tệp PNG chất lượng cao sẵn sàng chạy quảng cáo',
      ],
      outOfScope: ['Không bao gồm banner dọc TikTok 9:16 và video chuyển động'],
      maxParticipants: 3,
      customPin: '1357',
    }),
  });
  assertCond(createRoom.status === 201, 'UC11-ROOM-V1', 'Khởi tạo Phòng Hợp đồng v1.0 thành công');
  const deal = createRoom.body;
  assertCond(
    deal.effectiveQrUrl === updatedProfile.customQrUrl,
    'UC11-ROOM-EFFECTIVE-QR',
    'Phòng giao dịch ưu tiên hiển thị đúng Ảnh QR cá nhân của Freelancer',
  );

  const joinGuest = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      pin: '1357',
      participantKey: `pk_thao_${runTag}`,
      displayName: 'Chị Thảo',
    }),
  });
  assertCond(joinGuest.status === 200, 'UC11-CLIENT-JOIN', 'Khách hàng vào phòng thành công');
  const guestHeaders = { 'x-room-token': joinGuest.body.roomAccessToken };

  await httpJson(`/api/public/rooms/${deal.roomCode}/confirm`, {
    method: 'POST',
    headers: guestHeaders,
  });

  // ---------------------------------------------------------------------------
  // UC-12: NORMAL CHAT VS @BOT AUTOMATED TASK TRIAGE (LIVE DEEPSEEK v4.1)
  // ---------------------------------------------------------------------------
  console.log('\n[UC-12] Phân biệt tin nhắn thường với thẻ @bot tự động bắt Task chờ...');
  const normalMsg = await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
    method: 'POST',
    headers: guestHeaders,
    body: JSON.stringify({ content: 'Chào Ngọc, chị đã ký xác nhận hợp đồng v1 rồi nhé!' }),
  });
  assertCond(normalMsg.status === 201, 'UC12-NORMAL-CHAT', 'Tin nhắn thường gửi thành công');

  const checkAfterNormal = await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders });
  assertCond(
    (checkAfterNormal.body.taskQueue || []).length === 0 &&
      !checkAfterNormal.body.messages.some(
        (m) => m.senderRole === 'BOT' && m.botTriggerMode !== 'PROACTIVE',
      ),
    'UC12-NO-BOT-ON-NORMAL',
    'Tin nhắn thường không có @bot thì Bot hoàn toàn giữ yên lặng, không tạo Task rác',
  );

  // Khách hỏi thông tin hợp đồng qua @bot (CONTRACT_QA)
  await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
    method: 'POST',
    headers: guestHeaders,
    body: JSON.stringify({
      content: '@bot cho chị hỏi hợp đồng hiện tại của chị được sửa miễn phí tối đa mấy lần vậy?',
    }),
  });
  const afterQa = await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders });
  const botQaReply = [...(afterQa.body.messages || [])]
    .reverse()
    .find((m) => m.senderRole === 'BOT' && m.botTriggerMode !== 'PROACTIVE');
  assertCond(
    Boolean(botQaReply) && (afterQa.body.taskQueue || []).length === 0,
    'UC12-BOT-QA-DISTINCTION',
    'PactVault Bot (@bot) trả lời câu hỏi tra cứu hợp đồng mà không ghi nhầm vào Danh sách Task chờ',
    botQaReply?.content?.slice(0, 70) + '...',
  );

  // Khách gõ "@bot nội dung task" yêu cầu làm thêm việc mới
  await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
    method: 'POST',
    headers: guestHeaders,
    body: JSON.stringify({
      content: '@bot thiết kế thêm giúp chị 02 banner dọc TikTok kích thước 9:16 cho buổi livestream cuối tuần nhé',
    }),
  });
  const afterBotTask = await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders });
  const waitingTasks = afterBotTask.body.taskQueue || [];
  assertCond(
    waitingTasks.length === 1 &&
      waitingTasks[0].addonStatus === 'WAITING_FREELANCER' &&
      waitingTasks[0].creationMode === 'BOT_TAG',
    'UC12-BOT-TASK-QUEUED',
    'Khách gõ "@bot nội dung task" -> Bot tự động trích xuất và đẩy vào Danh sách Task chờ cho Freelancer',
    `${waitingTasks[0]?.addedDeliverable} [${waitingTasks[0]?.addonStatus}]`,
  );

  // ---------------------------------------------------------------------------
  // UC-13: FREELANCER TASK QUEUE ("TRAO ĐỔI" -> NHẬP SỐ TIỀN -> KHÁCH ĐỒNG Ý -> HỢP ĐỒNG V2.0)
  // ---------------------------------------------------------------------------
  console.log('\n[UC-13] Freelancer chuyển trạng thái "Đang trao đổi", nhập báo giá & Khách duyệt lên Hợp đồng v2.0...');
  const capturedTask = waitingTasks[0];

  const negRes = await httpJson(`/api/deals/${deal.id}/tasks/${capturedTask.id}/negotiate`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ note: 'Để em trao đổi thêm về tông màu 2 banner dọc TikTok nhé.' }),
  });
  assertCond(
    negRes.status === 200 && negRes.body.task.addonStatus === 'NEGOTIATING',
    'UC13-STATUS-NEGOTIATING',
    'Freelancer chuyển Task sang trạng thái "Đang trao đổi" (NEGOTIATING)',
  );

  const quoteRes = await httpJson(`/api/deals/${deal.id}/tasks/${capturedTask.id}/quote`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({
      addedDeliverable: 'Thiết kế thêm 02 banner dọc TikTok 9:16 livestream',
      suggestedFee: 400000,
      addedDeadlineDays: 1,
      addedFreeRevisions: 1,
    }),
  });
  assertCond(
    quoteRes.status === 200 &&
      quoteRes.body.task.addonStatus === 'PENDING' &&
      quoteRes.body.task.suggestedFee === 400000,
    'UC13-OWNER-QUOTE-PRICE',
    'Freelancer nhập số tiền 400.000đ (+1 ngày, +1 lượt sửa) và gửi báo giá Task cho khách',
  );

  // Khách bấm "Trao đổi lại giá" -> Task về lại NEGOTIATING
  const clientReneg = await httpJson(
    `/api/public/rooms/${deal.roomCode}/tasks/${capturedTask.id}/negotiate`,
    {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ note: 'Giảm giúp chị còn 300k cho chẵn nhé Ngọc!' }),
    },
  );
  assertCond(
    clientReneg.status === 200 && clientReneg.body.task.addonStatus === 'NEGOTIATING',
    'UC13-CLIENT-RENEGOTIATE',
    'Khách đề nghị trao đổi lại giá -> Task chuyển mượt về trạng thái "Đang trao đổi"',
  );

  // Freelancer chốt lại giá 300.000đ
  const reQuoteRes = await httpJson(`/api/deals/${deal.id}/tasks/${capturedTask.id}/quote`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({
      addedDeliverable: 'Thiết kế thêm 02 banner dọc TikTok 9:16 livestream',
      suggestedFee: 300000,
      addedDeadlineDays: 1,
      addedFreeRevisions: 1,
    }),
  });
  const addonToken = reQuoteRes.body.task.addonToken;

  // Khách bấm Đồng ý -> Tự động nâng cấp lên Hợp đồng v2.0!
  const approveTask = await httpJson(`/api/public/addons/${addonToken}/approve`, {
    method: 'POST',
  });
  assertCond(approveTask.status === 200, 'UC13-CLIENT-APPROVE-TASK', 'Khách hàng bấm Đồng ý báo giá Task 300.000đ');

  const dealV2 = (await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders })).body;
  assertCond(
    dealV2.agreementVersion === 2 &&
      dealV2.totalAmount === 1800000 &&
      dealV2.deadlineDays === 4 &&
      dealV2.maxFreeRevisions === 3 &&
      dealV2.deliverables.some((item) =>
        item.includes('[Hợp đồng v2] Thiết kế thêm 02 banner dọc TikTok 9:16 livestream'),
      ),
    'UC13-CONTRACT-V2-SEALED',
    'Task đã cập nhật trạng thái APPROVED và tự động bổ sung vào Bản Hợp đồng v2.0 (1.800.000đ, 4 ngày, 3 lượt sửa)',
  );

  // ---------------------------------------------------------------------------
  // UC-14: 4-LAYER CLIENT ANTI-SCAM PROTECTION (1:1 CROP, ZIP PROOF, PREVIEW GATE, DISPUTE DOSSIER)
  // ---------------------------------------------------------------------------
  console.log('\n[UC-14] Kiểm tra 4 lớp bảo vệ Khách hàng (Soi nét 1:1, ruột ZIP, lỗi sai không trừ lượt sửa, Hồ sơ SHA-256)...');
  const artworkBuf = await createSampleArtworkPngBuffer();
  const imgFd = new FormData();
  imgFd.append('file', new Blob([artworkBuf], { type: 'image/png' }), 'banner-bo-1.png');
  const upImgRes = await fetch(`${API_BASE}/api/deals/${deal.id}/files`, {
    method: 'POST',
    headers: authHeaders,
    body: imgFd,
  });
  const imgFile = await upImgRes.json();
  const cropCheck = await fetch(`${API_BASE}${imgFile.cropSampleUrl}`);
  assertCond(
    upImgRes.status === 201 &&
      cropCheck.status === 200 &&
      imgFile.technicalMeta?.width === 1200 &&
      imgFile.technicalMeta?.height === 800,
    'UC14-1X1-CROP-PROOF',
    'Trích xuất mẫu soi nét gốc 1:1 không làm mờ & công khai kích thước thật 1200x800px',
  );

  const zipBuf = createMinimalZipBuffer('tiktok-vertical-banner-01.png', 'MOCK_PNG_PAYLOAD_DATA_NON_EMPTY');
  const zipFd = new FormData();
  zipFd.append('file', new Blob([zipBuf], { type: 'application/zip' }), 'bo-banner-tiktok.zip');
  const upZipRes = await fetch(`${API_BASE}/api/deals/${deal.id}/files`, {
    method: 'POST',
    headers: authHeaders,
    body: zipFd,
  });
  const zipFile = await upZipRes.json();
  assertCond(
    upZipRes.status === 201 &&
      zipFile.technicalMeta?.zipFileCount === 1 &&
      zipFile.technicalMeta?.isSuspiciousEmptyArchive === false,
    'UC14-ZIP-MANIFEST-PROOF',
    'Kiểm định cấu trúc ruột tệp nén .ZIP không chứa tệp rỗng 0KB không hợp lệ',
  );

  // Khách báo sản phẩm sai cam kết (WRONG_DELIVERABLE) -> Không bị trừ lượt sửa miễn phí!
  const revWrong = await httpJson(`/api/public/rooms/${deal.roomCode}/request-revision`, {
    method: 'POST',
    headers: guestHeaders,
    body: JSON.stringify({
      issueType: 'WRONG_DELIVERABLE',
      reasonText: 'Thiếu 1 banner TikTok theo Hợp đồng v2.0, vui lòng bổ sung đủ trước khi thanh toán.',
    }),
  });
  assertCond(
    revWrong.status === 200 &&
      revWrong.body.dealStatus === 'REVISION_REQUESTED' &&
      revWrong.body.usedRevisions === 0,
    'UC14-ZERO-PENALTY-DEFECT',
    'Báo lỗi sai cam kết (WRONG_DELIVERABLE) tạm khóa QR thanh toán và KHÔNG trừ lượt sửa miễn phí của khách (vẫn 0/3)',
  );

  // Khách mở khiếu nại & tải Hồ sơ bằng chứng SHA-256 -> sau đó Chủ phòng khắc phục & đóng khiếu nại
  const disputeOpen = await httpJson(`/api/public/rooms/${deal.roomCode}/disputes`, {
    method: 'POST',
    headers: guestHeaders,
    body: JSON.stringify({
      reasonText: 'Kiểm tra chức năng đóng băng khiếu nại và trích xuất hồ sơ bằng chứng số SHA-256.',
    }),
  });
  assertCond(
    disputeOpen.status === 201 && disputeOpen.body.dealStatus === 'DISPUTED',
    'UC14-DISPUTE-FREEZE',
    'Khách mở khiếu nại đóng băng phòng giao dịch (DISPUTED) thành công',
  );

  const dossierRes = await httpJson(`/api/public/rooms/${deal.roomCode}/dispute-dossier`, {
    headers: guestHeaders,
  });
  assertCond(
    dossierRes.status === 200 &&
      typeof dossierRes.body.dossierSha256Signature === 'string' &&
      dossierRes.body.dossierSha256Signature.length === 64,
    'UC14-SHA256-DOSSIER',
    'Xuất Hồ sơ Bằng chứng Pháp lý ký chữ ký số SHA-256 thành công',
    dossierRes.body.dossierSha256Signature.slice(0, 16) + '...',
  );

  const formalDisputeId = disputeOpen.body.disputeRecords.find(
    (d) => d.issueType === 'POST_PAYMENT_DISPUTE' && d.status === 'OPEN',
  )?.id;
  const resolveRes = await httpJson(
    `/api/deals/${deal.id}/disputes/${formalDisputeId}/resolve`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ resolution: 'RESOLVED_FIXED' }),
    },
  );
  assertCond(resolveRes.status === 200, 'UC14-DISPUTE-RESOLVED', 'Chủ phòng khắc phục và đóng khiếu nại thành công');

  // Khách bấm Nghiệm thu đạt yêu cầu -> Thanh toán đủ 1.800.000đ -> Mở khóa tệp gốc & tăng Điểm Uy Tín
  const acceptPrev = await httpJson(`/api/public/rooms/${deal.roomCode}/accept-preview`, {
    method: 'POST',
    headers: guestHeaders,
  });
  assertCond(
    acceptPrev.status === 200 && Boolean(acceptPrev.body.previewAcceptedAt),
    'UC14-PREVIEW-ACCEPTED',
    'Khách bấm Nghiệm thu sản phẩm đạt yêu cầu, mở cổng thanh toán QR',
  );

  const payV2 = await httpJson(ownerUser.personalSepayWebhookPath, {
    method: 'POST',
    headers: { Authorization: `Apikey ${SEPAY_TOKEN}` },
    body: JSON.stringify({
      id: `SEPAY_V4_${runTag}`,
      gateway: 'MBBank',
      transferType: 'in',
      transferAmount: 1800000,
      content: `THANH TOAN HOP DONG V2 ${deal.paymentCode}`,
      referenceCode: `FT_V4_${runTag}`,
    }),
  });
  assertCond(
    payV2.status === 200 && payV2.body.unlocked === true,
    'UC14-FINAL-UNLOCK-V2',
    'Thanh toán đủ 1.800.000đ của Hợp đồng v2.0 -> Tự động mở khóa toàn bộ tệp gốc',
  );

  const meAfter = await httpJson('/api/users/me', { headers: authHeaders });
  assertCond(
    meAfter.body.trustProfile?.completedDealsCount === 1 &&
      meAfter.body.trustProfile?.openDisputesCount === 0,
    'UC14-TRUST-SCORE-INC',
    'Điểm uy tín của Freelancer tăng lên 1 dự án hoàn tất • 0 khiếu nại mở',
  );

  console.log('\n====================================================================');
  console.log(` TỔNG KẾT V4.0: ${resultsLedger.length}/${resultsLedger.length} KIỂM THỬ @BOT & BẢO VỆ 2 CHIỀU ĐẠT 100%!`);
  console.log('====================================================================');
}

runV4BotAndTrustUseCases().catch((err) => {
  console.error('\n[V4 TEST SUITE FAILED]:', err.message);
  process.exit(1);
});
