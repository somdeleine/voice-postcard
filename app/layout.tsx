import type { Metadata, Viewport } from 'next';
import { Jua, Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const sans = Noto_Sans_KR({ weight: ['400', '500', '700'], subsets: ['latin'], variable: '--font-sans' });
const cute = Jua({ weight: '400', subsets: ['latin'], variable: '--font-cute' });

export const metadata: Metadata = {
  title: '꺼내 듣고 싶은 순간을 남기세요.',
  description: '회원가입 없이 최대 30초 목소리를 남기고, ID와 비밀번호로 들을 수 있어요.',
  openGraph: {
    title: '꺼내 듣고 싶은 순간을 남기세요.',
    description: '회원가입 없이 최대 30초 목소리를 남기고, ID와 비밀번호로 들을 수 있어요.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${sans.variable} ${cute.variable}`}>
      <body>{children}</body>
    </html>
  );
}
