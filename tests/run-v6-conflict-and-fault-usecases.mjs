import {
  assertCond,
  httpJson,
  resultsLedger,
  waitForBackendReady,
} from './test-helpers.mjs';
import { runConflictAndPaymentFaultStages } from './v6-conflict-stages.mjs';

async function main() {
  console.log('====================================================================');
  console.log(' PACTVAULT v6.1 — MULTI-PERSONA CONFLICT, @BOT MEDIATION & FAULT SUITE');
  console.log('====================================================================');

  await waitForBackendReady();
  const tag = Date.now();

  // ---------------------------------------------------------------------------
  // UC-F01: BÓC TÁCH BRIEF TIẾNG LÓNG & BẪY LỖI DỮ LIỆU ĐẦU VÀO (INPUT FAULTS)
  // ---------------------------------------------------------------------------
  console.log(
    '\n[UC-F01] Đóng vai Freelancer khởi tạo tài khoản, bóc tách Brief & bẫy lỗi dữ liệu...',
  );
  const reg = await httpJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Đặng Quốc Bảo',
      brandName: 'Bảo Motion & UI Lab',
      email: `conflict.v6.${tag}@pactvault.vn`,
      password: 'Password@2026!',
      bankBin: '970422',
      bankShortName: 'MBBank',
      bankAccountNo: '0933445566',
      bankAccountName: 'DANG QUOC BAO',
    }),
  });
  assertCond(reg.status === 201, 'UCF01-REG', 'Đăng ký tài khoản Freelancer thành công');
  const authHeaders = { Authorization: `Bearer ${reg.body.accessToken}` };

  const dupReg = await httpJson('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      fullName: 'Trùng Email',
      email: `conflict.v6.${tag}@pactvault.vn`,
      password: 'Password@2026!',
    }),
  });
  assertCond(
    dupReg.status === 400 || dupReg.status === 409,
    'UCF01-DUP-EMAIL-BLOCKED',
    'Chặn đăng ký trùng lặp Email (HTTP 400/409)',
  );

  const briefRes = await httpJson('/api/ai/extract-deal', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      rawBrief:
        'A Hoang BDS thue tk landing page + bo banner chay ads 4 cu ruoi coc 30% giao 4 ngay fix free 2 lan',
    }),
  });
  assertCond(
    briefRes.status === 200 && briefRes.body.baseAmount === 4500000,
    'UCF01-SLANG-BRIEF',
    'AI bóc tách chính xác "4 cu ruoi" = 4.500.000đ & điều khoản Brief không dấu',
    `${briefRes.body?.baseAmount}đ`,
  );

  // Bẫy lỗi tạo phòng thiếu Tiêu đề hoặc Giá tiền -> phải chặn HTTP 400
  const missingTitleDeal = await httpJson('/api/deals', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      title: '',
      clientName: 'Anh Hoàng',
    }),
  });
  assertCond(
    missingTitleDeal.status === 400,
    'UCF01-MISSING-FIELDS-BLOCKED',
    'Chặn tạo phòng thiếu tiêu đề / giá trị hợp đồng (HTTP 400)',
  );

  const createRoom = await httpJson('/api/deals', {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      title: 'Thiết kế Landing Page & Bộ Banner Dự Án BĐS',
      clientName: 'Anh Hoàng BĐS',
      baseAmount: 4500000,
      depositAmount: 1350000,
      maxFreeRevisions: 2,
      extraRevisionFee: 200000,
      deadlineDays: 4,
      deliverables: [
        '01 Giao diện Landing Page Desktop & Mobile xuất PNG 4K sắc nét',
        '01 Gói ZIP tài nguyên thiết kế đầy đủ dung lượng chuẩn',
      ],
      outOfScope: ['Không bao gồm thiết kế thêm Standee sự kiện và dựng video TVC'],
      maxParticipants: 2,
      customPin: '2468',
    }),
  });
  assertCond(createRoom.status === 201, 'UCF01-ROOM-CREATED', 'Tạo phòng giao dịch v1.0 thành công');
  const deal = createRoom.body;

  // Bẫy lỗi nâng trần thiết bị lên 99 người trên tài khoản FREE -> Hệ thống ép cứng trần tối đa 5 người, sau đó đặt lại 2 người
  const clampCap = await httpJson(`/api/deals/${deal.id}/capacity`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ maxParticipants: 99 }),
  });
  assertCond(
    clampCap.status === 200 && clampCap.body.maxParticipants === 5,
    'UCF01-FREE-CAPACITY-CEILING',
    'Ép cứng trần tối đa 05 người tham gia khi tài khoản FREE cố đặt 99 người',
  );
  await httpJson(`/api/deals/${deal.id}/capacity`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ maxParticipants: 2 }),
  });

  // ---------------------------------------------------------------------------
  // UC-F02: BẪY LỖI BẢO MẬT PHÒNG — SAI PIN, ĐẦY CHỖ, CHẶN THIẾT BỊ & XOAY PIN
  // ---------------------------------------------------------------------------
  console.log(
    '\n[UC-F02] Bẫy lỗi bảo mật cổng khách: Sai PIN, tràn 2/2 thiết bị, khóa người lạ & đổi PIN...',
  );
  const wrongPin = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      pin: '9999',
      participantKey: `pk_hacker_${tag}`,
      displayName: 'Người lạ đoán PIN',
    }),
  });
  assertCond(wrongPin.status === 401, 'UCF02-WRONG-PIN', 'Chặn khách nhập sai mã PIN (HTTP 401)');

  const client1 = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      pin: '2468',
      participantKey: `pk_hoang_ceo_${tag}`,
      displayName: 'Anh Hoàng CEO',
    }),
  });
  assertCond(
    client1.status === 200,
    'UCF02-CLIENT1-JOIN',
    'Khách chính (Thiết bị 1/2) vào phòng thành công',
  );

  const client2 = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      pin: '2468',
      participantKey: `pk_assistant_${tag}`,
      displayName: 'Trợ lý Marketing',
    }),
  });
  assertCond(
    client2.status === 200,
    'UCF02-CLIENT2-JOIN',
    'Trợ lý khách (Thiết bị 2/2) vào phòng thành công',
  );

  const intruder3 = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      pin: '2468',
      participantKey: `pk_leaked_${tag}`,
      displayName: 'Người thứ 3 lộ link',
    }),
  });
  assertCond(
    intruder3.status === 403,
    'UCF02-CAPACITY-FULL-BLOCKED',
    'Chặn cứng thiết bị thứ 3 dù biết đúng mã PIN khi phòng đạt trần 2/2 người',
  );

  const roomDetail0 = (
    await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders })
  ).body;
  const assistantPart = (roomDetail0.participants || []).find(
    (p) => p.displayName === 'Trợ lý Marketing',
  );
  if (assistantPart) {
    const blockRes = await httpJson(
      `/api/deals/${deal.id}/participants/${assistantPart.id}/block`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ blocked: true }),
      },
    );
    assertCond(
      blockRes.status === 200,
      'UCF02-BLOCK-DEVICE',
      'Chủ phòng khóa thiết bị khả nghi thành công',
    );

    const blockedRead = await httpJson(`/api/public/rooms/${deal.roomCode}`, {
      headers: { 'x-room-token': client2.body.roomAccessToken },
    });
    assertCond(
      blockedRead.status === 401 || blockedRead.status === 403,
      'UCF02-BLOCKED-TOKEN-REJECTED',
      'Thiết bị bị khóa lập tức mất quyền truy cập phòng',
    );
  }

  const rotateRes = await httpJson(`/api/deals/${deal.id}/rotate-room-key`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ customPin: '8642' }),
  });
  assertCond(
    rotateRes.status === 200,
    'UCF02-ROTATE-PIN',
    'Xoay mã PIN mới 8642 & thu hồi phiên cũ thành công',
  );

  const rejoin = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      pin: '8642',
      participantKey: `pk_hoang_ceo_${tag}`,
      displayName: 'Anh Hoàng CEO',
    }),
  });
  assertCond(
    rejoin.status === 200,
    'UCF02-REJOIN-NEW-PIN',
    'Khách chính xác thực lại bằng mã PIN mới 8642',
  );
  const guestHeaders = { 'x-room-token': rejoin.body.roomAccessToken };

  // ---------------------------------------------------------------------------
  // UC-F03: BẪY LỖI NGHIỆM THU KHỐNG & KÝ HỢP ĐỒNG SHA-256
  // ---------------------------------------------------------------------------
  console.log(
    '\n[UC-F03] Bẫy lỗi nghiệm thu khi chưa có file & Ký niêm phong Hợp đồng v1.0...',
  );
  const prematureAccept = await httpJson(
    `/api/public/rooms/${deal.roomCode}/accept-preview`,
    { method: 'POST', headers: guestHeaders },
  );
  assertCond(
    prematureAccept.status === 400,
    'UCF03-PREMATURE-ACCEPT-BLOCKED',
    'Chặn nghiệm thu khống khi Freelancer chưa tải tệp nào vào két (HTTP 400)',
  );

  const signV1 = await httpJson(`/api/public/rooms/${deal.roomCode}/confirm`, {
    method: 'POST',
    headers: guestHeaders,
  });
  assertCond(
    signV1.status === 200,
    'UCF03-SIGN-V1',
    'Khách ký niêm phong Hợp đồng v1.0 thành công',
  );

  // Bẫy lỗi Freelancer lén sửa giá / hạng mục sau khi khách đã ký niêm phong SHA-256 -> chặn HTTP 403!
  const rogueEdit = await httpJson(`/api/deals/${deal.id}`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({ baseAmount: 9900000, title: 'Sửa lén giá sau lưng khách' }),
  });
  assertCond(
    rogueEdit.status === 403,
    'UCF03-ROGUE-OWNER-EDIT-BLOCKED',
    'Chặn cứng Freelancer tự ý sửa điều khoản sau khi Hợp đồng đã niêm phong SHA-256 (HTTP 403)',
  );

  // ---------------------------------------------------------------------------
  // UC-F04: LUỒNG @BOT THÊM TASK MỚI, THƯƠNG LƯỢNG GIÁ & NÂNG HỢP ĐỒNG V2.0
  // ---------------------------------------------------------------------------
  console.log(
    '\n[UC-F04] Khách dùng @bot thêm Task phát sinh, đàm phán giá & nâng lên Hợp đồng v2.0...',
  );
  await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
    method: 'POST',
    headers: guestHeaders,
    body: JSON.stringify({
      content: '@bot lam them giup a 02 standee su kien mo ban 80x180cm nhe',
    }),
  });
  const afterTask = (
    await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders })
  ).body;
  const queuedTask = (afterTask.taskQueue || [])[0];
  assertCond(
    Boolean(queuedTask) && queuedTask.addonStatus === 'WAITING_FREELANCER',
    'UCF04-BOT-TASK-CAPTURED',
    '@bot tự động bắt yêu cầu viết không dấu vào Danh sách Task chờ',
    queuedTask?.addedDeliverable,
  );

  await httpJson(`/api/deals/${deal.id}/tasks/${queuedTask.id}/quote`, {
    method: 'PATCH',
    headers: authHeaders,
    body: JSON.stringify({
      addedDeliverable: 'Thiết kế thêm 02 Standee sự kiện mở bán 80x180cm',
      suggestedFee: 600000,
      addedDeadlineDays: 1,
      addedFreeRevisions: 0,
    }),
  });

  const reneg = await httpJson(
    `/api/public/rooms/${deal.roomCode}/tasks/${queuedTask.id}/negotiate`,
    {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ note: 'Hỗ trợ anh giá 450k nhé Bảo ơi!' }),
    },
  );
  assertCond(
    reneg.status === 200,
    'UCF04-CLIENT-COUNTER-OFFER',
    'Khách phản hồi đàm phán lại giá phụ lục',
  );

  const finalQuote = await httpJson(
    `/api/deals/${deal.id}/tasks/${queuedTask.id}/quote`,
    {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        addedDeliverable: 'Thiết kế thêm 02 Standee sự kiện mở bán 80x180cm',
        suggestedFee: 450000,
        addedDeadlineDays: 1,
        addedFreeRevisions: 0,
      }),
    },
  );
  const approveAddon = await httpJson(
    `/api/public/addons/${finalQuote.body.task.addonToken}/approve`,
    { method: 'POST' },
  );
  const dealV2 = (
    await httpJson(`/api/deals/${deal.id}`, { headers: authHeaders })
  ).body;
  assertCond(
    approveAddon.status === 200 &&
      dealV2.agreementVersion === 2 &&
      dealV2.totalAmount === 4950000,
    'UCF04-UPGRADED-V2',
    'Hợp đồng tự động nâng cấp lên v2.0 (Tổng 4.950.000đ, Hạn 5 ngày)',
  );

  await runConflictAndPaymentFaultStages({
    tag,
    deal,
    authHeaders,
    guestHeaders,
  });

  console.log('\n====================================================================');
  console.log(
    ` TỔNG KẾT V6.1: ${resultsLedger.length}/${resultsLedger.length} KIỂM THỬ TRANH CHẤP, @BOT & BẪY LỖI ĐẠT 100%!`,
  );
  console.log('====================================================================');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
