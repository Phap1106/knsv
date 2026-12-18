'use client';

import React from 'react';
import { Check, Loader2, Scale, Send, Star, X } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/deal-ui.util';

interface ReviewSubmittedCenteredPopupProps {
  review: any | null;
  onClose: () => void;
}

export function ReviewSubmittedCenteredPopup({
  review,
  onClose,
}: ReviewSubmittedCenteredPopupProps) {
  if (!review) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#111318]/35 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-2xl"
      >
        <div className="p-6 text-center">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#111318] text-white">
            <Check className="h-5 w-5" />
          </div>
          <h4 className="mt-3.5 text-sm font-semibold text-[#111318]">
            Đã ghi nhận đánh giá của bạn
          </h4>

          <div className="mt-2 flex items-center justify-center gap-1 text-[#111318]">
            {[1, 2, 3, 4, 5].map((s) => (
              <Star
                key={s}
                className={`h-4 w-4 ${
                  s <= review.starRating
                    ? 'fill-[#111318] text-[#111318]'
                    : 'text-[#D0D5DD]'
                }`}
              />
            ))}
          </div>

          {(review.quickTags || []).length > 0 && (
            <div className="mt-2.5 flex flex-wrap justify-center gap-1">
              {review.quickTags.map((t: string, i: number) => (
                <span
                  key={i}
                  className="rounded-md bg-[#F2F4F7] px-2 py-0.5 text-[10.5px] font-medium text-[#344054]"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          {review.commentText && (
            <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-[#475467]">
              &ldquo;{review.commentText}&rdquo;
            </p>
          )}

          {(review.imageUrls || []).length > 0 && (
            <div className="mt-2.5 flex justify-center gap-1.5">
              {review.imageUrls.map((u: string, idx: number) => (
                <img
                  key={idx}
                  src={resolveAssetUrl(u) || ''}
                  alt="Ảnh đánh giá"
                  className="h-11 w-11 rounded-md border border-[#EAECF0] object-cover"
                />
              ))}
            </div>
          )}

          <p className="mt-3 text-[11px] text-[#98A2B3]">
            Tự động đóng sau giây lát
          </p>
        </div>
        <div className="h-0.5 w-full bg-[#F2F4F7]">
          <div
            className="lp-progress h-full bg-[#111318]"
            style={{ animationDuration: '3600ms' }}
          />
        </div>
      </div>
    </div>
  );
}

interface ReviewAppealArbitrationModalProps {
  open: boolean;
  roomCode: string;
  rawOwnerReview: any | null;
  activeAppeal: any | null;
  appealInput: string;
  appealSending: boolean;
  appealErr: string;
  onChangeInput: (val: string) => void;
  onSendChat: (finalizeVerdict: boolean) => void;
  onClose: () => void;
}

export function ReviewAppealArbitrationModal({
  open,
  roomCode,
  rawOwnerReview,
  activeAppeal,
  appealInput,
  appealSending,
  appealErr,
  onChangeInput,
  onSendChat,
  onClose,
}: ReviewAppealArbitrationModalProps) {
  if (!open || !rawOwnerReview) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/45 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[84vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EAECF0] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-[#111318]" />
            <h3 className="text-sm font-semibold text-[#111318]">
              Kháng cáo &amp; Đối chiếu dữ liệu đánh giá
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#667085] hover:bg-[#F2F4F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          <div className="rounded-lg border border-[#EAECF0] bg-[#F8F9FB] p-3">
            <p className="font-semibold text-[#111318]">
              Nội dung bị kháng cáo ({rawOwnerReview.starRating} sao ·{' '}
              {rawOwnerReview.reviewerName}):
            </p>
            <p className="mt-1 text-[#475467]">
              &ldquo;{rawOwnerReview.commentText}&rdquo;
            </p>
          </div>

          {(activeAppeal?.chatTranscript || []).length === 0 ? (
            <div className="rounded-lg border border-[#EAECF0] bg-white p-3.5 leading-relaxed text-[#475467]">
              <p className="font-semibold text-[#111318]">
                Quy trình đối chiếu tự động từ cơ sở dữ liệu
              </p>
              <p className="mt-1">
                Hệ thống kiểm tra chéo nội dung đánh giá với biên bản gốc của Phòng #{roomCode} (thời điểm giao tệp so với hạn hợp đồng, chữ ký nghiệm thu, kiểm định 0KB và yêu cầu ngoài phạm vi). Nếu đánh giá sai sự thật khách quan, hệ thống tự động gỡ bỏ và khôi phục điểm uy tín.
              </p>
            </div>
          ) : (
            (activeAppeal.chatTranscript || []).map((turn: any, idx: number) => (
              <div
                key={idx}
                className={`rounded-lg p-3.5 leading-relaxed ${
                  turn.role === 'BOT_ARBITRATOR'
                    ? 'border border-[#EAECF0] bg-[#F8F9FB] text-[#111318]'
                    : 'ml-8 bg-[#111318] text-white'
                }`}
              >
                {turn.role === 'BOT_ARBITRATOR' && (
                  <p className="mb-1 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#667085]">
                    Hệ thống đối chiếu
                  </p>
                )}
                <p className="whitespace-pre-wrap">{turn.content}</p>
              </div>
            ))
          )}
        </div>

        {(!activeAppeal || activeAppeal.arbitrationStatus === 'CHATTING') && (
          <div className="space-y-2.5 border-t border-[#EAECF0] bg-[#F8F9FB] p-4 text-xs">
            {appealErr && <p className="text-[#B42318]">{appealErr}</p>}
            <textarea
              rows={2}
              value={appealInput}
              onChange={(e) => onChangeInput(e.target.value)}
              placeholder="Trình bày điểm không đúng sự thật so với biên bản dự án..."
              className="w-full resize-none rounded-lg border border-[#D0D5DD] bg-white p-2.5 text-xs text-[#111318] outline-none focus:border-[#111318]"
            />
            <div className="flex flex-wrap justify-end gap-2">
              {!activeAppeal && (
                <button
                  type="button"
                  disabled={appealSending}
                  onClick={() => onSendChat(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 font-medium text-[#344054] hover:bg-[#F9FAFB]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Kiểm tra biên bản</span>
                </button>
              )}
              <button
                type="button"
                disabled={appealSending}
                onClick={() => onSendChat(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-1.5 font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
              >
                {appealSending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Scale className="h-3.5 w-3.5" />
                )}
                <span>Xác nhận đối chiếu &amp; Phán quyết</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
