import Link from 'next/link';
import { HeroSketch, MiniPlayIcon, MiniRecIcon } from '@/components/SketchIcons';

export default function Home() {
  return (
    <main className="shell home">
      <header className="home-head">
        <HeroSketch />
        <p className="home-tagline">둘만의 암호로 열어보는 목소리</p>
      </header>

      <nav className="actions home-actions" aria-label="주요 메뉴">
        <Link href="/record" id="btn-record" className="btn btn-lg">
          <MiniRecIcon />
          <span>목소리 남기기</span>
        </Link>

        <Link href="/listen" id="btn-listen" className="btn btn-lg">
          <MiniPlayIcon />
          <span>목소리 듣기</span>
        </Link>
      </nav>
    </main>
  );
}
