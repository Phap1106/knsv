import type { Metadata } from 'next';
import SystemThemeBoot from '@/components/layout/SystemThemeBoot';
import GlobalSessionNotifier from '@/components/notifications/GlobalSessionNotifier';
import './globals.css';

export const metadata: Metadata = {
  title: 'PactVault — Phòng Thỏa Thuận Niêm Phong, Đối Chiếu Phạm Vi & Két Bàn Giao VietQR',
  description:
    'Nền tảng phòng làm việc số dành cho Freelancer, Designer, Video Editor và Studio sáng tạo: Niêm phong thỏa thuận SHA-256, khung chat kèm phụ lục phát sinh và két bàn giao tệp gốc mở khóa tự động qua VietQR.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body className="min-h-screen bg-[#F8F9FB] text-[#111318] antialiased selection:bg-[#2563EB] selection:text-white dark:bg-[#0B0C10] dark:text-[#F5F6FA]">
        <SystemThemeBoot />
        <GlobalSessionNotifier />
        {children}
      </body>
    </html>
  );
}
