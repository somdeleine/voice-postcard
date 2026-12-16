import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Gaegu } from 'next/font/google';
import { BrandFooter } from '@/components/SketchIcons';
import './globals.css';

const hand = Gaegu({ weight: ['400', '700'], subsets: ['latin'], variable: '--font-hand' });
const enBrand = Cormorant_Garamond({ weight: '500', subsets: ['latin'], variable: '--font-en' });

export const metadata: Metadata = {
  title: '목소리 — 둘만의 암호로 열어보는 목소리',
  description: '회원가입 없이 최대 30초 목소리를 남기고, 제목과 비밀번호로 들을 수 있어요.',
  openGraph: {
    title: '목소리 — 둘만의 암호로 열어보는 목소리',
    description: '회원가입 없이 최대 30초 목소리를 남기고, 제목과 비밀번호로 들을 수 있어요.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FFFFFF',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${hand.variable} ${enBrand.variable}`}>
      <body>
        <div className="page-frame">
          <div className="page-body">{children}</div>
          <BrandFooter />
        </div>
      </body>
    </html>
  );
}
