'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, CheckCircle2, QrCode, RefreshCw, X } from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';

export default function AdminFinancePage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'PAYOUTS' | 'LEDGER' | 'BALANCES'>(
    'PAYOUTS',
  );
  const [previewQr, setPreviewQr] = useState<any | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<any>('/api/admin/finance');
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const handleProcessPayout = async (
    id: string,
    action: 'APPROVE_PAID' | 'REJECT_REFUND',
  ) => {
    setProcessingId(id);
    setNotice(null);
    try {
      const res = await apiFetch<any>(`/api/admin/finance/payouts/${id}/process`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      setNotice({ tone: 'ok', text: res.message });
      setPreviewQr(null);
      await loadFinance();
    } catch (err: any) {
      setNotice({ tone: 'err', text: err.message || 'Không thể xử lý yêu cầu' });
    } finally {
      setProcessingId(null);
    }
  };

  const s = data?.summary || {};

  return (
    <AdminShell
      title="Quản lý Số dư & Doanh thu"
      subtitle="Đối soát doanh thu thực SePay, quỹ số dư hoa hồng người dùng và duyệt lệnh rút VietQR"
      actions={
        <button
          type="button"
          onClick={() => void loadFinance()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#EDEAE2]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Làm mới</span>
        </button>
      }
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
        <div className="py-16 text-center text-xs text-[#6E6B63]">
          Đang tải sổ cái tài chính...
        </div>
      ) : (
        <div className="space-y-7">
          {/* Dải tổng hợp tài chính phẳng */}
          <section className="grid grid-cols-2 divide-y divide-[#EDEAE2] border-b border-[#EDEAE2] pb-5 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            <div className="py-2 lg:py-0 lg:pr-6">
              <p className="text-xs text-[#6E6B63]">Doanh thu thực thu (SePay)</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#15803D]">
                {formatVnd(s.realRevenueVnd || 0)}
              </p>
            </div>
            <div className="py-2 lg:px-6 lg:py-0">
              <p className="text-xs text-[#6E6B63]">Gói Admin cấp miễn phí</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#B45309]">
                {s.adminFreeGrantsCount || 0} lượt (0 đ DT)
              </p>
            </div>
            <div className="py-2 lg:px-6 lg:py-0">
              <p className="text-xs text-[#6E6B63]">Tổng số dư Ví Users hiện giữ</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#141413]">
                {formatVnd(s.totalWalletBalancesVnd || 0)}
              </p>
            </div>
            <div className="py-2 lg:py-0 lg:pl-6">
              <p className="text-xs text-[#6E6B63]">Hoa hồng đã chi trả ngân hàng</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#141413]">
                {formatVnd(s.paidOutBankVnd || 0)}
              </p>
            </div>
          </section>

          {/* Chuyển tab phẳng */}
          <div className="flex flex-wrap gap-2 border-b border-[#EDEAE2] pb-3 text-xs">
            {[
              {
                id: 'PAYOUTS',
                label: `Yêu cầu rút hoa hồng (${s.pendingWithdrawalsCount || 0} chờ duyệt)`,
              },
              { id: 'LEDGER', label: 'Sổ cái đơn gói cước (Thực thu vs Cấp Free)' },
              { id: 'BALANCES', label: 'Số dư Ví người dùng' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className={`rounded-lg px-3.5 py-1.5 font-semibold transition ${
                  activeTab === t.id
                    ? 'bg-[#141413] text-[#FAF9F6]'
                    : 'bg-[#F5F3EE] text-[#5C5952] hover:text-[#141413]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeTab === 'PAYOUTS' && (
            <div className="divide-y divide-[#EDEAE2] text-xs">
              {(!data?.payoutRequests || data.payoutRequests.length === 0) ? (
                <p className="py-8 text-[#6E6B63]">
                  Chưa có yêu cầu rút số dư hoa hồng nào.
                </p>
              ) : (
                data.payoutRequests.map((p: any) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div>
                      <p className="font-semibold text-[#141413]">
                        {p.userName}{' '}
                        <span className="font-normal text-[#6E6B63]">({p.userEmail})</span>
                      </p>
                      <p className="mt-0.5 text-[#5C5952]">
                        {p.payoutType === 'PLAN_REDEMPTION'
                          ? p.adminNote
                          : `${p.bankShortName} • ${p.bankAccountNo} (${p.bankAccountName})`}{' '}
                        • {formatDateShort(p.createdAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-[#141413]">
                        {formatVnd(p.amount)}
                      </span>
                      {p.status === 'PENDING' ? (
                        <>
                          {p.vietQrUrl && (
                            <button
                              type="button"
                              onClick={() => setPreviewQr(p)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#F5F3EE] px-2.5 py-1.5 font-medium text-[#141413]"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              <span>Mã QR</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={processingId === p.id}
                            onClick={() => void handleProcessPayout(p.id, 'APPROVE_PAID')}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] px-3 py-1.5 font-semibold text-white"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Đã chuyển</span>
                          </button>
                          <button
                            type="button"
                            disabled={processingId === p.id}
                            onClick={() => void handleProcessPayout(p.id, 'REJECT_REFUND')}
                            className="rounded-lg bg-[#FEF2F2] px-2.5 py-1.5 font-medium text-[#991B1B]"
                          >
                            Từ chối & Hoàn ví
                          </button>
                        </>
                      ) : (
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            p.status === 'PAID'
                              ? 'bg-[#F0FDF4] text-[#15803D]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {p.status === 'PAID' ? 'Đã tất toán' : 'Đã hoàn ví'}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'LEDGER' && (
            <div className="divide-y divide-[#EDEAE2] text-xs">
              {(data?.orderLedger || []).map((o: any) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="font-medium text-[#141413]">
                      <span className="font-mono font-bold">{o.upgradeCode}</span> • Gói{' '}
                      {o.targetPlan} — {o.userName} ({o.userEmail})
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                      {formatDateShort(o.paidAt || o.createdAt)}
                      {o.adminNote ? ` • ${o.adminNote}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#141413]">
                      {o.isRevenueCounted ? formatVnd(o.amount) : '0 đ (Không tính DT)'}
                    </span>
                    {o.orderSource === 'ADMIN_GRANT' ? (
                      <span className="rounded bg-[#FFF7ED] px-2 py-0.5 font-medium text-[#B45309]">
                        Admin cấp Free
                      </span>
                    ) : o.orderSource === 'COMMISSION_WALLET' ? (
                      <span className="rounded bg-[#EFF6FF] px-2 py-0.5 font-medium text-[#1D4ED8]">
                        Đổi Ví REF
                      </span>
                    ) : (
                      <span className="rounded bg-[#F0FDF4] px-2 py-0.5 font-medium text-[#15803D]">
                        SePay ({o.status})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'BALANCES' && (
            <div className="divide-y divide-[#EDEAE2] text-xs">
              {(!data?.userBalances || data.userBalances.length === 0) ? (
                <p className="py-8 text-[#6E6B63]">
                  Chưa có người dùng nào phát sinh số dư hoa hồng.
                </p>
              ) : (
                data.userBalances.map((u: any) => (
                  <div key={u.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-semibold text-[#141413]">
                        {u.fullName} <span className="font-normal text-[#6E6B63]">({u.email})</span>
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#6E6B63]">
                        Mã REF: {u.referralCode} • Tích lũy: {formatVnd(u.totalCommissionEarned)}
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#15803D]">
                      {formatVnd(u.commissionBalance)}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {previewQr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-xs rounded-2xl bg-white p-5 text-center shadow-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#141413]">
                Quét VietQR chi trả hoa hồng
              </span>
              <button
                type="button"
                onClick={() => setPreviewQr(null)}
                className="rounded p-1 text-[#6E6B63] hover:bg-[#F5F3EE]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewQr.vietQrUrl}
              alt="VietQR rút hoa hồng"
              className="mx-auto mt-3 h-48 w-48 object-contain"
            />
            <p className="mt-2 font-mono text-sm font-bold text-[#141413]">
              {formatVnd(previewQr.amount)}
            </p>
            <p className="text-[11px] text-[#6E6B63]">
              {previewQr.bankShortName} • {previewQr.bankAccountNo}
            </p>
            <button
              type="button"
              onClick={() => void handleProcessPayout(previewQr.id, 'APPROVE_PAID')}
              className="mt-4 w-full rounded-xl bg-[#15803D] py-2 text-xs font-semibold text-white"
            >
              Xác nhận đã chuyển khoản
            </button>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
