'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2 } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import BrandLogo from '@/components/brand/BrandLogo';
import FaceIdQuickLoginButton from '@/components/auth/FaceIdQuickLoginButton';
import { apiFetch } from '@/lib/http';
import { setAuthSession } from '@/lib/session';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthSession(res.accessToken, res.user);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Đăng nhập không thành công');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141413] sm:bg-[#FAF9F6]">
      <PublicHeader />

      <div className="mx-auto max-w-5xl sm:px-6 sm:py-20">
        <div className="grid overflow-hidden bg-white sm:rounded-2xl sm:border sm:border-[#E5E2DA] sm:shadow-sm md:grid-cols-[0.95fr_1.05fr]">
          <div className="flex flex-col justify-between border-b border-[#E5E2DA] bg-[#F5F3EE] px-4 py-7 sm:p-10 md:border-b-0 md:border-r">
            <div>
              <BrandLogo size="md" subtitle="Workspace dành cho Chủ phòng" />
              <h1 className="mt-6 font-editorial text-3xl leading-snug text-[#141413]">
                Đăng nhập để quản lý các phòng thỏa thuận và két bàn giao.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-[#5C5952]">
                Nếu bạn là khách hàng nhận được mã phòng 6 chữ số từ đối tác, bạn không cần tạo tài khoản — hãy truy cập thẳng sảnh nhập mã phòng.
              </p>
            </div>

            <div className="mt-8 border-t border-[#E5E2DA] pt-5 text-xs text-[#6E6B63]">
              <Link
                href="/room"
                className="inline-flex items-center gap-1.5 font-semibold text-[#141413] underline underline-offset-4"
              >
                <span>Tôi là khách hàng muốn nhập mã phòng</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="px-4 py-7 sm:p-10">
            <h2 className="text-lg font-semibold text-[#141413]">
              Đăng nhập tài khoản PactVault
            </h2>
            <p className="mt-1 text-xs text-[#7A766D]">
              Chưa có tài khoản?{' '}
              <Link
                href="/register"
                className="font-semibold text-[#141413] underline underline-offset-4"
              >
                Mở tài khoản mới miễn phí
              </Link>
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#4A4843]">
                  Địa chỉ Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenban@studio.vn"
                  className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none transition focus:border-[#141413] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A4843]">
                  Mật khẩu
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu (tối thiểu 8 ký tự)"
                  className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none transition focus:border-[#141413] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-sm font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>Đăng nhập vào không gian</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <FaceIdQuickLoginButton
              role="OWNER"
              onVerifiedOwner={(res) => {
                setAuthSession(res.accessToken, res.user);
                router.push('/dashboard');
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
