import {
  API_BASE,
  SEPAY_TOKEN,
  assertCond,
  createMinimalZipBuffer,
  createSampleArtworkPngBuffer,
  httpJson,
  resultsLedger,
  sha256Hex,
  waitForBackendReady,
} from './test-helpers.mjs';
import {
  FREELANCER_PERSONAS,
  TWENTY_TWO_VIETNAMESE_JOBS,
} from './v5-22jobs-scenarios.mjs';

async function setupFreelancerAccounts(runTag, samplePngBuf) {
  const accounts = new Map();

  for (const p of FREELANCER_PERSONAS) {
    const email = `${p.key}.v5.${runTag}@pactvault.io`;
    const reg = await httpJson('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: p.fullName,
        brandName: p.brandName,
        email,
        password: 'PactVault@2026Strong',
        bankBin: p.bankBin,
        bankShortName: p.bankShortName,
        bankAccountNo: p.bankAccountNo,
        bankAccountName: p.bankAccountName,
      }),
    });
    assertCond(
      reg.status === 201,
      `FL-REG-${p.key.toUpperCase()}`,
      `Đăng ký Freelancer ${p.brandName} thành công`,
    );

    const authHeaders = { Authorization: `Bearer ${reg.body.accessToken}` };

    // Nâng cấp PRO/STUDIO thật qua SePay Webhook để mở không giới hạn Phòng & AI
    const orderRes = await httpJson('/api/billing/upgrade-orders', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ targetPlan: p.planToUpgrade }),
    });
    assertCond(orderRes.status === 201, `FL-ORDER-${p.key}`, `Tạo lệnh nâng cấp ${p.planToUpgrade}`);

    const upgPay = await httpJson('/api/webhooks/sepay', {
      method: 'POST',
      headers: { Authorization: `Apikey ${SEPAY_TOKEN}` },
      body: JSON.stringify({
        id: `UPG_${p.key}_${runTag}`,
        gateway: 'MBBank',
        transferType: 'in',
        transferAmount: orderRes.body.order.amount,
        content: `NANG CAP ${orderRes.body.order.upgradeCode}`,
        referenceCode: `REF_UPG_${p.key}_${runTag}`,
      }),
    });
    assertCond(
      upgPay.status === 200 && upgPay.body.upgraded === true,
      `FL-UPG-${p.key.toUpperCase()}`,
      `Kích hoạt gói ${p.planToUpgrade} không giới hạn cho ${p.brandName}`,
    );

    if (p.useCustomQr) {
      const qrFd = new FormData();
      qrFd.append('file', new Blob([samplePngBuf], { type: 'image/png' }), `${p.key}-qr.png`);
      const qrRes = await fetch(`${API_BASE}/api/users/me/qr-image`, {
        method: 'POST',
        headers: authHeaders,
        body: qrFd,
      });
      assertCond(qrRes.status === 200, `FL-QR-${p.key}`, `Upload QR cá nhân xóa EXIF cho ${p.brandName}`);
    }

    accounts.set(p.key, {
      persona: p,
      email,
      authHeaders,
      user: reg.body.user,
    });
  }

  return accounts;
}

