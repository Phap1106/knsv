'use client';

import React, { useState } from 'react';
import { Loader2, ShieldAlert, X } from 'lucide-react';
import { apiFetch } from '@/lib/http';
import { formatVnd } from '@/lib/format';

export function AdminPlanGrantModal({
  user,
  onClose,
  onSaved,
}: {
  user: any;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [planTier, setPlanTier] = useState<'FREE' | 'PRO' | 'STUDIO'>(
    user.planTier || 'PRO',
  );
  const [durationDays, setDurationDays] = useState(30);
  const [note, setNote] = useState(
    user.planGrantNote || 'Cấp gói trải nghiệm miễn phí bởi Quản trị viên',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<any>(`/api/admin/users/${user.id}/plan`, {
        method: 'PATCH',
        body: JSON.stringify({
          planTier,
          durationDays,
          note,
        }),
      });
      onSaved(res.message);
    } catch (err: any) {
      setError(err.message || 'Không thể cập nhật gói cước');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#141413]">
              Chỉnh sửa & Cấp gói người dùng
            </h3>
            <p className="mt-0.5 text-xs text-[#6E6B63]">
              {user.fullName} ({user.email})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6E6B63] hover:bg-[#F5F3EE]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl bg-[#FFF7ED] p-3 text-xs leading-relaxed text-[#9A3412]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Gói do Admin cấp được ghi nhận <strong>0 đ (Không tính vào doanh thu thực tế)</strong> và tự động hiển thị nhãn thông báo trên hồ sơ của người dùng.
          </span>
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-medium text-[#4A4843]">Chọn gói áp dụng</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(['FREE', 'PRO', 'STUDIO'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setPlanTier(tier)}
                  className={`rounded-xl py-2 font-mono text-xs font-semibold transition ${
                    planTier === tier
                      ? 'bg-[#141413] text-[#FAF9F6]'
                      : 'bg-[#F5F3EE] text-[#4A4843] hover:bg-[#EDEAE2]'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
          </div>

          {planTier !== 'FREE' ? (
            <div>
              <label className="font-medium text-[#4A4843]">
                Thời hạn hiệu lực (số ngày)
              </label>
              <div className="mt-1.5 flex gap-2">
                {[7, 30, 90, 365].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDurationDays(d)}
                    className={`rounded-lg px-2.5 py-1.5 font-mono transition ${
                      durationDays === d
                        ? 'bg-[#141413] text-white'
                        : 'bg-[#F5F3EE] text-[#4A4843]'
                    }`}
                  >
                    {d} ngày
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={730}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-20 rounded-lg border border-[#D2CEC3] px-2.5 py-1.5 font-mono text-[#141413] outline-none"
                />
              </div>
            </div>
          ) : (
            <p className="rounded-xl bg-[#F5F3EE] px-3.5 py-2.5 text-xs leading-relaxed text-[#5C5952]">
              Gói <strong>FREE (Starter)</strong> áp dụng cố định chuẩn hệ thống:{' '}
              <strong>02 Phòng dự án</strong> &amp; <strong>05 lượt gọi AI/@bot</strong>. Để mở không giới hạn cho người dùng, hãy chọn cấp gói <strong>PRO</strong> hoặc <strong>STUDIO</strong>.
            </p>
          )}

          <div>
            <label className="font-medium text-[#4A4843]">
              Ghi chú hiển thị cho người dùng
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Cấp tài trợ đối tác trải nghiệm..."
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3 py-2 text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#F5F3EE] px-4 py-2 font-medium text-[#4A4843] hover:bg-[#EDEAE2]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2 font-semibold text-[#FAF9F6] hover:bg-[#2B2A27] disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Lưu cập nhật gói</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AdminBalanceAdjustModal({
  user,
  onClose,
  onSaved,
}: {
  user: any;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [deltaAmount, setDeltaAmount] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch<any>(
        `/api/admin/users/${user.id}/adjust-balance`,
        {
          method: 'POST',
          body: JSON.stringify({
            deltaAmount: Number(deltaAmount),
            reason,
          }),
        },
      );
      onSaved(res.message);
    } catch (err: any) {
      setError(err.message || 'Không thể điều chỉnh số dư');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="text-base font-semibold text-[#141413]">
              Điều chỉnh số dư Ví hoa hồng
            </h3>
            <p className="mt-0.5 text-xs text-[#6E6B63]">
              {user.email} • Hiện có:{' '}
              <strong className="font-mono text-[#141413]">
                {formatVnd(user.commissionBalance || 0)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#6E6B63] hover:bg-[#F5F3EE]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-xl bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5 text-xs">
          <div>
            <label className="font-medium text-[#4A4843]">
              Số tiền cộng/trừ (VNĐ — nhập dấu âm nếu trừ) *
            </label>
            <input
              type="number"
              required
              value={deltaAmount}
              onChange={(e) => setDeltaAmount(e.target.value)}
              placeholder="VD: 20000 hoặc -10000"
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3 py-2 font-mono text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
            />
          </div>
          <div>
            <label className="font-medium text-[#4A4843]">Lý do đối soát *</label>
            <input
              type="text"
              required
              minLength={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Thưởng chiến dịch giới thiệu đối tác..."
              className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3 py-2 text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#F5F3EE] px-4 py-2 font-medium text-[#4A4843]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141413] px-4 py-2 font-semibold text-white disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Xác nhận điều chỉnh</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
