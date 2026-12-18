'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ImagePlus, Loader2, Scale, ShieldCheck, Star } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import FreelancerReviewsDrawer from './FreelancerReviewsDrawer';
import {
  ReviewAppealArbitrationModal,
  ReviewSubmittedCenteredPopup,
} from './ReviewSubmissionAndAppealModals';

const POSITIVE_TAGS = [
  'Giao đúng hạn cam kết',
  'Đúng brief & chất lượng tốt',
  'Hỗ trợ chỉnh sửa nhiệt tình',
  'Trao đổi rõ ràng, chuyên nghiệp',
];

const CRITICAL_TAGS = [
  'Bàn giao chậm tiến độ',
  'Chưa sát yêu cầu brief',
  'Phản hồi tin nhắn chậm',
];

const STAR_LABELS: Record<number, string> = {
  5: 'Tuyệt vời',
  4: 'Hài lòng',
  3: 'Bình thường',
  2: 'Chưa hài lòng',
  1: 'Không hài lòng',
};

interface DealReviewAndAppealWidgetProps {
  viewerRole: 'CLIENT' | 'OWNER';
  roomCode: string;
  dealId?: string;
  roomToken?: string | null;
  isUnlocked: boolean;
  onUpdated?: () => Promise<void> | void;
}

export default function DealReviewAndAppealWidget({
  viewerRole,
  roomCode,
  dealId,
  roomToken,
  isUnlocked,
  onUpdated,
}: DealReviewAndAppealWidgetProps) {
  const [bundle, setBundle] = useState<any>(null);
  const [ownerAppealData, setOwnerAppealData] = useState<any>(null);
  const [reviewsModalOpen, setReviewsModalOpen] = useState(false);
  const [submittedPopup, setSubmittedPopup] = useState<any | null>(null);

  const [stars, setStars] = useState(5);
  const [selectedTags, setSelectedTags] = useState<string[]>([
    'Giao đúng hạn cam kết',
  ]);
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState('');

  const [appealModalOpen, setAppealModalOpen] = useState(false);
  const [appealInput, setAppealInput] = useState('');
  const [appealSending, setAppealSending] = useState(false);
  const [appealErr, setAppealErr] = useState('');
  const [reviewFormExpanded, setReviewFormExpanded] = useState(false);

  const loadData = useCallback(async () => {
    if (!roomCode) return;
    try {
      const pub = await apiFetch<any>(`/api/public/rooms/${roomCode}/reviews`);
      setBundle(pub);
      if (viewerRole === 'OWNER' && dealId) {
        const own = await apiFetch<any>(`/api/deals/${dealId}/review-appeal`);
        setOwnerAppealData(own);
      }
    } catch {
      // silent
    }
  }, [roomCode, viewerRole, dealId]);

  useEffect(() => {
    loadData();
  }, [loadData, isUnlocked]);

  useEffect(() => {
    if (!submittedPopup) return;
    const timer = setTimeout(() => setSubmittedPopup(null), 3600);
    return () => clearTimeout(timer);
  }, [submittedPopup]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleClientSubmitReview = async () => {
    if (!roomToken) return;
    setSubmitting(true);
    setFormErr('');
    try {
      const fd = new FormData();
      fd.append('starRating', String(stars));
      fd.append('quickTags', JSON.stringify(selectedTags));
      fd.append('commentText', comment.trim());
      for (const file of photos.slice(0, 3)) fd.append('images', file);

      const res = await apiFetch<any>(`/api/public/rooms/${roomCode}/reviews`, {
        method: 'POST',
        headers: { 'x-room-token': roomToken },
        body: fd,
      });

      setSubmittedPopup(
        res?.review || {
          starRating: stars,
          quickTags: selectedTags,
          commentText: comment.trim() || selectedTags.join(' · '),
        },
      );
      await loadData();
      await onUpdated?.();
    } catch (err: any) {
      setFormErr(err.message || 'Không thể gửi đánh giá lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendAppealChat = async (finalizeVerdict: boolean) => {
    const targetReview = ownerAppealData?.review || bundle?.currentRoomReview;
    if (!targetReview) return;
    const msg =
      appealInput.trim() ||
      (finalizeVerdict
        ? 'Đề nghị hệ thống đối chiếu biên bản dữ liệu và ra quyết định.'
        : '');
    if (msg.length < 4) {
      setAppealErr('Vui lòng nhập nội dung giải trình cụ thể.');
      return;
    }

    setAppealSending(true);
    setAppealErr('');
    try {
      await apiFetch(`/api/reviews/${targetReview.id}/appeal/chat`, {
        method: 'POST',
        body: JSON.stringify({ message: msg, finalizeVerdict }),
      });
      setAppealInput('');
      await loadData();
      await onUpdated?.();
    } catch (err: any) {
      setAppealErr(err.message || 'Không thể gửi yêu cầu kháng cáo');
    } finally {
      setAppealSending(false);
    }
  };

  const summary = bundle?.freelancerSummary;
  const activeReview = bundle?.currentRoomReview;
  const rawOwnerReview = ownerAppealData?.review;
  const activeAppeal = ownerAppealData?.appeal || bundle?.currentRoomAppeal;
  const wasRemoved =
    bundle?.wasCurrentRoomReviewRemovedByArbitration ||
    rawOwnerReview?.reviewStatus === 'REMOVED_BY_BOT_ARBITRATION';

  const suggestedTags = stars >= 4 ? POSITIVE_TAGS : CRITICAL_TAGS;

  return (
    <>
      <ReviewSubmittedCenteredPopup
        review={submittedPopup}
        onClose={() => setSubmittedPopup(null)}
      />

      <FreelancerReviewsDrawer
        open={reviewsModalOpen}
        onClose={() => setReviewsModalOpen(false)}
        bundle={bundle}
      />

      <ReviewAppealArbitrationModal
        open={appealModalOpen}
        roomCode={roomCode}
        rawOwnerReview={rawOwnerReview}
        activeAppeal={activeAppeal}
        appealInput={appealInput}
        appealSending={appealSending}
        appealErr={appealErr}
        onChangeInput={setAppealInput}
        onSendChat={handleSendAppealChat}
        onClose={() => setAppealModalOpen(false)}
      />

      {isUnlocked && (
        <div className="mt-4 border-t border-[#EAECF0] pt-3.5 text-xs">
          {wasRemoved ? (
            <div className="flex items-center justify-between gap-2 text-[#475467]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111318]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#111318]" />
                <span>
                  Đã gỡ đánh giá sai lệch · Khôi phục{' '}
                  {Number(summary?.ratingAvg || 5).toFixed(1)}★
                </span>
              </span>
              {summary?.ratingCount > 0 && (
                <button
                  type="button"
                  onClick={() => setReviewsModalOpen(true)}
                  className="font-medium text-[#475467] underline underline-offset-4 hover:text-[#111318]"
                >
                  Xem ({summary.ratingCount})
                </button>
              )}
            </div>
          ) : activeReview ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setReviewsModalOpen(true)}
                className="inline-flex items-center gap-1.5 font-medium text-[#111318] hover:underline"
              >
                <Star className="h-3.5 w-3.5 fill-[#111318] text-[#111318]" />
                <span>
                  Đã đánh giá {activeReview.starRating}.0 sao · Xem chi tiết
                </span>
              </button>

              {viewerRole === 'OWNER' && (
                <button
                  type="button"
                  onClick={() => setAppealModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1 text-[11px] font-medium text-[#344054] transition hover:border-[#111318] hover:text-[#111318]"
                >
                  <Scale className="h-3 w-3" />
                  <span>{activeAppeal ? 'Biên bản kháng cáo' : 'Kháng cáo'}</span>
                </button>
              )}
            </div>
          ) : viewerRole === 'CLIENT' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-lp-ink">
                  Đánh giá chất lượng dịch vụ
                </span>
                <button
                  type="button"
                  onClick={() => setReviewFormExpanded((v) => !v)}
                  className="text-[11.5px] font-semibold text-lp-accent hover:underline"
                >
                  {reviewFormExpanded ? 'Thu gọn' : STAR_LABELS[stars]}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      aria-label={`${s} sao — ${STAR_LABELS[s]}`}
                      title={`${s} sao — ${STAR_LABELS[s]}`}
                      onClick={() => {
                        setStars(s);
                        setSelectedTags([]);
                        setReviewFormExpanded(true);
                      }}
                      className="p-0.5 transition hover:opacity-80"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          s <= stars
                            ? 'fill-lp-ink text-lp-ink'
                            : 'text-[#D0D5DD]'
                        }`}
                      />
                    </button>
                  ))}
                </div>

                {!reviewFormExpanded && (
                  <button
                    type="button"
                    onClick={() => setReviewFormExpanded(true)}
                    className="rounded-full bg-lp-subtle px-3 py-1 text-[11px] font-semibold text-lp-ink ring-1 ring-lp-line transition hover:bg-lp-hover"
                  >
                    Viết đánh giá
                  </button>
                )}
              </div>

              {reviewFormExpanded && (
                <>
                  <div className="flex flex-wrap gap-1.5">
                {suggestedTags.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                        active
                          ? 'bg-[#111318] text-white'
                          : 'bg-[#F2F4F7] text-[#344054] hover:bg-[#E4E7EC]'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>

              <textarea
                rows={2}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Nhận xét ngắn gọn (tùy chọn)..."
                className="w-full resize-none rounded-md border border-[#D0D5DD] bg-white px-2.5 py-2 text-xs text-[#111318] outline-none focus:border-[#111318]"
              />

              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#D0D5DD] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#344054] hover:bg-[#F9FAFB]">
                  <ImagePlus className="h-3.5 w-3.5 text-[#667085]" />
                  <span>
                    {photos.length > 0 ? `${photos.length}/3 ảnh` : 'Đính kèm ảnh'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) =>
                      setPhotos(Array.from(e.target.files || []).slice(0, 3))
                    }
                  />
                </label>

                <button
                  type="button"
                  onClick={handleClientSubmitReview}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#111318] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#262932] disabled:opacity-50"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Gửi đánh giá</span>
                </button>
              </div>

              {formErr && <p className="text-[11px] text-[#B42318]">{formErr}</p>}
                </>
              )}
            </div>
          ) : summary?.ratingCount > 0 ? (
            <div className="flex items-center justify-between text-[#475467]">
              <span>Uy tín đánh giá: {Number(summary.ratingAvg).toFixed(1)}★</span>
              <button
                type="button"
                onClick={() => setReviewsModalOpen(true)}
                className="underline underline-offset-4 hover:text-[#111318]"
              >
                Xem ({summary.ratingCount})
              </button>
            </div>
          ) : null}
        </div>
      )}
    </>
  );
}
