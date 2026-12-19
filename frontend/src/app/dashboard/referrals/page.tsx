'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  Loader2,
  Sparkles,
  Wallet,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';

export default function ReferralsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [copiedType, setCopiedType] = useState<'CODE' | 'LINK' | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    tone: 'ok' | 'err';
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/referrals/me');
      setData(res);
      if (!withdrawAmount && res?.commissionBalance >= (res?.policy?.minPayoutVnd || 50000)) {
        setWithdrawAmount(String(res.commissionBalance));
      }
    } catch (err: any) {
      setNotice({ tone: 'err', text: err.message || 'Không thể tải dữ liệu giới thiệu' });
    } finally {
      setLoading(false);
    }
  }, [withdrawAmount]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCopy = (val: string, type: 'CODE' | 'LINK') => {
    navigator.clipboard.writeText(val);
    setCopiedType(type);
    window.setTimeout(() => setCopiedType(null), 1800);
  };

  const handleRedeemPlan = async (targetPlan: 'PRO' | 'STUDIO') => {
    setSubmittingAction(targetPlan);
    setNotice(null);
    try {
      const res = await apiFetch<any>('/api/referrals/redeem-plan', {
        method: 'POST',
        body: JSON.stringify({ targetPlan }),
      });
      setNotice({ tone: 'ok', text: res.message });
      await loadData();
    } catch (err: any) {
      setNotice({ tone: 'err', text: err.message || 'Không thể đổi gói bằng số dư' });
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAction('WITHDRAW');
    setNotice(null);
    try {
      const res = await apiFetch<any>('/api/referrals/withdraw', {
        method: 'POST',
        body: JSON.stringify({ amount: Number(withdrawAmount) }),
      });
      setNotice({ tone: 'ok', text: res.message });
      setWithdrawAmount('');
      await loadData();
    } catch (err: any) {
      setNotice({ tone: 'err', text: err.message || 'Không thể tạo lệnh rút hoa hồng' });
    } finally {
      setSubmittingAction(null);
    }
  };

  const policy = data?.policy || {
    commissionPercent: 20,
    minPayoutVnd: 50000,
    firstOrderDiscountPercent: 10,
    firstOrderBonusDays: 7,
    proPrice: 69000,
    studioPrice: 199000,
  };
  const balance = Number(data?.commissionBalance || 0);

  return (
    <WorkspaceShell
      title="Giới thiệu & Hoa hồng"
      breadcrumb="Tài chính • Tăng trưởng đối tác"
    >
      {notice && (
        <div
          className={`mb-5 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium ${
            notice.tone === 'ok'
              ? 'bg-[#F0FDF4] text-[#15803D]'
              : 'bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="py-16 text-center text-xs text-[#64748B]">
          Đang tải thông tin mã giới thiệu & ví hoa hồng...
        </div>
      ) : (
        <div className="space-y-8">
          {/* Phần 1: Link & Chính sách khuyến mãi song phương — Phẳng, không lồng viền */}
          <section className="rounded-2xl bg-[#FAF9F6] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-[#6E6B63]">
                  <Gift className="h-3.5 w-3.5 text-[#15803D]" />
                  Chương trình Đối tác Tăng trưởng PactVault
                </span>
                <h2 className="mt-1 font-editorial text-xl text-[#141413] sm:text-2xl">
                  Tặng ưu đãi đơn đầu cho đồng nghiệp — nhận {policy.commissionPercent}% hoa hồng doanh thu thực.
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5C5952]">
                  Cơ chế <strong>Chống buff tài khoản ảo 100%</strong>: tạo tài khoản miễn phí không phát sinh thưởng ảo. Khi người đăng ký qua link của bạn thanh toán gói PRO/STUDIO lần đầu qua SePay, họ được{' '}
                  <strong>
                    giảm ngay {policy.firstOrderDiscountPercent || 10}% + tặng thêm 0{policy.firstOrderBonusDays || 7} ngày sử dụng (37 ngày)
                  </strong>
                  ; bạn nhận ngay <strong>{policy.commissionPercent}% hoa hồng tiền mặt thực</strong> vào Ví hoa hồng và tiếp tục hưởng {policy.commissionPercent}% cho các lần gia hạn trong 12 tháng đầu.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-[#141413]">
                  {data?.referralCode || '—'}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(data?.referralCode || '', 'CODE')}
                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] shadow-2xs hover:bg-[#F1EFE9]"
                >
                  {copiedType === 'CODE' ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>Sao chép mã</span>
                </button>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <input
                type="text"
                readOnly
                value={data?.referralLink || ''}
                aria-label="Đường dẫn giới thiệu cá nhân"
                className="w-full rounded-xl bg-white px-3.5 py-2.5 font-mono text-xs text-[#141413] outline-none"
              />
              <button
                type="button"
                onClick={() => handleCopy(data?.referralLink || '', 'LINK')}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2.5 text-xs font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27]"
              >
                {copiedType === 'LINK' ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedType === 'LINK' ? 'Đã chép link REF' : 'Sao chép Link giới thiệu'}</span>
              </button>
            </div>
          </section>

          {/* Phần 2: Dải 4 chỉ số phẳng phân tách bằng đường kẻ đơn */}
          <section className="grid grid-cols-2 divide-y divide-[#E6EAF0] border-y border-[#E6EAF0] py-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            {[
              { label: 'Lượt đăng ký hợp lệ', value: `${data?.invitedSignups || 0} tài khoản` },
              { label: 'Đơn nâng cấp trả phí', value: `${data?.paidConversions || 0} đơn` },
              { label: 'Tổng hoa hồng tích lũy', value: formatVnd(data?.totalCommissionEarned || 0) },
              { label: 'Số dư khả dụng', value: formatVnd(balance), highlight: true },
            ].map((item, idx) => (
              <div
                key={item.label}
                className={`py-2 sm:py-0 ${idx > 0 ? 'sm:pl-6' : ''} ${idx < 3 ? 'sm:pr-6' : ''}`}
              >
                <p className="text-[11px] text-[#64748B]">{item.label}</p>
                <p
                  className={`mt-1 font-mono text-lg font-semibold ${
                    item.highlight ? 'text-[#15803D]' : 'text-[#0F172A]'
                  }`}
                >
                  {item.value}
                </p>
              </div>
            ))}
          </section>

          {/* Phần 3: Sử dụng số dư Ví hoa hồng (Đổi gói ngay hoặc Rút về VietQR) */}
          <section className="grid gap-6 border-b border-[#E6EAF0] pb-8 lg:grid-cols-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <Sparkles className="h-4 w-4 text-[#2563EB]" />
                <span>Đổi số dư lấy gói không giới hạn tức thì</span>
              </h3>
              <p className="mt-1 text-xs text-[#64748B]">
                Không cần chờ duyệt — kích hoạt hoặc cộng dồn thêm 30 ngày ngay lập tức từ số dư hoa hồng.
              </p>
              <div className="mt-3.5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={balance < policy.proPrice || submittingAction !== null}
                  onClick={() => void handleRedeemPlan('PRO')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#1E293B] disabled:opacity-40"
                >
                  {submittingAction === 'PRO' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Đổi 30 ngày PRO ({formatVnd(policy.proPrice)})</span>
                </button>
                <button
                  type="button"
                  disabled={balance < policy.studioPrice || submittingAction !== null}
                  onClick={() => void handleRedeemPlan('STUDIO')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F1F5F9] px-4 py-2.5 text-xs font-semibold text-[#0F172A] transition hover:bg-[#E2E8F0] disabled:opacity-40"
                >
                  {submittingAction === 'STUDIO' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Đổi 30 ngày STUDIO ({formatVnd(policy.studioPrice)})</span>
                </button>
              </div>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <Wallet className="h-4 w-4 text-[#15803D]" />
                <span>Rút tiền mặt về tài khoản VietQR</span>
              </h3>
              <p className="mt-1 text-xs text-[#64748B]">
                {data?.isBankConfigured ? (
                  <>Nhận qua: <strong>{data.bankSummary}</strong> (Tối thiểu {formatVnd(policy.minPayoutVnd)})</>
                ) : (
                  <>
                    Chưa gắn tài khoản nhận tiền —{' '}
                    <Link href="/dashboard/bank" className="font-semibold text-[#2563EB] underline">
                      cập nhật tại mục Ngân hàng
                    </Link>
                  </>
                )}
              </p>
              <form onSubmit={handleWithdraw} className="mt-3.5 flex items-center gap-2">
                <input
                  type="number"
                  min={policy.minPayoutVnd}
                  max={Math.max(policy.minPayoutVnd, balance)}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={`Tối thiểu ${policy.minPayoutVnd}`}
                  className="w-44 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-mono text-xs text-[#0F172A] outline-none focus:border-[#0F172A]"
                />
                <button
                  type="submit"
                  disabled={
                    !data?.isBankConfigured ||
                    balance < policy.minPayoutVnd ||
                    submittingAction !== null
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#166534] disabled:opacity-40"
                >
                  {submittingAction === 'WITHDRAW' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  )}
                  <span>Gửi lệnh rút</span>
                </button>
              </form>
            </div>
          </section>

          {/* Phần 4: Lịch sử ghi nhận thưởng & rút tiền — Bảng phẳng sạch sẽ */}
          <div className="grid gap-8 lg:grid-cols-2">
            <section>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Lịch sử giới thiệu & cộng hoa hồng
              </h3>
              {(!data?.rewards || data.rewards.length === 0) ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  Chưa có lượt đăng ký nào qua mã giới thiệu của bạn.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E6EAF0] text-xs">
                  {data.rewards.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-[#0F172A]">
                          {r.referredName}{' '}
                          <span className="font-mono text-[#64748B]">({r.referredEmailMasked})</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {r.eventType === 'PAID_COMMISSION'
                            ? `Thanh toán đơn ${r.sourceOrderCode}`
                            : 'Đăng ký mở tài khoản mới'}{' '}
                          • {formatDateShort(r.createdAt)}
                        </p>
                      </div>
                      <div className="text-right font-mono font-semibold">
                        {r.status === 'FLAGGED_SELF_REFERRAL' ? (
                          <span className="text-[11px] text-[#B45309]">Bị từ chối (Trùng TT)</span>
                        ) : r.commissionAmount > 0 ? (
                          <span className="text-[#15803D]">
                            +{formatVnd(r.commissionAmount)}
                            {r.bonusAiGranted > 0 ? ` (+${r.bonusAiGranted} AI)` : ''}
                          </span>
                        ) : r.bonusAiGranted > 0 ? (
                          <span className="text-[#2563EB]">+{r.bonusAiGranted} lượt AI</span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#64748B]">
                            Chờ nâng cấp gói (-{policy.firstOrderDiscountPercent || 10}%)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Lịch sử rút hoa hồng & đổi gói
              </h3>
              {(!data?.payouts || data.payouts.length === 0) ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  Chưa phát sinh giao dịch rút tiền hoặc quy đổi gói cước.
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E6EAF0] text-xs">
                  {data.payouts.map((p: any) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-medium text-[#0F172A]">
                          {p.payoutType === 'PLAN_REDEMPTION'
                            ? p.adminNote || 'Đổi gói không giới hạn'
                            : `Rút về ${p.bankShortName} • ${p.bankAccountNo}`}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {formatDateShort(p.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-[#0F172A]">
                          -{formatVnd(p.amount)}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                            p.status === 'PAID'
                              ? 'bg-[#F0FDF4] text-[#15803D]'
                              : p.status === 'REJECTED'
                                ? 'bg-[#FEF2F2] text-[#991B1B]'
                                : 'bg-[#FFF7ED] text-[#C2410C]'
                          }`}
                        >
                          {p.status === 'PAID'
                            ? 'Hoàn tất'
                            : p.status === 'REJECTED'
                              ? 'Đã hoàn ví'
                              : 'Chờ duyệt'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </WorkspaceShell>
  );
}
