'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PactVaultMoriAuthShell, {
  MORI_SVG_PATHS,
  MoriAuthDoneStatus,
  MoriAuthField,
  MoriAuthHeading,
  MoriAuthPrimaryButton,
  MoriStrokeIcon,
} from '@/components/auth/PactVaultMoriAuthShell';
import FirstTimeCaptchaBox from '@/components/auth/FirstTimeCaptchaBox';
import { apiFetch } from '@/lib/http';
import {
  HumanGuardSubmission,
  saveHumanTrustToken,
} from '@/lib/human-guard.util';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [humanPayload, setHumanPayload] = useState<HumanGuardSubmission>({});
  const [captchaReady, setCaptchaReady] = useState(false);
  const [captchaRefresh, setCaptchaRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');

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
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), ...humanPayload }),
      });
      if (res.humanTrustToken) saveHumanTrustToken(res.humanTrustToken);
      setSentMessage(
        res.message ||
          'Nếu email tồn tại, liên kết rút gọn và mã khôi phục 8 chữ số đã được gửi tới hộp thư của bạn.',
      );
    } catch (err: any) {
      setError(err.message || 'Không thể gửi yêu cầu khôi phục mật khẩu');
      setCaptchaRefresh((n) => n + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
    <PactVaultMoriAuthShell variant="forgot">
      {sentMessage ? (
        <MoriAuthDoneStatus
          icon="email"
          title="Kiểm tra email"
          description={sentMessage}
        >
          <MoriAuthPrimaryButton
            type="button"
            onClick={() =>
              router.push(
                `/reset-password?email=${encodeURIComponent(email.trim())}`,
              )
            }
          >
            Nhập mã 8 chữ số
          </MoriAuthPrimaryButton>

          <p className="mt-6 text-center text-[14.5px] text-[#526783]">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-[#105acb] hover:underline"
            >
              <MoriStrokeIcon d={MORI_SVG_PATHS.back} className="h-4 w-4" />
              <span>Quay lại đăng nhập</span>
            </Link>
          </p>
        </MoriAuthDoneStatus>
      ) : (
        <>
          <MoriAuthHeading>Quên mật khẩu?</MoriAuthHeading>
          <p className="pv-mori-subtitle mb-7 mt-3.5 text-[15px] leading-[1.58] text-[#526783]">
            Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu và mã xác thực 8 chữ số.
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
              id="pv-forgot-email"
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={setEmail}
              placeholder="ban@example.com"
            />

            <FirstTimeCaptchaBox
              refreshSignal={captchaRefresh}
              onChange={handleCaptchaChange}
            />

            <MoriAuthPrimaryButton loading={loading} disabled={!captchaReady}>
              Gửi liên kết
            </MoriAuthPrimaryButton>
          </form>

          <p className="mt-6 text-center text-[14.5px] text-[#526783]">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 font-semibold text-[#105acb] hover:underline"
            >
              <MoriStrokeIcon d={MORI_SVG_PATHS.back} className="h-4 w-4" />
              <span>Quay lại đăng nhập</span>
            </Link>
          </p>

          <p className="mt-2.5 text-center text-[13px] text-[#6d829f]">
            Đã có mã 8 chữ số?{' '}
            <Link
              href={`/reset-password${
                email.trim()
                  ? `?email=${encodeURIComponent(email.trim())}`
                  : ''
              }`}
              className="font-semibold text-[#105acb] hover:underline"
            >
              Nhập mã đặt lại ngay
            </Link>
          </p>
        </>
      )}
    </PactVaultMoriAuthShell>
  );
}
