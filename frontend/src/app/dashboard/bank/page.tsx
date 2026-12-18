'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import CustomQrUploader from '@/components/bank/CustomQrUploader';
import OwnerFaceIdSetupCard from '@/components/auth/OwnerFaceIdSetupCard';
import CenteredSelect from '@/components/ui/CenteredSelect';
import HomepagePillTabs from '@/components/ui/HomepagePillTabs';
import { VIETNAM_BANKS } from '@/lib/constants';
import { API_BASE, apiFetch } from '@/lib/http';
import { updateCachedUser } from '@/lib/session';
import { UserProfile } from '@/lib/types';

type FreelancerSettingsTab = 'payment' | 'security' | 'webhook';

export default function BankAndSystemConfigPage() {
  const [activeTab, setActiveTab] = useState<FreelancerSettingsTab>('payment');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [brandName, setBrandName] = useState('');
  const [bankBin, setBankBin] = useState('970422');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [paymentQrMode, setPaymentQrMode] = useState<
    'DYNAMIC_VIETQR' | 'UPLOADED_QR'
  >('DYNAMIC_VIETQR');
  const [paymentNote, setPaymentNote] = useState('');
  const [sepayApiToken, setSepayApiToken] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [aiStatus, setAiStatus] = useState<any>(null);

  useEffect(() => {
    apiFetch<UserProfile>('/api/users/me').then((u) => {
      setProfile(u);
      setBrandName(u.brandName || '');
      setBankBin(u.bankBin || '970422');
      setBankAccountNo(u.bankAccountNo || '');
      setBankAccountName(u.bankAccountName || '');
      setPaymentQrMode(u.paymentQrMode || 'DYNAMIC_VIETQR');
      setPaymentNote(u.paymentNote || '');
    });
    apiFetch('/api/ai/config')
      .then(setAiStatus)
      .catch(() => {});
  }, []);

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg('');
    try {
      const bank =
        VIETNAM_BANKS.find((b) => b.bin === bankBin) || VIETNAM_BANKS[0];
      const updated = await apiFetch<UserProfile>('/api/users/me/bank-config', {
        method: 'PATCH',
        body: JSON.stringify({
          brandName,
          bankBin: bank.bin,
          bankShortName: bank.shortName,
          bankAccountNo,
          bankAccountName,
          paymentQrMode,
          paymentNote,
          sepayApiToken: sepayApiToken.trim() || undefined,
        }),
      });
      setProfile(updated);
      updateCachedUser(updated);
      setSavedMsg('Đã lưu cấu hình QR nhận tiền, tài khoản ngân hàng và Webhook.');
    } finally {
      setSaving(false);
    }
  };

  const handleRotateWebhook = async () => {
    setRotating(true);
    try {
      const updated = await apiFetch<UserProfile>(
        '/api/users/me/rotate-webhook-key',
        { method: 'POST' },
      );
      setProfile(updated);
      updateCachedUser(updated);
    } finally {
      setRotating(false);
    }
  };

  const fullWebhookUrl = profile
    ? `${API_BASE}${profile.personalSepayWebhookPath}`
    : '';

  const sampleQrUrl =
    paymentQrMode === 'UPLOADED_QR' && profile?.customQrUrl
      ? `${API_BASE}${profile.customQrUrl}`
      : profile?.bankAccountNo && profile?.bankBin
      ? `https://img.vietqr.io/image/${profile.bankBin}-${profile.bankAccountNo}-compact2.png?amount=500000&addInfo=PV123456&accountName=${encodeURIComponent(
          profile.bankAccountName || profile.fullName,
        )}`
      : profile?.customQrUrl
      ? `${API_BASE}${profile.customQrUrl}`
      : '';

  const settingsTabs = [
    { id: 'payment' as const, label: 'Tài khoản & Mã QR' },
    { id: 'security' as const, label: 'Face ID & Bảo mật' },
    { id: 'webhook' as const, label: 'SePay Webhook & @bot' },
  ];

  return (
    <WorkspaceShell
      title="Tài khoản & Cài đặt"
      subtitle="Tiền khách thanh toán chảy trực tiếp 100% về tài khoản cá nhân của bạn"
    >
      <div className="max-w-3xl">
        {/* Homepage Gliding Pill Tabs — Zero Endless Vertical Scrolling on Mobile */}
        <div className="mb-7">
          <HomepagePillTabs
            items={settingsTabs}
            activeId={activeTab}
            onChange={(id) => setActiveTab(id)}
          />
        </div>

        {/* TAB 1: TÀI KHOẢN & MÃ QR (Flat Linear/Homepage Hairline Sections) */}
        {activeTab === 'payment' && (
          <div className="space-y-7">
            <CustomQrUploader
              profile={profile}
              paymentQrMode={paymentQrMode}
              onChangeMode={setPaymentQrMode}
              onProfileUpdated={setProfile}
            />

            <form onSubmit={handleSaveBank} className="space-y-5">
              <div>
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-lp-muted">
                  BANK RECIPIENT · NAPAS 24/7
                </p>
                <h2 className="mt-1 font-serif text-xl font-semibold text-lp-ink">
                  Thông tin thụ hưởng Ngân hàng &amp; Ghi chú
                </h2>
                <p className="mt-1 text-xs text-lp-muted">
                  Hiển thị rõ chủ tài khoản và nội dung chuyển khoản định danh phòng (PVxxxxxx) cho khách đối chiếu.
                </p>
              </div>

              {savedMsg && (
                <div className="flex items-center gap-2 text-xs font-semibold text-lp-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-lp-body">
                  Tên Studio / Thương hiệu hiển thị với khách hàng
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-lp-line bg-lp-subtle px-3.5 py-2.5 text-sm text-lp-ink outline-none transition focus:border-lp-ink focus:bg-lp-surface"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-lp-body">
                    Ngân hàng thụ hưởng
                  </label>
                  <CenteredSelect
                    value={bankBin}
                    onChange={setBankBin}
                    ariaLabel="Ngân hàng thụ hưởng"
                    options={VIETNAM_BANKS.map((b) => ({
                      value: b.bin,
                      label: `${b.shortName} — ${b.name}`,
                    }))}
                    className="mt-1.5 h-11 rounded-xl border border-lp-line bg-lp-subtle px-3.5 text-sm text-lp-ink focus-within:border-lp-ink focus-within:bg-lp-surface"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-lp-body">
                    Số tài khoản / SĐT Ví nhận tiền
                  </label>
                  <input
                    type="text"
                    value={bankAccountNo}
                    onChange={(e) => setBankAccountNo(e.target.value)}
                    placeholder="VD: 0987654321"
                    className="mt-1.5 block h-11 w-full rounded-xl border border-lp-line bg-lp-subtle px-3.5 font-mono text-sm text-lp-ink outline-none transition focus:border-lp-ink focus:bg-lp-surface"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-lp-body">
                  Tên chủ tài khoản (In hoa không dấu)
                </label>
                <input
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="NGUYEN VAN A"
                  className="mt-1.5 w-full rounded-xl border border-lp-line bg-lp-subtle px-3.5 py-2.5 font-mono text-sm uppercase text-lp-ink outline-none transition focus:border-lp-ink focus:bg-lp-surface"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-lp-body">
                  Hướng dẫn thanh toán kèm theo mã QR (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="VD: Vui lòng ghi đúng mã phòng PVxxxxxx khi quét QR"
                  className="mt-1.5 w-full rounded-xl border border-lp-line bg-lp-subtle px-3.5 py-2.5 text-xs text-lp-ink outline-none transition focus:border-lp-ink focus:bg-lp-surface"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-full bg-lp-ink px-6 py-2.5 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Lưu cấu hình thanh toán</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: FACE ID & BẢO MẬT (Pure Flat Hairline Passkey Setup) */}
        {activeTab === 'security' && <OwnerFaceIdSetupCard profile={profile} />}

        {/* TAB 3: SEPAY WEBHOOK & @BOT (Flat Hairline Sections, Zero Nested Boxes) */}
        {activeTab === 'webhook' && (
          <div className="divide-y divide-lp-line">
            <div className="space-y-4 pb-7">
              <div>
                <p className="font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] text-lp-muted">
                  INSTANT RECONCILE · SEPAY WEBHOOK
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-lp-ink">
                  Đường dẫn Webhook tự mở khóa 3 giây
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-lp-muted">
                  Dán đường dẫn này vào mục Cấu hình Webhook trên tài khoản SePay.vn của bạn. Khi khách quét mã QR kèm mã phòng PVxxxxxx, hệ thống tự động mở khóa tệp gốc.
                </p>
              </div>

              <div className="rounded-xl bg-lp-subtle p-3.5 ring-1 ring-lp-line">
                <code className="block break-all font-mono text-[11.5px] text-lp-ink">
                  {fullWebhookUrl || 'Đang tải...'}
                </code>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(fullWebhookUrl);
                    setCopiedWebhook(true);
                    setTimeout(() => setCopiedWebhook(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-lp-ink px-4 py-2 text-xs font-semibold text-lp-inverse transition hover:bg-lp-ink-hover"
                >
                  {copiedWebhook ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Đã sao chép URL</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Sao chép Webhook URL</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleRotateWebhook}
                  disabled={rotating}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-lp-ink ring-1 ring-lp-line transition hover:bg-lp-hover"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${rotating ? 'animate-spin' : ''}`}
                  />
                  <span>Đổi khóa Webhook mới</span>
                </button>
              </div>

              <div className="pt-2">
                <label className="block text-xs font-medium text-lp-body">
                  SePay API Token riêng (Tùy chọn — đối chiếu chữ ký Header)
                </label>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <input
                    type="password"
                    value={sepayApiToken}
                    onChange={(e) => setSepayApiToken(e.target.value)}
                    placeholder="Để trống nếu dùng khóa mặc định trên máy chủ"
                    className="min-w-[240px] flex-1 rounded-xl border border-lp-line bg-lp-subtle px-3.5 py-2 font-mono text-xs text-lp-ink outline-none focus:border-lp-ink focus:bg-lp-surface"
                  />
                  <button
                    type="button"
                    onClick={handleSaveBank}
                    disabled={saving}
                    className="rounded-full px-4 py-2 text-xs font-semibold text-lp-ink ring-1 ring-lp-line hover:bg-lp-hover"
                  >
                    Lưu Token
                  </button>
                </div>
              </div>
            </div>

            {sampleQrUrl && (
              <div className="py-7">
                <p className="text-xs font-semibold text-lp-ink">
                  Xem trước mã QR khách hàng sẽ nhìn thấy (
                  {paymentQrMode === 'UPLOADED_QR'
                    ? 'Ảnh QR tự tải lên'
                    : 'VietQR tự động'}
                  )
                </p>
                <div className="mt-3 inline-block rounded-2xl bg-white p-3 ring-1 ring-lp-line">
                  <img
                    src={sampleQrUrl}
                    alt="QR thanh toán"
                    className="h-36 w-36 object-contain"
                  />
                </div>
              </div>
            )}

            {aiStatus && (
              <div className="space-y-2.5 pt-7">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-lp-ink">
                    <Cpu className="h-3.5 w-3.5 text-lp-muted" />
                    Trợ lý AI PactVault (@bot)
                  </span>
                  <span
                    className={`rounded-full bg-lp-subtle px-2.5 py-0.5 font-mono text-[10.5px] font-semibold ring-1 ring-lp-line ${
                      aiStatus.isCloudKeyConfigured
                        ? 'text-lp-success'
                        : 'text-lp-warn'
                    }`}
                  >
                    {aiStatus.sdk}
                  </span>
                </div>
                <div className="space-y-1 font-mono text-[11.5px] text-lp-muted">
                  <p>
                    Model:{' '}
                    <strong className="text-lp-ink">
                      {aiStatus.model || aiStatus.modelId}
                    </strong>
                  </p>
                  <p>
                    Khóa API ({aiStatus.envKeyName || 'GEMINI_API_KEY'}):{' '}
                    <strong
                      className={
                        aiStatus.isCloudKeyConfigured
                          ? 'text-lp-success'
                          : 'text-lp-warn'
                      }
                    >
                      {aiStatus.isCloudKeyConfigured
                        ? 'Đã kết nối sẵn sàng'
                        : 'Chờ điền khóa trong backend/.env'}
                    </strong>
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
