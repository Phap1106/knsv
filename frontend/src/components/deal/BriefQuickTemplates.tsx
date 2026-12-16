'use client';

import React from 'react';

const SAMPLE_VIETNAMESE_BRIEFS = [
  {
    label: 'Thiết kế Banner (Chat viết tắt)',
    brief:
      'c Thao shop my pham dat tk 5 banner shopee flash sale sz 1:1 gia 1tr2 dl 3 ngay free fix 2 lan ko giao file goc psd',
  },
  {
    label: 'Dựng Clip TikTok (Không dấu)',
    brief:
      'c Huong spa chot dung 3 clip tiktok 60s review dich vu tron goi 2 cu ruoi coc 30% giao 4 hom sua free 2 luot',
  },
  {
    label: 'Code Landing Page BĐS',
    brief:
      'a Minh bds dat code landing page du an can ho + form thu lead ve sheet 3tr5 coc 1tr dl 4 ngay fix 2 lan ko kem hosting',
  },
  {
    label: 'Chụp Ảnh Lookbook',
    brief:
      'Chị Yến đầm công sở đặt chụp lookbook 5 bộ trang phục 20 ảnh retouch hoàn chỉnh giá 3tr, giao trong 4 ngày, sửa màu 2 lần',
  },
];

export default function BriefQuickTemplates({
  onSelect,
}: {
  onSelect: (brief: string) => void;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium text-[#667085]">Mẫu thử 1 chạm:</span>
      {SAMPLE_VIETNAMESE_BRIEFS.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onSelect(item.brief)}
          className="rounded-full border border-[#E4E7EC] bg-[#F8F9FB] px-2.5 py-1 text-[11px] font-medium text-[#344054] transition hover:border-[#111318] hover:bg-white hover:text-[#111318]"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
