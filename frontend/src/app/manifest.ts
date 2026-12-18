import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PactVault — Phòng Giao Dịch Bảo Vệ Hai Chiều & @bot AI',
    short_name: 'PactVault',
    description: 'Không gian giao dịch số, trợ lý @bot tiếng Việt & két bàn giao Hybrid VietQR',
    start_url: '/',
    display: 'standalone',
    background_color: '#F8F9FB',
    theme_color: '#111318',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
