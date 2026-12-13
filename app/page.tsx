import Link from 'next/link';

export default function Home() {
  return (
    <main className="shell home">
      <header className="home-head">
        <div className="logo-bubble" aria-hidden="true">
          <span /><span /><span /><span />
        </div>
        <p className="desc">꺼내 듣고 싶은 순간을 남기세요</p>
      </header>

      <nav className="actions">
        <Link href="/record" id="btn-record" className="btn btn-primary btn-lg">
          목소리 남기기
        </Link>
        <Link href="/listen" id="btn-listen" className="btn btn-secondary btn-lg">
          목소리 듣기
        </Link>
      </nav>

      <footer className="notice">
        <p>회원가입·개인정보 수집 없음</p>
        <p>최대 30초 녹음 · 기본 7일 보관</p>
      </footer>
    </main>
  );
}
