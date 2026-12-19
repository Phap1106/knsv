'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronDown, Gift } from 'lucide-react';
import PactVaultMoriAuthShell, {
  MoriAuthField,
  MoriAuthHeading,
  MoriAuthPrimaryButton,
} from '@/components/auth/PactVaultMoriAuthShell';
import CenteredSelect from '@/components/ui/CenteredSelect';
import FirstTimeCaptchaBox from '@/components/auth/FirstTimeCaptchaBox';
import { VIETNAM_BANKS } from '@/lib/constants';
import { apiFetch } from '@/lib/http';
import {
  HumanGuardSubmission,
  saveHumanTrustToken,
} from '@/lib/human-guard.util';
import { setAuthSession } from '@/lib/session';

function RegisterPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlRef = (searchParams.get('ref') || '').trim().toUpperCase();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showExtras, setShowExtras] = useState(false);
  const [referralCode, setReferralCode] = useState(urlRef);
  const [refGiftBanner, setRefGiftBanner] = useState<string | null>(null);
  const [brandName, setBrandName] = useState('');
  const [selectedBankBin, setSelectedBankBin] = useState('970422');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [humanPayload, setHumanPayload] = useState<HumanGuardSubmission>({});
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaRefresh, setCaptchaRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (urlRef) setReferralCode(urlRef);
  }, [urlRef]);

  useEffect(() => {
    const clean = referralCode.trim().toUpperCase();
    if (clean.length < 4) {
      setRefGiftBanner(null);
      return;
    }
    const timer = window.setTimeout(() => {
      apiFetch<any>(`/api/public/referrals/validate/${encodeURIComponent(clean)}`)
        .then((res) => {
          if (res?.valid) {
            setRefGiftBanner(
              `Mã giới thiệu từ ${res.referrerDisplayName}: ${res.inviteeGiftSummary}`,
            );
          } else {
            setRefGiftBanner(null);
          }
        })
        .catch(() => setRefGiftBanner(null));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [referralCode]);

  const handleCaptchaChange = useCallback(
    (payload: HumanGuardSubmission, ready: boolean) => {
      setHumanPayload(payload);
      setCaptchaReady(ready);
    },
    [],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Mật khẩu cần tối thiểu 8 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận chưa khớp.');
      return;
    }

    setLoading(true);
    try {
      const bank =
        VIETNAM_BANKS.find((b) => b.bin === selectedBankBin) || VIETNAM_BANKS[0];
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          brandName: brandName.trim() || undefined,
          email: email.trim(),
          password,
          referralCode: referralCode.trim().toUpperCase() || undefined,
          bankBin: bank.bin,
          bankShortName: bank.shortName,
          bankAccountNo: bankAccountNo.trim() || undefined,
          bankAccountName: bankAccountName.trim() || undefined,
          ...humanPayload,
        }),
      });
      if (res.humanTrustToken) saveHumanTrustToken(res.humanTrustToken);
      setAuthSession(res.accessToken, res.user);
      router.push(res.user?.role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (err: any) {
      setError(err.message || 'Không thể đăng ký tài khoản');
      setCaptchaRefresh((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PactVaultMoriAuthShell variant="register">
      <MoriAuthHeading>Tạo tài khoản</MoriAuthHeading>
      <p className="pv-mori-subtitle mb-3.5 mt-1.5 text-[14.5px] leading-[1.5] text-[#526783]">
        Điền thông tin để bắt đầu cùng PactVault.
      </p>

      {refGiftBanner && (
        <div className="mb-3 flex items-start gap-2 rounded-[11px] bg-[#eaf4ff] px-3 py-2 text-[12.5px] font-medium leading-snug text-[#105acb]">
          <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{refGiftBanner}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-[12px] bg-[#fef2f2] px-4 py-3 text-[13.5px] font-medium text-[#b91c1c]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <MoriAuthField
          id="pv-reg-name"
          label="Họ và tên"
          type="text"
          autoComplete="name"
          compact
          value={fullName}
          onChange={setFullName}
          placeholder="Nhập họ và tên"
        />

        <MoriAuthField
          id="pv-reg-email"
          label="Email"
          type="email"
          autoComplete="email"
          compact
          value={email}
          onChange={setEmail}
          placeholder="ban@example.com"
        />

        <MoriAuthField
          id="pv-reg-pass"
          label="Mật khẩu"
          type="password"
          autoComplete="new-password"
          minLength={8}
          compact
          value={password}
          onChange={setPassword}
          placeholder="Tối thiểu 8 ký tự"
        />

        <MoriAuthField
          id="pv-reg-confirm"
          label="Xác nhận mật khẩu"
          type="password"
          autoComplete="new-password"
          minLength={8}
          compact
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Nhập lại mật khẩu"
        />

        <div className="mb-3">
          <button
            type="button"
            onClick={() => setShowExtras((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#105acb] hover:underline"
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showExtras ? 'rotate-180' : ''}`}
            />
            <span>
              {referralCode
                ? `Đã gắn mã ${referralCode} • Chỉnh sửa hoặc thêm VietQR (Tùy chọn)`
                : 'Mã giới thiệu (REF) & VietQR nhận tiền (Tùy chọn)'}
            </span>
          </button>

          {showExtras && (
            <div className="mt-3 grid gap-3 rounded-[12px] bg-[#f7fbff] p-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-[12px] font-semibold text-[#10284b]">
                  Mã giới thiệu (REF)
                </label>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="VD: PV9FSBR6"
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#cedbeb] bg-white px-3 font-mono text-[13px] uppercase text-[#10284b] outline-none focus:border-[#2375ef]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#10284b]">
                  Tên Studio / Thương hiệu
                </label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="VD: Khôi Studio"
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#cedbeb] bg-white px-3 text-[13px] text-[#10284b] outline-none focus:border-[#2375ef]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[12px] font-semibold text-[#10284b]">
                  Ngân hàng nhận VietQR
                </label>
                <CenteredSelect
                  value={selectedBankBin}
                  onChange={setSelectedBankBin}
                  ariaLabel="Ngân hàng thụ hưởng"
                  options={VIETNAM_BANKS.map((b) => ({
                    value: b.bin,
                    label: `${b.shortName} — ${b.name}`,
                  }))}
                  className="mt-1 h-10 rounded-[10px] border border-[#cedbeb] bg-white px-3 text-[12.5px] text-[#10284b] focus-within:border-[#2375ef]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#10284b]">
                  Số tài khoản
                </label>
                <input
                  type="text"
                  value={bankAccountNo}
                  onChange={(e) => setBankAccountNo(e.target.value)}
                  placeholder="VD: 0912345678"
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#cedbeb] bg-white px-3 font-mono text-[13px] text-[#10284b] outline-none focus:border-[#2375ef]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#10284b]">
                  Tên chủ TK (in hoa)
                </label>
                <input
                  type="text"
                  value={bankAccountName}
                  onChange={(e) => setBankAccountName(e.target.value)}
                  placeholder="VD: NGUYEN MINH KHOI"
                  className="mt-1 h-10 w-full rounded-[10px] border border-[#cedbeb] bg-white px-3 font-mono text-[13px] uppercase text-[#10284b] outline-none focus:border-[#2375ef]"
                />
              </div>
            </div>
          )}
        </div>

        <FirstTimeCaptchaBox
          refreshSignal={captchaRefresh}
          compact
          onChange={handleCaptchaChange}
        />

        <MoriAuthPrimaryButton loading={loading} disabled={!captchaReady}>
          Đăng ký
        </MoriAuthPrimaryButton>
      </form>

      <p className="mt-3.5 text-center text-[14px] text-[#526783]">
        Đã có tài khoản?{' '}
        <Link
          href="/login"
          className="font-semibold text-[#105acb] hover:underline"
        >
          Đăng nhập
        </Link>
      </p>
    </PactVaultMoriAuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <RegisterPageInner />
    </Suspense>
  );
}
