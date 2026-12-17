import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/Toast';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0f172a',
};

export const metadata: Metadata = {
  title: 'Học Tiếng Anh – English Master | Ứng dụng học tiếng Anh cá nhân',
  description:
    'Ứng dụng web tự quản lý và học tiếng Anh cá nhân hoàn chỉnh: từ vựng IPA, ngữ pháp, flashcard, spaced repetition (SRS), kiểm tra AI và từ điển cá nhân.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Học Tiếng Anh',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi">
      <body className="bg-slate-50 text-slate-900 antialiased font-sans selection:bg-blue-500 selection:text-white overscroll-none">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
