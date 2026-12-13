import type { Metadata, Viewport } from 'next';
import { Gowun_Batang, Nanum_Pen_Script } from 'next/font/google';
import './globals.css';

const batang = Gowun_Batang({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-serif' });
const pen = Nanum_Pen_Script({ weight: '400', subsets: ['latin'], variable: '--font-hand' });

export const metadata: Metadata = {
  title: '목소리 엽서 — 마음을 담아 30초',
  description: '회원가입 없이 30초 목소리를 엽서처럼 남기고, 7일 동안 들을 수 있는 감성 음성 엽서.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF7F2',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${batang.variable} ${pen.variable}`}>
      <body>{children}</body>
    </html>
  );
}
