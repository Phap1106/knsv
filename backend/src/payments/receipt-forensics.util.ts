import * as crypto from 'crypto';
import sharp from 'sharp';
import { ReceiptForensicVerdict } from '../entities/payment-claim.entity';

export interface ReceiptForensicInput {
  receiptBuffer?: Buffer | null;
  isDuplicateHashInOtherDeal: boolean;
  claimedAmount: number;
  expectedRemainingAmount: number;
  expectedPaymentCode: string;
  expectedBankAccountNo?: string | null;
  bankRefCode?: string | null;
  transferNoteRaw?: string | null;
  recipientAccountInReceipt?: string | null;
}

export interface ReceiptForensicResult {
  receiptSha256: string | null;
  verdict: ReceiptForensicVerdict;
  summary: string;
  botCustomerNotice: string;
}

const IMAGE_EDITOR_SIGNATURES = [
  'adobe photoshop',
  'photoshop',
  'gimp',
  'canva',
  'photopea',
  'fakebill',
  'billgia',
  'paint.net',
  'illustrator',
  'coreldraw',
];

const UNCONFIRMED_OTP_KEYWORDS = [
  'xac nhan giao dich',
  'xác nhận giao dịch',
  'nhap ma otp',
  'nhập mã otp',
  'kiem tra thong tin truoc khi chuyen',
  'kiểm tra thông tin trước khi chuyển',
  'smart otp',
  'chua thuc hien',
];

