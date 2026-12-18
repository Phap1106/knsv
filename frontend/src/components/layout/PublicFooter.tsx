import React from 'react';
import Link from 'next/link';
import BrandLogo from '@/components/brand/BrandLogo';

export interface PublicFooterLabels {
  tagline: string;
  enterRoom: string;
  login: string;
  register: string;
}

const DEFAULT_LABELS: PublicFooterLabels = {
  tagline: '— Minh bạch giao ước, bàn giao tự động cho người làm nghề sáng tạo.',
  enterRoom: 'Vào phòng bằng mã',
  login: 'Đăng nhập',
  register: 'Đăng ký',
};

export default function PublicFooter({
  labels = DEFAULT_LABELS,
}: {
  labels?: PublicFooterLabels;
}) {
  return (
    <footer className="border-t border-lp-line bg-lp-surface py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-lp-muted sm:flex-row sm:px-6">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" subtitle={null} />
          <span>{labels.tagline}</span>
        </div>
        <div className="flex items-center gap-5">
          <Link href="/room" className="hover:text-lp-ink">
            {labels.enterRoom}
          </Link>
          <Link href="/login" className="hover:text-lp-ink">
            {labels.login}
          </Link>
          <Link href="/register" className="hover:text-lp-ink">
            {labels.register}
          </Link>
        </div>
      </div>
    </footer>
  );
}
