import React from 'react';
import Link from 'next/link';
import BrandLogo from '@/components/brand/BrandLogo';

export default function PublicFooter() {
  return (
    <footer className="border-t border-[#EAECF0] bg-white py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#667085] sm:flex-row sm:px-6">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" subtitle={null} />
          <span>— Minh bạch giao ước, bàn giao tự động cho người làm nghề sáng tạo.</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/room" className="hover:text-[#111318]">
            Vào phòng bằng mã
          </Link>
          <Link href="/login" className="hover:text-[#111318]">
            Đăng nhập
          </Link>
          <Link href="/register" className="hover:text-[#111318]">
            Đăng ký
          </Link>
        </div>
      </div>
    </footer>
  );
}
