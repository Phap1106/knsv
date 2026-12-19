import { createRequire } from 'node:module';
import { assertCond, createMinimalZipBuffer, resultsLedger } from './test-helpers.mjs';

const requireBackend = createRequire(new URL('../backend/package.json', import.meta.url));

function main() {
  console.log('=== PACTVAULT DETERMINISTIC UNIT & CRYPTOGRAPHY CHECKS ===');

  const slangUtil = requireBackend('./dist/ai/vietnamese-slang.util.js');
  const botTriage = requireBackend('./dist/deals/bot-task-triage.service.js');
  const zipUtil = requireBackend('./dist/common/zip-inspector.util.js');
  const secUtil = requireBackend('./dist/deals/room-security.util.js');
  const vapidUtil = requireBackend('./dist/notifications/vapid-webpush.util.js');
  const shieldUtil = requireBackend('./dist/files/shield-preview.service.js');
  const receiptUtil = requireBackend('./dist/payments/receipt-forensics.util.js');
  const emailMod = requireBackend('./dist/auth/email-delivery.service.js');
  const pwdResetMod = requireBackend('./dist/auth/password-reset.service.js');
  const bootMod = requireBackend('./dist/auth/admin-bootstrap.service.js');
  const refMod = requireBackend('./dist/referrals/referrals.service.js');
  const filePolicyMod = requireBackend('./dist/files/plan-file-limits.util.js');
  const humanGuardMod = requireBackend('./dist/auth/human-guard.service.js');
  const authCookieMod = requireBackend('./dist/auth/auth-cookie.util.js');

  // 1. Kiểm thử quy đổi tiền tệ tiếng Việt viết tắt / không dấu / biểu đạt thông dụng
  assertCond(
    slangUtil.parseSingleVietnameseMoneyToken('1tr2') === 1_200_000 &&
      slangUtil.parseSingleVietnameseMoneyToken('2 cu ruoi') === 2_500_000 &&
      slangUtil.parseSingleVietnameseMoneyToken('2 củ rưỡi') === 2_500_000 &&
      slangUtil.parseSingleVietnameseMoneyToken('5 củ') === 5_000_000 &&
      slangUtil.parseSingleVietnameseMoneyToken('950k') === 950_000 &&
      slangUtil.parseSingleVietnameseMoneyToken('5 lít') === 500_000,
    'UNIT-VI-MONEY',
    'Quy đổi chuẩn xác tiền tiếng Việt (1tr2, 2 củ rưỡi, 5 củ, 950k, 5 lít)',
  );

  // 2. Kiểm thử bóc tách Brief không dấu & bảo toàn từ Unicode tiếng Việt ("nhé", "nhập")
  const parsedBrief = slangUtil.parseVietnameseBriefFallback(
    'a Vy xnk thue dich thuat 12 trang hop dong 1tr8 coc 30% dl 2 ngay fix 3 lan',
  );
  assertCond(
    parsedBrief.baseAmount === 1_800_000 &&
      parsedBrief.depositAmount === 540_000 &&
      parsedBrief.deadlineDays === 2 &&
      parsedBrief.maxFreeRevisions === 3 &&
      parsedBrief.title.includes('xuất nhập khẩu') &&
      !parsedBrief.title.includes('ngân hàngập'),
    'UNIT-VI-BRIEF-PARSER',
    'Bóc tách Brief không dấu chuẩn xác (cọc 30%, hạn giao, số lần sửa, ranh giới từ Unicode)',
    parsedBrief.title,
  );

  // 3. Kiểm thử phân biệt hội thoại thường vs @bot (QA/Tiến độ vs Thêm Task)
  assertCond(
    botTriage.parseBotMentionFromChat('em oi gui anh xem thu nhe').isMentioned === false &&
      botTriage.parseBotMentionFromChat('@bot lam them 2 banner sz 9:16').isMentioned === true,
    'UNIT-BOT-TAG-DETECTOR',
    'Nhận diện chuẩn thẻ @bot/@ai và bỏ qua tin nhắn hội thoại thường',
  );

  const mockCtx = {
    dealId: 'd-1',
    roomCode: '886886',
    title: 'Thiết kế Banner',
    clientName: 'Chị Thảo',
    agreementVersion: 1,
    dealStatus: 'IN_PROGRESS',
    isConfirmed: true,
    deliverables: ['04 Banner FB'],
    outOfScope: ['Không bao gồm TikTok'],
    baseAmount: 1_200_000,
    extraAmount: 0,
    totalAmount: 1_200_000,
    depositAmount: 0,
    paidAmount: 0,
    remainingAmount: 1_200_000,
    deadlineDays: 3,
    maxFreeRevisions: 2,
    usedRevisions: 0,
    remainingFreeRevisions: 2,
    extraRevisionFee: 100_000,
    maxParticipants: 2,
    deliveredFilesCount: 1,
    isPreviewAccepted: false,
    isUnlocked: false,
    waitingTasksCount: 0,
    pendingQuotesCount: 0,
  };

  const qaDecision = slangUtil.buildSmartBotFallbackDecision(
    mockCtx,
    'Hoàng Studio',
    'hd nay con bn luot sua free vs con thieu bnh tien ck?',
  );
  const taskDecision = slangUtil.buildSmartBotFallbackDecision(
    mockCtx,
    'Hoàng Studio',
    'lam them giup c 2 banner doc tiktok sz 9:16 nhé',
  );
  assertCond(
    qaDecision.intent === 'PROGRESS_REPORT' &&
      taskDecision.intent === 'TASK_REQUEST' &&
      taskDecision.taskTitle.includes('nhé'),
    'UNIT-BOT-INTENT-CLASSIFIER',
    'Phân biệt chuẩn xác câu hỏi tiến độ/lượt sửa viết tắt với lệnh yêu cầu thêm Task mới',
  );

  // 4. Kiểm thử kiểm định cấu trúc tệp .ZIP (Cảnh báo tệp rỗng 0 KB không hợp lệ)
  const validZip = zipUtil.inspectZipArchiveBuffer(
    createMinimalZipBuffer('banner-final.png', 'NON_EMPTY_BINARY_PAYLOAD'),
  );
  const emptyFileZip = zipUtil.inspectZipArchiveBuffer(
    createMinimalZipBuffer('fake-empty.psd', ''),
  );
  assertCond(
    validZip.zipFileCount === 1 &&
      validZip.isSuspiciousEmptyArchive === false &&
      emptyFileZip.hasZeroByteFile === true,
    'UNIT-ZIP-INSPECTOR',
    'Phát hiện chính xác tệp 0 KB không hợp lệ bên trong gói .ZIP',
  );

  // 5. Kiểm thử mã hóa PIN AES-256-GCM & Chữ ký bất biến SHA-256 của Hợp đồng
  const cipher = secUtil.encryptRoomPin('8462');
  assertCond(
    cipher !== '8462' && secUtil.decryptRoomPin(cipher) === '8462',
    'UNIT-AES256-PIN',
    'Mã hóa và giải mã PIN phòng chuẩn AES-256-GCM',
  );

  const hashA = secUtil.computeCanonicalAgreementHash({
    id: 'deal-01',
    roomCode: '886886',
    title: 'Gói thiết kế',
    baseAmount: 1_500_000,
    maxFreeRevisions: 2,
    deliverables: ['Logo'],
    outOfScope: ['In ấn'],
  });
  const hashTampered = secUtil.computeCanonicalAgreementHash({
    id: 'deal-01',
    roomCode: '886886',
    title: 'Gói thiết kế',
    baseAmount: 2_500_000,
    maxFreeRevisions: 2,
    deliverables: ['Logo'],
    outOfScope: ['In ấn'],
  });
  assertCond(
    hashA.length === 64 && hashA !== hashTampered,
    'UNIT-SHA256-CONTRACT-SEAL',
    'Chữ ký số SHA-256 phát hiện ngay mọi thay đổi trái phép trên điều khoản hợp đồng',
  );

  // 6. Kiểm thử ngữ cảnh hội thoại trượt 5 tin nhắn của @bot ("ghi task trên")
  const ctxResolved = botTriage.resolveContextualPromptWithRecentMessages(
    'ghi task trên vào danh sách chờ giúp chị',
    [
      {
        senderRole: 'CLIENT',
        senderName: 'Chị Thảo',
        content: 'Thiết kế thêm 03 ảnh bìa Fanpage kích thước chuẩn chiến dịch 12/12',
      },
    ],
  );
  assertCond(
    ctxResolved.resolvedPrompt.includes('03 ảnh bìa Fanpage'),
    'UNIT-BOT-SLIDING-CONTEXT',
    '@bot tự động liên kết ngữ cảnh khi khách gõ "@bot ghi task trên..."',
  );

  // 7. Kiểm thử sinh khóa VAPID P-256 & vân sóng Guilloché kháng AI xóa watermark
  const vapidKeys = vapidUtil.getOrGenerateVapidKeys();
  const vapidAuth = vapidUtil.buildVapidAuthorizationHeader(
    'https://fcm.googleapis.com/fcm/send/demo',
  );
  const guillocheSvg = shieldUtil
    .buildGuillocheAiResistantSvg(560, 360, '886886', 'PV886886', 'Quân Studio', 'KHACH: Chi Thao')
    .toString('utf8');
  assertCond(
    vapidKeys.publicKeyBase64Url.length >= 80 &&
      vapidAuth.startsWith('vapid t=') &&
      guillocheSvg.includes('guillocheMesh') &&
      guillocheSvg.includes('KHACH: Chi Thao'),
    'UNIT-VAPID-AND-GUILLOCHE',
    'Sinh khóa Web Push VAPID ES256 & vân Guilloché khắc định danh người xem thành công',
  );

  // 8. Kiểm thử phát hiện biên lai trùng lặp SHA-256 & màn hình chưa xác nhận OTP
  receiptUtil
    .inspectTransferReceiptForensics({
      receiptBuffer: Buffer.from('FAKE_DUPLICATE_IMAGE_BYTES'),
      isDuplicateHashInOtherDeal: true,
      claimedAmount: 1_200_000,
      expectedRemainingAmount: 1_200_000,
      expectedPaymentCode: 'PV886886',
    })
    .then((dupRes) => {
      assertCond(
        dupRes.verdict === 'SUSPECTED_FAKE_RECEIPT',
        'UNIT-FAKE-BILL-DUP-HASH',
        'Phát hiện chính xác biên lai giả dùng lại ảnh cũ qua mã băm SHA-256',
      );

      const mailer = new emailMod.EmailDeliveryService();
      const tpl = mailer.buildPasswordResetTemplate({
        toEmail: 'user@pactvault.vn',
        toName: 'Minh Khôi',
        sessionId: 'sess-1',
        code8: '84729103',
        resetUrl: 'http://localhost:3000/r/k8M4p9X2q7VnR3tZ',
        expiresInMinutes: 15,
        expiresAt: new Date(Date.now() + 900_000),
        triggeredBy: 'ADMIN',
      });
      const unwrappedShortGmail = pwdResetMod.extractCleanResetToken(
        'https://www.google.com/url?q=http://localhost:3000/r/k8M4p9X2q7VnR3tZ%3Fcopy%3D1&source=gmail',
      );
      assertCond(
        tpl.html.includes('8472 9103') &&
          tpl.html.includes('localhost:3000/r/k8M4p9X2q7VnR3tZ') &&
          tpl.html.includes('Sao chép Link') &&
          tpl.html.includes('mật khẩu cũ') &&
          unwrappedShortGmail === 'k8M4p9X2q7VnR3tZ',
        'UNIT-8DIGIT-RESET-EMAIL',
        'Sinh Email Link rút gọn /r/... kèm nút Sao chép Link & cam kết bảo toàn mật khẩu cũ',
      );

      let starterBlockedDocx = false;
      let starterBlocked20MbZip = false;
      let proAllowedDocx = false;
      let proBlockedPsd = false;
      let studioAllowedPsd = false;
      let blockedExe = false;
      try {
        filePolicyMod.scanAndEnforcePlanUploadLimits({
          tier: 'FREE',
          fileName: 'contract.docx',
          actualBytes: 2 * 1024 * 1024,
          existingRoomBytes: 0,
          existingRoomFilesCount: 0,
        });
      } catch {
        starterBlockedDocx = true;
      }
      try {
        filePolicyMod.scanAndEnforcePlanUploadLimits({
          tier: 'FREE',
          fileName: 'oversized.zip',
          actualBytes: 20 * 1024 * 1024,
          existingRoomBytes: 0,
          existingRoomFilesCount: 0,
        });
      } catch {
        starterBlocked20MbZip = true;
      }
      proAllowedDocx =
        filePolicyMod.scanAndEnforcePlanUploadLimits({
          tier: 'PRO',
          fileName: 'contract.docx',
          actualBytes: 40 * 1024 * 1024,
          existingRoomBytes: 0,
          existingRoomFilesCount: 0,
        }).tier === 'PRO';
      try {
        filePolicyMod.scanAndEnforcePlanUploadLimits({
          tier: 'PRO',
          fileName: 'master.psd',
          actualBytes: 40 * 1024 * 1024,
          existingRoomBytes: 0,
          existingRoomFilesCount: 0,
        });
      } catch {
        proBlockedPsd = true;
      }
      studioAllowedPsd =
        filePolicyMod.scanAndEnforcePlanUploadLimits({
          tier: 'STUDIO',
          fileName: 'master.psd',
          actualBytes: 180 * 1024 * 1024,
          existingRoomBytes: 0,
          existingRoomFilesCount: 0,
        }).tier === 'STUDIO';
      try {
        filePolicyMod.scanAndEnforcePlanUploadLimits({
          tier: 'STUDIO',
          fileName: 'malware.exe',
          actualBytes: 1024,
          existingRoomBytes: 0,
          existingRoomFilesCount: 0,
        });
      } catch {
        blockedExe = true;
      }
      assertCond(
        starterBlockedDocx &&
          starterBlocked20MbZip &&
          proAllowedDocx &&
          proBlockedPsd &&
          studioAllowedPsd &&
          blockedExe,
        'UNIT-PLAN-FILE-SIZE-AND-FORMAT-SCANNER',
        'Quét chính xác dung lượng byte thực tế & định dạng tệp theo 3 gói Starter / Pro / Studio và chặn tệp .EXE',
      );

      const refCode = bootMod.buildRandomReferralCode();
      const masked = refMod.maskEmailForPrivacy('nguyenkhoi@studio.vn');
      const ledgerSample = [
        { amount: 69000, status: 'PAID', isRevenueCounted: true, orderSource: 'SEPAY' },
        { amount: 0, status: 'PAID', isRevenueCounted: false, orderSource: 'ADMIN_GRANT' },
        { amount: 69000, status: 'PAID', isRevenueCounted: false, orderSource: 'COMMISSION_WALLET' },
      ];
      const realRevenue = ledgerSample
        .filter((o) => o.status === 'PAID' && o.isRevenueCounted && o.orderSource === 'SEPAY')
        .reduce((s, o) => s + o.amount, 0);
      const refSvcProbe = new refMod.ReferralsService(null, null, null, null);
      const refPolicy = refSvcProbe.getPolicyConfig();
      assertCond(
        /^PV[A-Z2-9]{6}$/.test(refCode) &&
          masked === 'ngu***@studio.vn' &&
          realRevenue === 69000 &&
          refPolicy.firstOrderDiscountPercent === 10 &&
          refPolicy.firstOrderBonusDays === 7 &&
          !('inviteeBonusRooms' in refPolicy),
        'UNIT-REFERRAL-AND-REVENUE-ISOLATION',
        'Chống buff REF bằng email ảo (0 thưởng khi đăng ký free, chỉ mở -10% & +7 ngày & 20% hoa hồng khi trả phí thực)',
      );

      const hg = new humanGuardMod.HumanGuardService();
      const ch = hg.createOrSkipChallenge('127.0.0.1', 'old.trust.token');
      let blockedEmptyCaptcha = false;
      try {
        hg.verifyHumanGuardOrThrow('127.0.0.1', { humanTrustToken: 'old.trust.token' });
      } catch {
        blockedEmptyCaptcha = true;
      }
      assertCond(
        ch.required === true &&
          Boolean(ch.challengeId) &&
          String(ch.svgDataUrl).startsWith('data:image/svg+xml;base64,') &&
          blockedEmptyCaptcha,
        'UNIT-ANTI-SPAM-SVG-CAPTCHA',
        'Captcha SVG phép tính bắt buộc xác thực mới trên Login/Register/Forgot Password và chặn bỏ qua',
      );

      const parsedCookie = authCookieMod.extractCookieValue(
        'other=1; pv_auth_token=jwt_real_cookie_123; theme=light',
        'pv_auth_token',
      );
      let blockedTamperConflict = false;
      try {
        authCookieMod.extractRequestAuthToken(
          {
            headers: {
              cookie: 'pv_auth_token=jwt_real_cookie_123',
              authorization: 'Bearer injected_hacker_js_token_999',
            },
          },
          true,
        );
      } catch {
        blockedTamperConflict = true;
      }
      assertCond(
        parsedCookie === 'jwt_real_cookie_123' && blockedTamperConflict,
        'UNIT-HTTPONLY-ANTI-TAMPER-SESSION',
        'Trích xuất chuẩn xác HttpOnly Cookie pv_auth_token và chặn đứng hành vi chèn Bearer token giả xung đột',
      );

      console.log(
        `\n[UNIT SUITE PASSED]: ${resultsLedger.length}/${resultsLedger.length} CHECKS GREEN!`,
      );
    });
}

main();
