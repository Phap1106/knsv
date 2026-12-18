'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Wand2,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import EditableClauseList from '@/components/deal/EditableClauseList';
import QuotaPaywallModal from '@/components/billing/QuotaPaywallModal';
import { ApiError, apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';
import { UserProfile } from '@/lib/types';

export default function CreateDealPage() {
  const router = useRouter();
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

  const [rawBrief, setRawBrief] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [baseAmount, setBaseAmount] = useState<number>(1000000);
  const [depositAmount, setDepositAmount] = useState<number>(0);
  const [maxFreeRevisions, setMaxFreeRevisions] = useState<number>(2);
  const [extraRevisionFee, setExtraRevisionFee] = useState<number>(150000);
  const [deadlineDays, setDeadlineDays] = useState<number>(3);
  const [deliverables, setDeliverables] = useState<string[]>([
    'Hoàn thiện sản phẩm đúng định dạng và chất lượng đã thống nhất',
  ]);
  const [outOfScope, setOutOfScope] = useState<string[]>([
    'Không bao gồm bàn giao tệp dự án thô hoặc hạng mục ngoài danh sách trên',
  ]);

  const [maxParticipants, setMaxParticipants] = useState<number>(2);
  const [customPin, setCustomPin] = useState<string>('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [paywall, setPaywall] = useState<{
    open: boolean;
    message: string;
    errorCode?: string;
  }>({ open: false, message: '' });

  const tierCap =
    userProfile?.isUnlimited && userProfile.planTier === 'STUDIO'
      ? 50
      : userProfile?.isUnlimited
        ? 20
        : 5;

  const handleExtractWithAi = async () => {
    if (rawBrief.trim().length < 8) {
      setError('Vui lòng dán yêu cầu của khách hàng (ít nhất 8 ký tự).');
      return;
    }
    setError('');
    setExtracting(true);
    setAiNote(null);

    try {
      const res = await apiFetch('/api/ai/extract-deal', {
        method: 'POST',
        body: JSON.stringify({ rawBrief: rawBrief.trim() }),
      });
      setTitle(res.title || '');
      setClientName(res.clientName || 'Khách hàng');
      setBaseAmount(Number(res.baseAmount) || 500000);
      setDepositAmount(Number(res.depositAmount) || 0);
      setMaxFreeRevisions(Number(res.maxFreeRevisions ?? 2));
      setExtraRevisionFee(Number(res.extraRevisionFee) || 100000);
      setDeadlineDays(Number(res.deadlineDays) || 3);
      if (Array.isArray(res.deliverables) && res.deliverables.length > 0) {
        setDeliverables(res.deliverables);
      }
      if (Array.isArray(res.outOfScope) && res.outOfScope.length > 0) {
        setOutOfScope(res.outOfScope);
      }
      setAiNote('Đã tự động điền các điều khoản từ tin nhắn khách hàng.');
    } catch (err: any) {
      if (err instanceof ApiError && err.statusCode === 402) {
        setPaywall({ open: true, message: err.message, errorCode: err.errorCode });
      } else {
        setError(err.message || 'Không thể kết nối tới dịch vụ phân tích AI');
      }
    } finally {
      setExtracting(false);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Vui lòng nhập tên công việc.');
      return;
    }
    if (customPin && !/^\d{4,6}$/.test(customPin)) {
      setError('Mã PIN tùy chọn cần gồm 4–6 chữ số.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const created = await apiFetch('/api/deals', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          clientName: clientName.trim() || 'Khách hàng',
          rawBriefText: rawBrief.trim() || null,
          baseAmount: Number(baseAmount),
          depositAmount: Number(depositAmount),
          maxFreeRevisions: Number(maxFreeRevisions),
          extraRevisionFee: Number(extraRevisionFee),
          deadlineDays: Number(deadlineDays),
          deliverables,
          outOfScope,
          maxParticipants: Math.min(tierCap, Math.max(1, Number(maxParticipants))),
          customPin: customPin.trim() || undefined,
        }),
      });
      router.push(`/dashboard/deals/${created.id}`);
    } catch (err: any) {
      if (err instanceof ApiError && err.statusCode === 402) {
        setPaywall({ open: true, message: err.message, errorCode: err.errorCode });
      } else {
        setError(err.message || 'Không thể tạo phòng giao dịch');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <WorkspaceShell
      title="Tạo phòng thỏa thuận mới"
      onProfileRefreshed={setUserProfile}
    >
      <QuotaPaywallModal
        open={paywall.open}
        reasonMessage={paywall.message}
        errorCode={paywall.errorCode}
        onClose={() => setPaywall({ open: false, message: '' })}
      />

      <div className="mx-auto max-w-2xl space-y-5">
        {error && (
          <div className="rounded-xl border border-[#FDA29B] bg-[#FEF3F2] px-4 py-3 text-xs text-[#B42318]">
            {error}
          </div>
        )}

        {/* Quick AI Auto-fill Box */}
        <div className="paper-card mobile-flat-card rounded-xl bg-white py-4 sm:p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold text-[#111318]">
              Bóc tách nhanh từ tin nhắn khách hàng
            </p>
          </div>
          <textarea
            rows={3}
            value={rawBrief}
            onChange={(e) => setRawBrief(e.target.value)}
            placeholder="Dán tin nhắn Zalo/Messenger của khách để AI tự động trích xuất hạng mục, giá trị và thời hạn..."
            className="mt-3 w-full rounded-lg border border-[#D0D5DD] bg-[#F9FAFB] p-3 text-sm text-[#111318] outline-none placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white dark:border-[#2A3046] dark:bg-[#11131B] dark:text-[#F8FAFC] dark:focus:border-[#3B82F6] dark:focus:bg-[#151824]"
          />
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="text-xs text-[#15803D]">{aiNote || ''}</span>
            <button
              type="button"
              onClick={handleExtractWithAi}
              disabled={extracting || !rawBrief.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#262932] disabled:opacity-50"
            >
              {extracting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Đang điền...</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>Tự động điền bằng AI</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Clean Essential Room Form */}
        <form
          onSubmit={handleCreateRoom}
          className="paper-card mobile-flat-card mobile-flat-card-last space-y-5 rounded-xl bg-white py-4 sm:p-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#344054]">
                Tên công việc *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Thiết kế 5 banner quảng cáo mỹ phẩm"
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#344054]">
                Tên khách hàng
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="VD: Chị Hương"
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 text-sm text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#344054]">
                Giá trọn gói (VNĐ) *
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                required
                value={baseAmount}
                onChange={(e) => setBaseAmount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#344054]">
                Thời gian giao (ngày)
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={deadlineDays}
                onChange={(e) => setDeadlineDays(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 font-mono text-sm text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#344054]">
                Số lần sửa miễn phí
              </label>
              <input
                type="number"
                min={0}
                max={20}
                value={maxFreeRevisions}
                onChange={(e) => setMaxFreeRevisions(Number(e.target.value))}
                className="mt-1.5 w-full rounded-lg border border-[#D0D5DD] bg-white px-3.5 py-2.5 font-mono text-sm text-[#111318] outline-none focus:border-[#111318]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="flex items-center justify-between text-xs font-semibold text-[#344054]">
                <span>Giới hạn số người được vào phòng (Chống spam)</span>
                <span className="font-mono text-[11px] font-normal text-[#667085]">
                  Tối đa {tierCap} người
                </span>
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                {[1, 2, 3, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMaxParticipants(Math.min(tierCap, n))}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                      maxParticipants === n
                        ? 'border-[#111318] bg-[#111318] text-white'
                        : 'border-[#D0D5DD] bg-white text-[#475467] hover:bg-[#F9FAFB]'
                    }`}
                  >
                    {n} người
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={tierCap}
                  value={maxParticipants}
                  onChange={(e) =>
                    setMaxParticipants(
                      Math.min(tierCap, Math.max(1, Number(e.target.value))),
                    )
                  }
                  className="w-20 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-1.5 font-mono text-xs text-[#111318] outline-none focus:border-[#111318]"
                />
              </div>
            </div>
          </div>

          <EditableClauseList
            label="Hạng mục cam kết bàn giao"
            items={deliverables}
            placeholder="Thêm hạng mục bàn giao..."
            onChange={setDeliverables}
          />

          {/* Collapsible Advanced Options so the form stays super clean */}
          <div className="border-t border-[#EAECF0] pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475467] hover:text-[#111318]"
            >
              {showAdvanced ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
              <span>
                Tùy chọn nâng cao (Mã PIN riêng, phụ phí sửa vượt lượt, điều khoản loại trừ)
              </span>
            </button>

            {showAdvanced && (
              <div className="mt-4 space-y-4 rounded-xl bg-[#F8F9FB] p-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-[#475467]">
                      Mã PIN riêng (4–6 số)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={customPin}
                      onChange={(e) =>
                        setCustomPin(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))
                      }
                      placeholder="Tự sinh nếu để trống"
                      className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#111318]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475467]">
                      Phụ phí sửa vượt lượt
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={extraRevisionFee}
                      onChange={(e) => setExtraRevisionFee(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#111318]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475467]">
                      Tiền cọc đề xuất
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 font-mono text-xs outline-none focus:border-[#111318]"
                    />
                  </div>
                </div>

                <EditableClauseList
                  label="Hạng mục không bao gồm trong giá gốc"
                  items={outOfScope}
                  placeholder="VD: Không bao gồm bàn giao file thiết kế gốc..."
                  mutedItems
                  onChange={setOutOfScope}
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18B418] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#149E14] disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <span>
                  Tạo phòng (<span className="whitespace-nowrap">{formatVnd(baseAmount)}</span>) &amp; Lấy link gửi khách
                </span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </WorkspaceShell>
  );
}
