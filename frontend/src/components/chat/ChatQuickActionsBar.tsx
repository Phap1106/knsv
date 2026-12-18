'use client';

import React from 'react';
import { ArrowUpRight, Bot, FilePlus2, Sparkles } from 'lucide-react';

interface ChatQuickActionsBarProps {
  viewerRole: 'OWNER' | 'CLIENT';
  agreementVersion: number;
  sending: boolean;
  onQuickSend: (text: string) => void;
  onPrefillDraft: (text: string) => void;
  onOpenManualModal?: () => void;
}

const pillClass =
  'inline-flex shrink-0 min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DCE7F2] bg-[#F4F8FC] px-3 py-1 text-[11.5px] font-medium text-[#334155] transition hover:border-[#BAE6FD] hover:bg-[#E0F2FE]/70 hover:text-[#0369A1] disabled:opacity-50';

/** Thanh gợi ý thao tác nhanh tone xanh băng mát gọn trên cả Mobile và Desktop. */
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
      <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className="shrink-0 text-[11px] font-medium text-[#64748B]">
          Gợi ý:
        </span>
        <button
          type="button"
          disabled={sending}
          onClick={() =>
            onQuickSend('@bot Báo cáo nhanh tiến độ và số tiền còn lại giúp mình')
          }
          className={pillClass}
        >
          <Bot className="h-3 w-3 text-[#0284C7]" />
          <span>Kiểm tra tiến độ</span>
          <ArrowUpRight className="h-3 w-3 text-[#64748B]" />
        </button>

        <button
          type="button"
          disabled={sending}
          onClick={() =>
            onQuickSend(
              `@bot Hợp đồng v${agreementVersion}.0 hiện còn mấy lượt sửa miễn phí và gồm những hạng mục nào?`,
            )
          }
          className={pillClass}
        >
          <span>Lượt sửa &amp; HĐ v{agreementVersion}.0</span>
        </button>

        <button
          type="button"
          disabled={sending}
          onClick={() => onPrefillDraft('@bot Làm thêm giúp mình: ')}
          className={pillClass}
        >
          <Sparkles className="h-3 w-3 text-[#0284C7]" />
          <span>+ Yêu cầu thêm việc</span>
        </button>
      </div>
    );
  }

  return (
    <div className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <span className="shrink-0 text-[11px] font-medium text-[#64748B]">
        Thao tác:
      </span>
      <button
        type="button"
        disabled={sending}
        onClick={() =>
          onPrefillDraft(
            `Cập nhật tiến độ Hợp đồng v${agreementVersion}.0: Bên mình đang triển khai đúng hạn và sẽ tải bản xem trước lên phòng ngay khi hoàn thiện nhé!`,
          )
        }
        className={pillClass}
      >
        <span>Báo tiến độ nhanh</span>
      </button>

      {onOpenManualModal && (
        <button
          type="button"
          onClick={onOpenManualModal}
          className={pillClass}
        >
          <FilePlus2 className="h-3 w-3 text-[#0284C7]" />
          <span>Báo giá Task bổ sung</span>
        </button>
      )}

      <button
        type="button"
        disabled={sending}
        onClick={() =>
          onQuickSend('@bot Tóm tắt nhanh trạng thái hợp đồng và công nợ hiện tại')
        }
        className={pillClass}
      >
        <Bot className="h-3 w-3 text-[#0284C7]" />
        <span>Tóm tắt trạng thái phòng</span>
      </button>
    </div>
  );
}
