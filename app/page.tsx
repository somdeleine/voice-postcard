import Link from 'next/link';
import { HeroSketch, MiniPlayIcon, MiniRecIcon, SquiggleLine } from '@/components/SketchIcons';

export default function Home() {
  return (
    <main className="shell home">
      <header className="home-head">
        <HeroSketch />
        <p className="home-tagline">둘만의 암호로 열어보는 목소리</p>
      </header>

      <nav className="home-menu" aria-label="주요 메뉴">
        <Link href="/record" id="btn-record" className="menu-item">
          <span className="menu-row">
            <MiniRecIcon />
            <span className="menu-label">목소리 남기기</span>
          </span>
          <SquiggleLine />
        </Link>

        <Link href="/listen" id="btn-listen" className="menu-item">
          <span className="menu-row">
            <MiniPlayIcon />
            <span className="menu-label">목소리 듣기</span>
          </span>
          <SquiggleLine />
        </Link>
      </nav>
    </main>
  );
}
