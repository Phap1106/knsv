'use client';

import React from 'react';
import { Bot, FilePlus2, Sparkles, Zap } from 'lucide-react';

interface ChatQuickActionsBarProps {
  viewerRole: 'OWNER' | 'CLIENT';
  agreementVersion: number;
  sending: boolean;
  onQuickSend: (text: string) => void;
  onPrefillDraft: (text: string) => void;
  onOpenManualModal?: () => void;
}

export default function ChatQuickActionsBar({
  viewerRole,
  agreementVersion,
  sending,
  onQuickSend,
  onPrefillDraft,
  onOpenManualModal,
}: ChatQuickActionsBarProps) {
  if (viewerRole === 'CLIENT') {
    return (
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-[#667085]">Thao tác nhanh:</span>
        <button
          type="button"
          disabled={sending}
          onClick={() =>
            onQuickSend('@bot bao cao nhanh tien do va so tien con lai giup minh')
          }
          className="inline-flex items-center gap-1 rounded-full border border-[#D9D6FE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5925DC] transition hover:bg-[#F4F3FF] disabled:opacity-50"
        >
          <Sparkles className="h-3 w-3" />
          <span>Hỏi @bot tiến độ</span>
        </button>

        <button
          type="button"
          disabled={sending}
          onClick={() =>
            onQuickSend(
              '@bot hop dong hien tai con may luot sua mien phi va gom nhung hang muc nao?',
            )
          }
          className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition hover:bg-[#F9FAFB] disabled:opacity-50"
        >
          <Bot className="h-3 w-3 text-[#5925DC]" />
          <span>Số lượt sửa & HĐ v{agreementVersion}.0</span>
        </button>

        <button
          type="button"
          disabled={sending}
          onClick={() => onPrefillDraft('@bot làm thêm giúp mình: ')}
          className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition hover:bg-[#F9FAFB]"
        >
          <Zap className="h-3 w-3 text-[#18B418]" />
          <span>+ Yêu cầu thêm việc mới</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-[#667085]">Phản hồi nhanh:</span>
      <button
        type="button"
        disabled={sending}
        onClick={() =>
          onPrefillDraft(
            `Cập nhật tiến độ Hợp đồng v${agreementVersion}.0: Bên mình đang triển khai đúng hạn và sẽ tải bản xem trước lên phòng ngay khi hoàn thiện nhé!`,
          )
        }
        className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition hover:bg-[#F9FAFB]"
      >
        <Zap className="h-3 w-3 text-[#18B418]" />
        <span>Báo tiến độ nhanh cho khách</span>
      </button>

      {onOpenManualModal && (
        <button
          type="button"
          onClick={onOpenManualModal}
          className="inline-flex items-center gap-1 rounded-full border border-[#E4E7EC] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition hover:bg-[#F9FAFB]"
        >
          <FilePlus2 className="h-3 w-3" />
          <span>+ Báo giá Task bổ sung</span>
        </button>
      )}

      <button
        type="button"
        disabled={sending}
        onClick={() =>
          onQuickSend('@bot tom tat nhanh trang thai hop dong va cong no hien tai')
        }
        className="inline-flex items-center gap-1 rounded-full border border-[#D9D6FE] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5925DC] transition hover:bg-[#F4F3FF] disabled:opacity-50"
      >
        <Bot className="h-3 w-3" />
        <span>@bot tóm tắt phòng</span>
      </button>
    </div>
  );
}