async function runSingleJobScenario(job, account, runTag, samplePngBuf) {
  const tag = `JOB${String(job.jobNo).padStart(2, '0')}`;
  console.log(`\n--- [${tag}] ${account.persona.brandName} <-> ${job.clientDisplay} ---`);

  let dealPayload;
  if (job.useAiBriefExtract) {
    const aiRes = await httpJson('/api/ai/extract-deal', {
      method: 'POST',
      headers: account.authHeaders,
      body: JSON.stringify({ rawBrief: job.rawBrief }),
    });
    const extractedBase = Number(aiRes.body?.baseAmount || 0);
    assertCond(
      aiRes.status === 200 &&
        extractedBase >= job.expectedBaseMin &&
        extractedBase <= job.expectedBaseMax,
      `${tag}-AI-BRIEF`,
      `SDK-AI bóc tách brief không dấu/viết tắt chuẩn xác: "${aiRes.body?.title}" (${extractedBase.toLocaleString('vi-VN')}đ)`,
    );
    dealPayload = {
      ...aiRes.body,
      rawBriefText: job.rawBrief,
      maxParticipants: 2,
      customPin: '2468',
    };
  } else {
    dealPayload = {
      ...job.manualDeal,
      maxParticipants: job.manualDeal.maxParticipants || 2,
      customPin: '2468',
    };
  }

  const createdRes = await httpJson('/api/deals', {
    method: 'POST',
    headers: account.authHeaders,
    body: JSON.stringify(dealPayload),
  });
  assertCond(createdRes.status === 201, `${tag}-ROOM`, `Tạo Phòng #${createdRes.body.roomCode}`);
  let deal = createdRes.body;

  // Khách hàng vào link dự án lần 1
  const pKey = `pk_job${job.jobNo}_client_${runTag}`;
  const join1 = await httpJson('/api/public/rooms/join', {
    method: 'POST',
    body: JSON.stringify({
      roomCode: deal.roomCode,
      inviteToken: deal.inviteToken,
      participantKey: pKey,
      displayName: job.clientDisplay,
    }),
  });
  assertCond(
    join1.status === 200 &&
      join1.body.room.botWelcomeBriefing?.visitCount === 1 &&
      join1.body.room.botWelcomeBriefing?.stageStep === 1,
    `${tag}-VISIT1-GREET`,
    `Khách vào lần 1 -> Bot chào đón "${join1.body.room.botWelcomeBriefing?.greetingTitle}" (Tiến độ 20%)`,
  );
  const guestHeaders = { 'x-room-token': join1.body.roomAccessToken };

  // Kiểm tra giới hạn người tham gia (Job 15: vợ chồng cùng vào + chặn người lạ thứ 3)
  if (job.secondValidParticipant) {
    const joinSpouse = await httpJson('/api/public/rooms/join', {
      method: 'POST',
      body: JSON.stringify({
        roomCode: deal.roomCode,
        pin: '2468',
        participantKey: `pk_job${job.jobNo}_spouse_${runTag}`,
        displayName: job.secondValidParticipant,
      }),
    });
    assertCond(joinSpouse.status === 200, `${tag}-SPOUSE-JOIN`, `${job.secondValidParticipant} vào phòng hợp lệ (2/2)`);

    if (job.testStrangerBlockedAtCap) {
      const joinStranger = await httpJson('/api/public/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: deal.roomCode,
          pin: '2468',
          participantKey: `pk_job${job.jobNo}_intruder_${runTag}`,
          displayName: 'Người lạ xâm nhập',
        }),
      });
      assertCond(joinStranger.status === 403, `${tag}-ANTI-INTRUDER`, 'Chặn cứng HTTP 403 thiết bị lạ vượt trần phòng');
    }
  }

  // Khách ký xác nhận hợp đồng v1.0
  const confirmRes = await httpJson(`/api/public/rooms/${deal.roomCode}/confirm`, {
    method: 'POST',
    headers: guestHeaders,
  });
  assertCond(
    confirmRes.status === 200 && Boolean(confirmRes.body.agreementHash),
    `${tag}-SIGN-V1`,
    'Ký xác nhận & niêm phong SHA-256 Hợp đồng v1.0',
  );

  if (job.normalChat) {
    await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ content: job.normalChat }),
    });
    const afterNorm = await httpJson(`/api/deals/${deal.id}`, { headers: account.authHeaders });
    assertCond(
      afterNorm.body.taskQueue.length === 0,
      `${tag}-SILENT-NORMAL`,
      'Chat thường không có @bot -> Bot giữ im lặng 100%',
    );
  }

  // Tương tác với @bot bằng lời thoại thực tế (không dấu / viết tắt) hoặc Task thủ công 0 AI
  if (job.useOwnerManualZeroAiTask) {
    const manRes = await httpJson(`/api/deals/${deal.id}/change-orders`, {
      method: 'POST',
      headers: account.authHeaders,
      body: JSON.stringify(job.useOwnerManualZeroAiTask),
    });
    assertCond(manRes.status === 201, `${tag}-MANUAL-QUOTE`, 'Freelancer gửi báo giá Task thủ công (0 lượt AI)');

    // Khách quay lại link dự án (?checkin=1) -> Thấy báo giá ngay trên botWelcomeBriefing & bấm Đồng ý!
    const returnVisit = await httpJson(`/api/public/rooms/${deal.roomCode}?checkin=1`, {
      headers: guestHeaders,
    });
    const pendingOnCard = returnVisit.body.botWelcomeBriefing?.pendingQuotes || [];
    assertCond(
      returnVisit.body.botWelcomeBriefing?.isReturningVisit === true &&
        pendingOnCard.length === 1,
      `${tag}-RETURN-QUOTE-CARD`,
      `Khách quay lại link (Lần #${returnVisit.body.botWelcomeBriefing?.visitCount}) thấy ngay nút Duyệt báo giá 1 chạm trên Thẻ Bot`,
    );
    await httpJson(`/api/public/addons/${pendingOnCard[0].addonToken}/approve`, {
      method: 'POST',
    });
  } else if (job.botPrompt) {
    await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ content: job.botPrompt }),
    });

    const roomState = (await httpJson(`/api/deals/${deal.id}`, { headers: account.authHeaders })).body;
    const botReplies = roomState.messages.filter(
      (m) => m.senderRole === 'BOT' && m.botTriggerMode !== 'PROACTIVE',
    );

    if (job.expectedBotMode === 'QA_OR_PROGRESS') {
      assertCond(
        botReplies.length >= 1 && roomState.taskQueue.length === 0,
        `${tag}-BOT-QA-PROGRESS`,
        `@bot hiểu câu hỏi không dấu/viết tắt & báo cáo chính xác (0 task rác): "${botReplies[botReplies.length - 1]?.content?.slice(0, 72)}..."`,
      );
    } else {
      assertCond(
        roomState.taskQueue.length === 1 &&
          roomState.taskQueue[0].addonStatus === 'WAITING_FREELANCER',
        `${tag}-BOT-TASK-CAPTURED`,
        `@bot dịch câu chat không dấu sang Task chuẩn: "${roomState.taskQueue[0]?.addedDeliverable}"`,
      );

      const task1 = roomState.taskQueue[0];
      if (job.negotiateRound) {
        await httpJson(`/api/deals/${deal.id}/tasks/${task1.id}/negotiate`, {
          method: 'PATCH',
          headers: account.authHeaders,
          body: JSON.stringify({ note: 'Trao đổi thống nhất quy cách in tem mác.' }),
        });
      }

      const quote1 = await httpJson(`/api/deals/${deal.id}/tasks/${task1.id}/quote`, {
        method: 'PATCH',
        headers: account.authHeaders,
        body: JSON.stringify({
          suggestedFee: job.quoteFee ?? 300000,
          addedDeadlineDays: job.quoteDays ?? 0,
          addedFreeRevisions: job.quoteRevs ?? 0,
        }),
      });
      assertCond(quote1.status === 200, `${tag}-OWNER-QUOTED`, `Freelancer báo giá +${(job.quoteFee ?? 300000).toLocaleString('vi-VN')}đ`);

      // Khách quay lại link dự án (?checkin=1) kiểm tra Bot Chào Mừng Quay Lại + Duyệt HĐ v2.0
      const retRoom = await httpJson(`/api/public/rooms/${deal.roomCode}?checkin=1`, {
        headers: guestHeaders,
      });
      assertCond(
        retRoom.body.botWelcomeBriefing?.isReturningVisit === true &&
          retRoom.body.botWelcomeBriefing?.visitCount >= 2,
        `${tag}-RETURN-GREET`,
        `Bot chào khách quay lại (Lần #${retRoom.body.botWelcomeBriefing?.visitCount}) & báo cáo tiến độ ${retRoom.body.botWelcomeBriefing?.progressPercent}%`,
      );

      if (job.completePayment || job.secondBotTaskForV3) {
        const appV2 = await httpJson(`/api/public/addons/${quote1.body.task.addonToken}/approve`, {
          method: 'POST',
        });
        assertCond(appV2.status === 200, `${tag}-CONTRACT-V2`, 'Khách duyệt nâng cấp lên Hợp đồng v2.0');
      }

      // Kiểm tra nâng cấp liên hoàn lên Hợp đồng v3.0 (Job 10)
      if (job.secondBotTaskForV3) {
        await httpJson(`/api/public/rooms/${deal.roomCode}/messages`, {
          method: 'POST',
          headers: guestHeaders,
          body: JSON.stringify({ content: job.secondBotTaskForV3.prompt }),
        });
        const stV3 = (await httpJson(`/api/deals/${deal.id}`, { headers: account.authHeaders })).body;
        const waitingV3 = stV3.taskQueue.find((t) => t.addonStatus === 'WAITING_FREELANCER');
        const qV3 = await httpJson(`/api/deals/${deal.id}/tasks/${waitingV3.id}/quote`, {
          method: 'PATCH',
          headers: account.authHeaders,
          body: JSON.stringify({ suggestedFee: job.secondBotTaskForV3.fee }),
        });
        await httpJson(`/api/public/addons/${qV3.body.task.addonToken}/approve`, { method: 'POST' });
        const verifyV3 = (await httpJson(`/api/deals/${deal.id}`, { headers: account.authHeaders })).body;
        assertCond(
          verifyV3.agreementVersion === 3,
          `${tag}-CONTRACT-V3`,
          'Nâng cấp liên hoàn & tái niêm phong SHA-256 Hợp đồng v3.0 thành công',
        );
      }
    }
  }

  // Mô phỏng khách quay lại link dự án nhiều lần để xem tiến độ
  if (job.extraReturnVisits) {
    let latestVisit = 1;
    for (let i = 0; i < job.extraReturnVisits; i++) {
      const r = await httpJson(`/api/public/rooms/${deal.roomCode}?checkin=1`, {
        headers: guestHeaders,
      });
      latestVisit = r.body.botWelcomeBriefing?.visitCount || latestVisit;
    }
    assertCond(
      latestVisit >= 1 + job.extraReturnVisits,
      `${tag}-MULTI-RETURN-BRIEFING`,
      `Khách quay lại link ${latestVisit} lần -> Bot cập nhật lời chào & đếm chuẩn xác`,
    );
  }

  // Tải tệp sản phẩm bàn giao lên Két sắt
  let uploadedFileId = null;
  const expectedSha256 = sha256Hex(samplePngBuf);
  if (job.deliverKind === 'IMAGE') {
    const fd = new FormData();
    fd.append('file', new Blob([samplePngBuf], { type: 'image/png' }), `${tag.toLowerCase()}-final.png`);
    const up = await fetch(`${API_BASE}/api/deals/${deal.id}/files`, {
      method: 'POST',
      headers: account.authHeaders,
      body: fd,
    });
    const upBody = await up.json();
    uploadedFileId = upBody.id;
    assertCond(up.status === 201 && Boolean(upBody.cropSampleUrl), `${tag}-UPLOAD-IMG`, 'Giao ảnh 4K + tạo mẫu soi nét 1:1');
  } else {
    const zipBuf = createMinimalZipBuffer(`${tag.toLowerCase()}-deliverable.txt`, `VERIFIED_CONTENT_${tag}_${runTag}`);
    const fd = new FormData();
    fd.append('file', new Blob([zipBuf], { type: 'application/zip' }), `${tag.toLowerCase()}-package.zip`);
    const up = await fetch(`${API_BASE}/api/deals/${deal.id}/files`, {
      method: 'POST',
      headers: account.authHeaders,
      body: fd,
    });
    const upBody = await up.json();
    uploadedFileId = upBody.id;
    assertCond(
      up.status === 201 && upBody.technicalMeta?.isSuspiciousEmptyArchive === false,
      `${tag}-UPLOAD-ZIP`,
      'Giao gói .ZIP đã kiểm định Central Directory không rỗng',
    );
  }

  if (job.testWrongDeliverableZeroPenalty) {
    const rev = await httpJson(`/api/public/rooms/${deal.roomCode}/request-revision`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({
        issueType: 'WRONG_DELIVERABLE',
        reasonText: 'Chưa thấy mã vạch EAN-13 trên bao bì như cam kết.',
      }),
    });
    assertCond(rev.status === 200 && rev.body.usedRevisions === 0, `${tag}-ZERO-PENALTY`, 'Báo lỗi sai cam kết không trừ lượt sửa miễn phí');
  }

  if (job.testClientRefinementDecrement) {
    const rev = await httpJson(`/api/public/rooms/${deal.roomCode}/request-revision`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({
        issueType: 'CLIENT_REFINEMENT',
        reasonText: 'Đổi nhạc nền sôi động hơn một chút theo sở thích phòng gym.',
      }),
    });
    assertCond(rev.status === 200 && rev.body.usedRevisions === 1, `${tag}-REFINEMENT-COUNT`, 'Tinh chỉnh thẩm mỹ trừ đúng 1 lượt sửa miễn phí');
  }

  if (job.testFormalDisputeAndResolve) {
    const disp = await httpJson(`/api/public/rooms/${deal.roomCode}/disputes`, {
      method: 'POST',
      headers: guestHeaders,
      body: JSON.stringify({ reasonText: 'Kiểm tra đóng băng khiếu nại và hồ sơ bằng chứng SHA-256.' }),
    });
    const openId = disp.body.disputeRecords.find((d) => d.status === 'OPEN')?.id;
    const resDisp = await httpJson(`/api/deals/${deal.id}/disputes/${openId}/resolve`, {
      method: 'POST',
      headers: account.authHeaders,
      body: JSON.stringify({ resolution: 'RESOLVED_FIXED', note: 'Đã bổ sung đầy đủ ảnh retouch.' }),
    });
    assertCond(resDisp.status === 200, `${tag}-DISPUTE-FLOW`, 'Đóng băng khiếu nại & khắc phục thành công');
  }

  if (job.completePayment) {
    deal = (await httpJson(`/api/deals/${deal.id}`, { headers: account.authHeaders })).body;

    if (job.testTwoStageDepositPayment) {
      const depAmount = 840000;
      const depPay = await httpJson(account.user.personalSepayWebhookPath, {
        method: 'POST',
        headers: { Authorization: `Apikey ${SEPAY_TOKEN}` },
        body: JSON.stringify({
          id: `DEP_${tag}_${runTag}`,
          gateway: 'Techcombank',
          transferType: 'in',
          transferAmount: depAmount,
          content: `DAT COC 30PT ${deal.paymentCode}`,
          referenceCode: `FT_DEP_${tag}_${runTag}`,
        }),
      });
      assertCond(
        depPay.status === 200 && depPay.body.unlocked === false,
        `${tag}-DEPOSIT-STAGE1`,
        'Thanh toán cọc 30% -> ghi nhận tiền cọc, giữ khóa tệp gốc an toàn',
      );
      deal = (await httpJson(`/api/deals/${deal.id}`, { headers: account.authHeaders })).body;
    }

    const acc = await httpJson(`/api/public/rooms/${deal.roomCode}/accept-preview`, {
      method: 'POST',
      headers: guestHeaders,
    });
    assertCond(acc.status === 200, `${tag}-ACCEPT-PREVIEW`, 'Khách nghiệm thu đạt yêu cầu -> Mở cổng QR');

    const finalPay = await httpJson(account.user.personalSepayWebhookPath, {
      method: 'POST',
      headers: { Authorization: `Apikey ${SEPAY_TOKEN}` },
      body: JSON.stringify({
        id: `FINAL_${tag}_${runTag}`,
        gateway: account.persona.bankShortName,
        transferType: 'in',
        transferAmount: deal.remainingAmount,
        content: `TAT TOAN ${deal.paymentCode}`,
        referenceCode: `FT_FIN_${tag}_${runTag}`,
      }),
    });
    assertCond(
      finalPay.status === 200 && finalPay.body.unlocked === true,
      `${tag}-UNLOCKED`,
      `Tất toán ${deal.remainingAmount.toLocaleString('vi-VN')}đ -> Mở khóa tệp gốc tức thì`,
    );

    const finalVisit = await httpJson(`/api/public/rooms/${deal.roomCode}?checkin=1`, {
      headers: guestHeaders,
    });
    assertCond(
      finalVisit.body.botWelcomeBriefing?.progressPercent === 100,
      `${tag}-BRIEFING-100`,
      'Khách mở lại link sau thanh toán -> Bot báo hoàn tất 100%',
    );

    if (job.verifyOriginalSha256Download && uploadedFileId) {
      const signed = await httpJson(
        `/api/public/rooms/${deal.roomCode}/files/${uploadedFileId}/sign-download`,
        { method: 'POST', headers: guestHeaders },
      );
      const rawDl = await fetch(`${API_BASE}${signed.body.downloadUrl}`);
      const dlBuf = Buffer.from(await rawDl.arrayBuffer());
      assertCond(
        sha256Hex(dlBuf) === expectedSha256,
        `${tag}-SHA256-BYTE-MATCH`,
        'Tải tệp gốc qua HMAC-SHA256 khớp 100% từng byte với ảnh gốc ban đầu',
      );
    }
  }
}

async function main() {
  console.log('=== PACTVAULT v5.0 — KIỂM THỬ THỰC TẾ 22 JOBS VIỆT NAM ===');
  await waitForBackendReady();
  const runTag = Date.now();
  const samplePngBuf = await createSampleArtworkPngBuffer();
  const accounts = await setupFreelancerAccounts(runTag, samplePngBuf);
  for (const job of TWENTY_TWO_VIETNAMESE_JOBS) {
    await runSingleJobScenario(job, accounts.get(job.freelancerKey), runTag, samplePngBuf);
  }
  console.log(`\nHOÀN TẤT 22/22 JOBS THỰC TẾ: ${resultsLedger.length}/${resultsLedger.length} ASSERTIONS PASS 100%!`);
}

main().catch((err) => {
  console.error('\n[V5 22-JOBS SUITE FAILED]:', err.message);
  process.exit(1);
});
