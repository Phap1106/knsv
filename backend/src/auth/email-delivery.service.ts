import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export interface PasswordRecoveryMailParams {
  toEmail: string;
  toName: string;
  sessionId: string;
  code8: string;
  resetUrl: string;
  expiresInMinutes: number;
  expiresAt: Date;
  triggeredBy: 'USER' | 'ADMIN';
}

export interface MailDispatchSummary {
  delivered: boolean;
  mode: 'WEBHOOK' | 'DEV_OUTBOX';
  toEmail: string;
  subject: string;
  sentAt: string;
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private readonly recentOutbox: MailDispatchSummary[] = [];

  getSystemEmail(): string {
    return process.env.ADMIN_SYSTEM_EMAIL?.trim() || 'support@pactvault.vn';
  }

  getRecentOutboxLogs(): MailDispatchSummary[] {
    return this.recentOutbox.slice(0, 20);
  }

  private recordOutbox(entry: MailDispatchSummary) {
    this.recentOutbox.unshift(entry);
    if (this.recentOutbox.length > 40) this.recentOutbox.length = 40;
  }

  buildPasswordResetTemplate(params: PasswordRecoveryMailParams) {
    const safeName = escapeHtml(params.toName || 'Thành viên PactVault');
    const formattedCode = `${params.code8.slice(0, 4)} ${params.code8.slice(4)}`;
    const safeCode = escapeHtml(formattedCode);
    const safeUrl = escapeHtml(params.resetUrl);
    const copyModeUrl = escapeHtml(`${params.resetUrl}?copy=1`);
    const shortDisplayUrl = escapeHtml(
      params.resetUrl.replace(/^https?:\/\//i, ''),
    );
    const splitProtoIdx = params.resetUrl.indexOf('://');
    const selectableShortUrlHtml =
      splitProtoIdx > 0
        ? `<span>${escapeHtml(
            params.resetUrl.slice(0, splitProtoIdx + 3),
          )}</span><span>${escapeHtml(params.resetUrl.slice(splitProtoIdx + 3))}</span>`
        : safeUrl;

    const sysEmail = escapeHtml(this.getSystemEmail());
    const triggerText =
      params.triggeredBy === 'ADMIN'
        ? 'Quản trị viên hệ thống PactVault vừa khởi tạo yêu cầu cấp mật khẩu mới cho tài khoản của bạn.'
        : 'Hệ thống PactVault nhận được yêu cầu khôi phục mật khẩu cho tài khoản của bạn.';

    const subject = `[PactVault] Mã khôi phục ${params.code8} - Đặt lại mật khẩu tài khoản`;

    const html = `<!DOCTYPE html>
<html lang="vi">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:28px 12px;background-color:#FAF9F6;font-family:Inter,'Segoe UI',Arial,sans-serif;color:#141413;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2DA;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="background:#141413;padding:20px 28px;color:#FAF9F6;">
        <div style="font-size:18px;font-weight:700;letter-spacing:0.3px;">PactVault</div>
        <div style="font-size:11px;color:#A8A29E;text-transform:uppercase;letter-spacing:1.2px;margin-top:2px;">Bảo mật tài khoản &amp; Khôi phục mật khẩu</div>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 10px;font-size:14px;line-height:1.6;">Xin chào <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;font-size:13.5px;line-height:1.6;color:#4A4843;">${triggerText} Nhập <strong>mã 8 chữ số</strong> dưới đây hoặc mở liên kết rút gọn:</p>

        <div style="background:#F5F3EE;border-radius:10px;padding:16px;text-align:center;margin:0 0 18px;">
          <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;color:#6E6B63;margin-bottom:6px;">Mã khôi phục 8 chữ số</div>
          <div style="font-family:Consolas,'Courier New',monospace;font-size:28px;font-weight:800;letter-spacing:5px;color:#141413;">${safeCode}</div>
        </div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">
          <tr>
            <td align="center">
              <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#141413;color:#FAF9F6;text-decoration:none;font-size:13px;font-weight:600;padding:11px 20px;border-radius:9px;margin:4px;">Đặt lại mật khẩu</a>
              <a href="${copyModeUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#F5F3EE;color:#141413;text-decoration:none;font-size:13px;font-weight:600;padding:11px 16px;border-radius:9px;margin:4px;">Sao chép Link</a>
            </td>
          </tr>
        </table>

        <div style="background:#FAF9F6;border-radius:9px;padding:10px 14px;text-align:center;margin:0 0 16px;">
          <div style="font-size:11px;color:#6E6B63;margin-bottom:4px;">Link rút gọn (<a href="${safeUrl}" style="color:#141413;font-weight:600;text-decoration:underline;">${shortDisplayUrl}</a>) — Bôi đen để copy nhanh:</div>
          <span style="font-family:Consolas,'Courier New',monospace;font-size:12px;font-weight:700;color:#141413;user-select:all;">${selectableShortUrlHtml}</span>
        </div>

        <p style="margin:0;font-size:12px;line-height:1.6;color:#5C5952;">
          <strong>An toàn mật khẩu hiện tại:</strong> Mã và liên kết có hiệu lực <strong>${params.expiresInMinutes} phút</strong> (dùng 01 lần). Nếu bạn <strong>không xác nhận lưu mật khẩu mới</strong>, mật khẩu cũ và phiên đăng nhập hiện tại của bạn vẫn giữ nguyên 100%, không bị khóa hay thay đổi.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background:#F5F3EE;padding:13px 28px;text-align:center;font-size:11.5px;color:#6E6B63;">
        Email tự động từ <strong>PactVault</strong> &bull; Hỗ trợ: ${sysEmail}
      </td>
    </tr>
  </table>
</body>
</html>`;

    const text = [
      'PACTVAULT - KHOI PHUC MAT KHAU',
      `Xin chao ${params.toName},`,
      triggerText,
      `Ma xac thuc 8 chu so: ${params.code8}`,
      `Link rut gon: ${params.resetUrl}`,
      `Hieu luc: ${params.expiresInMinutes} phut (chi dung 1 lan). Neu khong doi mat khau moi, mat khau cu van giu nguyen 100%.`,
    ].join('\n');

    return { subject, html, text };
  }

  async sendPasswordResetEmail(
    params: PasswordRecoveryMailParams,
  ): Promise<MailDispatchSummary> {
    const webhookUrl = process.env.ADMIN_EMAIL_WEBHOOK_URL?.trim();
    const systemEmail = this.getSystemEmail();
    const { subject, html, text } = this.buildPasswordResetTemplate(params);
    const sentAt = new Date().toISOString();

    if (!webhookUrl) {
      this.logger.warn(
        `[DEV_OUTBOX] Chưa cấu hình ADMIN_EMAIL_WEBHOOK_URL -> To: ${params.toEmail} | Mã 8 số: ${params.code8} | Link: ${params.resetUrl}`,
      );
      const summary: MailDispatchSummary = {
        delivered: true,
        mode: 'DEV_OUTBOX',
        toEmail: params.toEmail,
        subject,
        sentAt,
      };
      this.recordOutbox(summary);
      return summary;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json, text/plain',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          event: 'auth.password_reset_requested',
          source: 'pactvault-backend',
          fromEmail: systemEmail,
          fromName: 'PactVault Security',
          toEmail: params.toEmail,
          toName: params.toName,
          subject,
          html,
          text,
          resetData: {
            sessionId: params.sessionId,
            code: params.code8,
            resetUrl: params.resetUrl,
            expiresInMinutes: params.expiresInMinutes,
            expiresAt: params.expiresAt.toISOString(),
          },
          timestamp: sentAt,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        this.logger.error(`Email webhook HTTP ${res.status} for ${params.toEmail}`);
        throw new ServiceUnavailableException(
          'Dịch vụ gửi email khôi phục tạm thời gián đoạn. Vui lòng thử lại sau ít phút.',
        );
      }

      const summary: MailDispatchSummary = {
        delivered: true,
        mode: 'WEBHOOK',
        toEmail: params.toEmail,
        subject,
        sentAt,
      };
      this.recordOutbox(summary);
      this.logger.log(`Đã gửi Email khôi phục mật khẩu tới ${params.toEmail}`);
      return summary;
    } catch (err: any) {
      if (err instanceof ServiceUnavailableException) throw err;
      this.logger.error(`Lỗi gửi Email khôi phục: ${err?.message || err}`);
      throw new ServiceUnavailableException(
        'Không thể kết nối dịch vụ gửi Email lúc này. Vui lòng thử lại sau.',
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
