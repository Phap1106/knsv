export const BRAND_NAME = 'PactVault';

export const VIETNAM_BANKS = [
  { bin: '970422', shortName: 'MBBank', name: 'Ngân hàng Quân Đội (MB)' },
  { bin: '970436', shortName: 'Vietcombank', name: 'Ngân hàng Ngoại Thương (VCB)' },
  { bin: '970407', shortName: 'Techcombank', name: 'Ngân hàng Kỹ Thương (TCB)' },
  { bin: '970415', shortName: 'VietinBank', name: 'Ngân hàng Công Thương (CTG)' },
  { bin: '970418', shortName: 'BIDV', name: 'Ngân hàng Đầu Tư & Phát Triển (BIDV)' },
  { bin: '970416', shortName: 'ACB', name: 'Ngân hàng Á Châu (ACB)' },
  { bin: '970423', shortName: 'TPBank', name: 'Ngân hàng Tiên Phong (TPBank)' },
  { bin: '970432', shortName: 'VPBank', name: 'Ngân hàng Việt Nam Thịnh Vượng (VPBank)' },
  { bin: '970403', shortName: 'Sacombank', name: 'Ngân hàng Sài Gòn Thương Tín (STB)' },
  { bin: '970441', shortName: 'VIB', name: 'Ngân hàng Quốc Tế (VIB)' },
];

export const DEAL_STATUS_META: Record<
  string,
  { label: string; badgeClass: string }
> = {
  DRAFT: {
    label: 'Bản nháp',
    badgeClass: 'bg-[#F5F3EE] text-[#5C5952] border-[#E5E2DA]',
  },
  WAITING_CONFIRM: {
    label: 'Chờ khách ký xác nhận',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  },
  IN_PROGRESS: {
    label: 'Đã niêm phong • Đang làm',
    badgeClass: 'bg-[#F5F3EE] text-[#141413] border-[#D2CEC3]',
  },
  DELIVERED_LOCKED: {
    label: 'Đã gửi bản đóng dấu • Chờ VietQR',
    badgeClass: 'bg-[#FFFBEB] text-[#92400E] border-[#FCD34D]',
  },
  COMPLETED_UNLOCKED: {
    label: 'Đã nhận đủ tiền • Đã mở tệp gốc',
    badgeClass: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  },
};
