'use client';

import React from 'react';
import { Check, ShieldCheck, Star, X } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/deal-ui.util';
import { formatDateShort } from '@/lib/format';

interface FreelancerReviewsModalProps {
  open: boolean;
  onClose: () => void;
  bundle: any | null;
}

export default function FreelancerReviewsDrawer({
  open,
  onClose,
  bundle,
}: FreelancerReviewsModalProps) {
  if (!open || !bundle) return null;
  const summary = bundle.freelancerSummary || {};
  const list: any[] = bundle.recentVerifiedReviews || [];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/40 p-4 backdrop-blur-[2px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-[#EAECF0] bg-white shadow-xl"
      >
        {/* Clean Silicon Centered Modal Header */}
        <div className="flex items-center justify-between border-b border-[#EAECF0] px-5 py-3.5">
          <div>
            <p className="font-mono text-[10.5px] font-medium uppercase tracking-wider text-[#667085]">
              Đánh giá xác thực
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-[#111318]">
              {summary.brandName}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-[#667085] transition hover:bg-[#F2F4F7] hover:text-[#111318]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Balanced Rating Summary */}
        <div className="border-b border-[#EAECF0] bg-[#F8F9FB] px-5 py-4">
          <div className="flex items-center gap-5">
            <div className="text-center">
              <p className="text-3xl font-bold tracking-tight text-[#111318] tabular-nums">
                {summary.ratingCount > 0 ? Number(summary.ratingAvg).toFixed(1) : '5.0'}
              </p>
              <div className="mt-1 flex items-center justify-center gap-0.5 text-[#111318]">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-3.5 w-3.5 ${
                      s <= Math.round(summary.ratingAvg || 5)
                        ? 'fill-[#111318] text-[#111318]'
                        : 'text-[#D0D5DD]'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-[11px] text-[#667085]">
                {summary.ratingCount || 0} đánh giá
              </p>
            </div>

            <div className="flex-1 space-y-1 text-[11px]">
              {[5, 4, 3, 2, 1].map((star) => {
                const cnt = summary.starDistribution?.[star] || 0;
                const pct =
                  summary.ratingCount > 0
                    ? Math.round((cnt / summary.ratingCount) * 100)
                    : star === 5
                      ? 100
                      : 0;
                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-5 font-mono text-[#475467]">{star}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#EAECF0]">
                      <div
                        className="h-full rounded-full bg-[#111318]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-6 text-right font-mono text-[#667085]">
                      {cnt}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Review Items Stream */}
        <div className="flex-1 divide-y divide-[#EAECF0] overflow-y-auto px-5 py-2 text-xs">
          {list.length === 0 ? (
            <p className="py-10 text-center text-[#667085]">
              Chưa có đánh giá công khai nào.
            </p>
          ) : (
            list.map((rev) => (
              <div key={rev.id} className="py-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#111318]">
                    {rev.reviewerName}{' '}
                    <span className="font-mono text-[10.5px] font-normal text-[#667085]">
                      · {rev.roomCodeMasked}
                    </span>
                  </span>
                  <span className="text-[11px] text-[#98A2B3]">
                    {formatDateShort(rev.createdAt)}
                  </span>
                </div>

                <div className="mt-1 flex items-center gap-1 text-[#111318]">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-3 w-3 ${
                        s <= rev.starRating
                          ? 'fill-[#111318] text-[#111318]'
                          : 'text-[#E4E7EC]'
                      }`}
                    />
                  ))}
                  {rev.verifiedOnTime && (
                    <span className="ml-2 inline-flex items-center gap-1 text-[10.5px] font-medium text-[#475467]">
                      <Check className="h-3 w-3 text-[#111318]" />
                      Đúng hạn
                    </span>
                  )}
                </div>

                {(rev.quickTags || []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {rev.quickTags.map((tag: string, i: number) => (
                      <span
                        key={i}
                        className="rounded-md bg-[#F2F4F7] px-2 py-0.5 text-[10.5px] font-medium text-[#344054]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                <p className="mt-2 leading-relaxed text-[#344054]">
                  {rev.commentText}
                </p>

                {(rev.imageUrls || []).length > 0 && (
                  <div className="mt-2.5 flex gap-2">
                    {rev.imageUrls.map((url: string, idx: number) => (
                      <img
                        key={idx}
                        src={resolveAssetUrl(url) || ''}
                        alt="Ảnh đánh giá"
                        className="h-14 w-14 rounded-md border border-[#EAECF0] object-cover"
                      />
                    ))}
                  </div>
                )}

                {rev.systemVerificationNote && (
                  <div className="mt-2 flex items-center gap-1.5 rounded-md border border-[#EAECF0] bg-[#F8F9FB] px-2.5 py-1.5 text-[11px] font-medium text-[#344054]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#111318]" />
                    <span>{rev.systemVerificationNote}</span>
                  </div>
                )}

                {rev.ownerReplyText && (
                  <div className="mt-2 rounded-md bg-[#F8F9FB] p-2.5 text-[11.5px] text-[#475467]">
                    <strong className="text-[#111318]">Phản hồi:</strong>{' '}
                    {rev.ownerReplyText}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
