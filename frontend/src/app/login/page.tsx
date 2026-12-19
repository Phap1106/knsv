'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PactVaultMoriAuthShell, {
  MoriAuthField,
  MoriAuthHeading,
  MoriAuthPrimaryButton,
} from '@/components/auth/PactVaultMoriAuthShell';
import FaceIdQuickLoginButton from '@/components/auth/FaceIdQuickLoginButton';
import FirstTimeCaptchaBox from '@/components/auth/FirstTimeCaptchaBox';
import { apiFetch } from '@/lib/http';
import {
  HumanGuardSubmission,
  saveHumanTrustToken,
} from '@/lib/human-guard.util';
import { setAuthSession } from '@/lib/session';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [humanPayload, setHumanPayload] = useState<HumanGuardSubmission>({});
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaRefresh, setCaptchaRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCaptchaChange = useCallback(
    (payload: HumanGuardSubmission, ready: boolean) => {
      setHumanPayload(payload);
      setCaptchaReady(ready);
    },
    [],
  );

  const routeAfterLogin = (user: any) => {
    router.replace(user?.role === 'ADMIN' ? '/admin' : '/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          rememberMe,
          ...humanPayload,
        }),
      });
      if (res.humanTrustToken) saveHumanTrustToken(res.humanTrustToken);
      setAuthSession(res.accessToken, res.user, rememberMe);
      routeAfterLogin(res.user);
    } catch (err: any) {
      setError(err.message || 'Đăng nhập không thành công');
      setCaptchaRefresh((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PactVaultMoriAuthShell variant="login">
      <MoriAuthHeading>Đăng nhập</MoriAuthHeading>
      <p className="pv-mori-subtitle mb-7 mt-3.5 text-[15px] leading-[1.58] text-[#526783]">
        Chào mừng bạn quay lại với PactVault!
      </p>

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-[12px] bg-[#fef2f2] px-4 py-3 text-[13.5px] font-medium text-[#b91c1c]"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <MoriAuthField
          id="pv-login-email"
          label="Email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={setEmail}
          placeholder="ban@example.com"
        />

        <MoriAuthField
          id="pv-login-password"
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
          placeholder="Nhập mật khẩu"
        />

        <div className="-mt-1 mb-5 flex items-center justify-between gap-3 text-[14px]">
          <label className="inline-flex cursor-pointer select-none items-center gap-2 font-medium text-[#526783]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 accent-[#1767df]"
            />
            <span>Ghi nhớ tôi</span>
          </label>
          <Link
            href="/forgot-password"
            className="font-semibold text-[#105acb] hover:underline"
          >
            Quên mật khẩu?
          </Link>
        </div>

        <FirstTimeCaptchaBox
          refreshSignal={captchaRefresh}
          onChange={handleCaptchaChange}
        />

        <MoriAuthPrimaryButton loading={loading} disabled={!captchaReady}>
          Đăng nhập
        </MoriAuthPrimaryButton>
      </form>

      <FaceIdQuickLoginButton
        role="OWNER"
        onVerifiedOwner={(res) => {
          setAuthSession(res.accessToken, res.user);
          routeAfterLogin(res.user);
        }}
      />

      <p className="mt-6 text-center text-[14.5px] text-[#526783]">
        Chưa có tài khoản?{' '}
        <Link
          href="/register"
          className="font-semibold text-[#105acb] hover:underline"
        >
          Đăng ký ngay
        </Link>
      </p>

      <p className="mt-2.5 text-center text-[13px] text-[#6d829f]">
        Khách hàng có mã phòng 6 số?{' '}
        <Link
          href="/room"
          className="font-semibold text-[#105acb] hover:underline"
        >
          Vào sảnh nhập mã
        </Link>
      </p>
    </PactVaultMoriAuthShell>
  );
}
