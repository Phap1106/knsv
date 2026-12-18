'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import PublicHeader from '@/components/layout/PublicHeader';
import BrandLogo from '@/components/brand/BrandLogo';
import CenteredSelect from '@/components/ui/CenteredSelect';
import { VIETNAM_BANKS } from '@/lib/constants';
import { apiFetch } from '@/lib/http';
import { setAuthSession } from '@/lib/session';

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [brandName, setBrandName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedBankBin, setSelectedBankBin] = useState('970422');
  const [bankAccountNo, setBankAccountNo] = useState('');
  const [bankAccountName, setBankAccountName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const bank =
        VIETNAM_BANKS.find((b) => b.bin === selectedBankBin) || VIETNAM_BANKS[0];
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          brandName: brandName.trim() || undefined,
          email,
          password,
          bankBin: bank.bin,
          bankShortName: bank.shortName,
          bankAccountNo: bankAccountNo.trim() || undefined,
          bankAccountName: bankAccountName.trim() || undefined,
        }),
      });
      setAuthSession(res.accessToken, res.user);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Không thể đăng ký tài khoản');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#141413] sm:bg-[#FAF9F6]">
      <PublicHeader />

      <div className="mx-auto max-w-5xl sm:px-6 sm:py-16">
        <div className="grid overflow-hidden bg-white sm:rounded-2xl sm:border sm:border-[#E5E2DA] sm:shadow-sm lg:grid-cols-[0.9fr_1.1fr]">
          <div className="flex flex-col justify-between border-b border-[#E5E2DA] bg-[#F5F3EE] px-4 py-7 sm:p-10 lg:border-b-0 lg:border-r">
            <div>
              <BrandLogo size="md" subtitle="Khởi tạo Workspace mới" />
              <h1 className="mt-6 font-editorial text-3xl leading-snug text-[#141413]">
                Mở phòng làm việc riêng chỉ trong chưa đầy một phút.
              </h1>

              <ul className="mt-6 space-y-3 text-xs leading-relaxed text-[#4A4843]">
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span>
                    Tặng ngay <strong>02 Phòng giao dịch</strong> và{' '}
                    <strong>05 lượt phân tích AI</strong> miễn phí để dùng trên dự án thật.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span>
                    Tự động sinh đường dẫn Webhook SePay riêng biệt gắn mã VietQR về thẳng tài khoản ngân hàng của bạn.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                  <span>
                    Chủ động giới hạn số người được phép vào từng phòng để tránh spam và lộ tệp xem trước.
                  </span>
                </li>
              </ul>
            </div>

            <p className="mt-8 border-t border-[#E5E2DA] pt-5 text-xs text-[#6E6B63]">
              Đã có tài khoản?{' '}
              <Link
                href="/login"
                className="font-semibold text-[#141413] underline underline-offset-4"
              >
                Đăng nhập ngay
              </Link>
            </p>
          </div>

          <div className="px-4 py-7 sm:p-10">
            <h2 className="text-lg font-semibold text-[#141413]">
              Thông tin Chủ phòng & Tài khoản nhận tiền
            </h2>
            <p className="mt-1 text-xs text-[#7A766D]">
              Bạn có thể cập nhật số tài khoản nhận VietQR bất cứ lúc nào trong mục Ngân hàng.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4843]">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Minh Khôi"
                    className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4843]">
                    Tên thương hiệu / Studio (Tùy chọn)
                  </label>
                  <input
                    type="text"
                    value={brandName}
                    onChange={(e) => setBrandName(e.target.value)}
                    placeholder="Khôi Film & Color"
                    className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A4843]">
                    Email đăng nhập *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="khoi@studio.vn"
                    className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A4843]">
                    Mật khẩu (tối thiểu 8 ký tự) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-3.5 rounded-xl border border-[#E5E2DA] bg-[#FAF9F6] p-4">
                <p className="text-xs font-semibold text-[#141413]">
                  Thiết lập nhanh VietQR nhận tiền trực tiếp từ khách (Tùy chọn)
                </p>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E6B63]">
                      Ngân hàng thụ hưởng
                    </label>
                    <CenteredSelect
                      value={selectedBankBin}
                      onChange={setSelectedBankBin}
                      ariaLabel="Ngân hàng thụ hưởng"
                      options={VIETNAM_BANKS.map((b) => ({
                        value: b.bin,
                        label: `${b.shortName} — ${b.name}`,
                      }))}
                      className="mt-1.5 h-10 rounded-lg border border-[#D2CEC3] bg-white px-3 text-xs text-[#141413] focus-within:border-[#141413]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#6E6B63]">
                      Số tài khoản ngân hàng
                    </label>
                    <input
                      type="text"
                      value={bankAccountNo}
                      onChange={(e) => setBankAccountNo(e.target.value)}
                      placeholder="VD: 0912345678"
                      className="mt-1.5 block h-10 w-full rounded-lg border border-[#D2CEC3] bg-white px-3 font-mono text-xs text-[#141413] outline-none transition focus:border-[#141413]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#6E6B63]">
                    Tên chủ tài khoản in hoa không dấu
                  </label>
                  <input
                    type="text"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(e.target.value)}
                    placeholder="VD: NGUYEN MINH KHOI"
                    className="mt-1.5 block h-10 w-full rounded-lg border border-[#D2CEC3] bg-white px-3 font-mono text-xs uppercase text-[#141413] outline-none transition focus:border-[#141413]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#141413] px-4 py-3 text-sm font-semibold text-[#FAF9F6] transition hover:bg-[#2B2A27] disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <span>Hoàn tất mở tài khoản PactVault</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