export async function inspectTransferReceiptForensics(
  input: ReceiptForensicInput,
): Promise<ReceiptForensicResult> {
  let receiptSha256: string | null = null;
  let editorDetected: string | null = null;
  let suspiciousDimensions = false;

  if (input.receiptBuffer && input.receiptBuffer.length > 0) {
    receiptSha256 = crypto
      .createHash('sha256')
      .update(input.receiptBuffer)
      .digest('hex');

    if (input.isDuplicateHashInOtherDeal) {
      return {
        receiptSha256,
        verdict: 'SUSPECTED_FAKE_RECEIPT',
        summary:
          'Phát hiện mã băm SHA-256 của ảnh biên lai trùng lặp với một biên lai đã nộp trước đó ở giao dịch khác.',
        botCustomerNotice:
          '⚠️ CẢNH BÁO ĐỐI SOÁT (@bot): Ảnh biên lai chuyển khoản này có mã băm SHA-256 trùng khớp với chứng từ đã sử dụng ở giao dịch khác. Két tệp gốc chỉ mở khóa khi tài khoản ngân hàng thực nhận biến động số dư thật. Vui lòng kiểm tra lại và không sử dụng ảnh biên lai cũ/chỉnh sửa.',
      };
    }

    try {
      const meta = await sharp(input.receiptBuffer).metadata();
      const w = meta.width || 0;
      const h = meta.height || 0;
      if (w < 180 || h < 180) {
        suspiciousDimensions = true;
      }

      // Quét chuỗi chữ ký phần mềm chỉnh sửa trong vùng header EXIF / XMP / PNG tEXt (32KB đầu)
      const headerText = input.receiptBuffer
        .slice(0, Math.min(32768, input.receiptBuffer.length))
        .toString('latin1')
        .toLowerCase();

      for (const sig of IMAGE_EDITOR_SIGNATURES) {
        if (headerText.includes(sig)) {
          editorDetected = sig;
          break;
        }
      }
    } catch {
      return {
        receiptSha256,
        verdict: 'SUSPECTED_FAKE_RECEIPT',
        summary: 'Tệp ảnh biên lai bị hỏng cấu trúc nhị phân hoặc giả mạo định dạng ảnh.',
        botCustomerNotice:
          '⚠️ @bot phát hiện tệp ảnh biên lai không đúng cấu trúc ảnh chụp màn hình ngân hàng hợp lệ. Két tệp gốc giữ trạng thái khóa bảo vệ cho tới khi dòng tiền thực tế được xác nhận.',
      };
    }
  }

  if (editorDetected || suspiciousDimensions) {
    return {
      receiptSha256,
      verdict: 'SUSPECTED_FAKE_RECEIPT',
      summary: editorDetected
        ? `Phát hiện dấu vết phần mềm chỉnh sửa ảnh (${editorDetected}) trong siêu dữ liệu biên lai.`
        : 'Kích thước ảnh biên lai bất thường, không khớp chuẩn màn hình ứng dụng ngân hàng.',
      botCustomerNotice:
        '⚠️ NHẮC NHỞ PHÁP LÝ TỪ @bot: Hệ thống kiểm định phát hiện dấu hiệu ảnh biên lai đã qua công cụ chỉnh sửa hoặc kích thước không chuẩn xác, đồng thời ngân hàng chưa ghi nhận tiền vào. Lưu ý: PactVault đối soát trực tiếp qua mã giao dịch ngân hàng (không mở khóa dựa trên ảnh chụp màn hình). Mọi chứng từ tải lên đều được lưu vết SHA-256.',
    };
  }

  const noteLower = String(input.transferNoteRaw || '').toLowerCase();
  for (const kw of UNCONFIRMED_OTP_KEYWORDS) {
    if (noteLower.includes(kw)) {
      return {
        receiptSha256,
        verdict: 'UNCONFIRMED_OTP_SCREEN',
        summary:
          'Ảnh/nội dung biên lai đang ở bước "Xác nhận giao dịch / Nhập OTP" — lệnh chuyển khoản chưa hoàn tất.',
        botCustomerNotice:
          '💡 @bot nhắc nhẹ: Chứng từ bạn gửi có dấu hiệu đang ở màn hình "Xác nhận thông tin / Nhập mã OTP" trước khi bấm chuyển tiền. Vui lòng kiểm tra lại ứng dụng ngân hàng để chắc chắn giao dịch đã báo "Thành công" và số dư đã trừ nhé!',
      };
    }
  }

  if (
    input.expectedBankAccountNo &&
    input.recipientAccountInReceipt &&
    input.recipientAccountInReceipt.replace(/\D/g, '') !==
      input.expectedBankAccountNo.replace(/\D/g, '')
  ) {
    return {
      receiptSha256,
      verdict: 'AMOUNT_OR_ACCOUNT_MISMATCH',
      summary: `Số tài khoản nhận trên chứng từ (${input.recipientAccountInReceipt}) không khớp tài khoản Chủ phòng (${input.expectedBankAccountNo}).`,
      botCustomerNotice: `⚠️ @bot phát hiện Số tài khoản người nhận bạn cung cấp không khớp với tài khoản của Chủ phòng trên hợp đồng (${input.expectedBankAccountNo}). Két tệp tạm giữ khóa để tránh nhầm lẫn — vui lòng kiểm tra lại biên lai ngân hàng.`,
    };
  }

  if (
    input.claimedAmount > 0 &&
    input.claimedAmount < input.expectedRemainingAmount
  ) {
    const diff = input.expectedRemainingAmount - input.claimedAmount;
    return {
      receiptSha256,
      verdict: 'AMOUNT_OR_ACCOUNT_MISMATCH',
      summary: `Số tiền báo chuyển (${input.claimedAmount.toLocaleString('vi-VN')}đ) còn thiếu ${diff.toLocaleString('vi-VN')}đ so với công nợ mở khóa.`,
      botCustomerNotice: `💡 @bot ghi nhận bạn báo chuyển ${input.claimedAmount.toLocaleString('vi-VN')}đ, hiện còn thiếu ${diff.toLocaleString('vi-VN')}đ để đủ 100% điều kiện mở khóa tệp gốc.`,
    };
  }

  if (
    input.transferNoteRaw &&
    !input.transferNoteRaw
      .toUpperCase()
      .includes(input.expectedPaymentCode.toUpperCase())
  ) {
    return {
      receiptSha256,
      verdict: 'TYPO_MISSING_CODE',
      summary: `Nội dung chuyển khoản thiếu mã định danh tự động ${input.expectedPaymentCode}.`,
      botCustomerNotice: input.bankRefCode
        ? `🤖 @bot nhận thấy nội dung chuyển khoản chưa có mã ${input.expectedPaymentCode}, hệ thống đang tự động đối soát chéo qua Mã giao dịch ngân hàng (${input.bankRefCode}) và thông báo khẩn cho Chủ phòng kiểm tra trong < 15 phút.`
        : `💡 @bot nhận thấy nội dung chuyển khoản chưa kèm mã ${input.expectedPaymentCode}. Bạn nên bổ sung Mã giao dịch ngân hàng (FT...) để @bot đối soát chéo tự động nhanh hơn trong < 15 phút nhé!`,
    };
  }

  return {
    receiptSha256,
    verdict: 'CLEAN_OR_NONE',
    summary: 'Thông tin báo chuyển khoản hợp lệ — đang chạy đối soát tự động SLA < 15 phút.',
    botCustomerNotice: `🤖 @bot đã kích hoạt tiến trình Đối soát Thanh toán Tự động (< 15 phút) cho mã ${input.expectedPaymentCode}. Ngay khi API ngân hàng xác nhận hoặc Chủ phòng xác thực, két tệp gốc sẽ mở khóa tức thì và báo tin cho bạn!`,
  };
}
