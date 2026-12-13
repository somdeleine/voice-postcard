import Link from 'next/link';

export default function Home() {
  return (
    <main className="shell">
      <article className="postcard" aria-labelledby="title">
        <div className="stamp" aria-hidden="true">
          <span>♪</span>
        </div>
        <p className="postmark" aria-hidden="true">VOICE · POST</p>

        <header className="card-head">
          <p className="eyebrow">to. 그리운 당신에게</p>
          <h1 id="title">
            목소리로 쓰는
            <br />
            한 장의 엽서
          </h1>
          <p className="lede">글로는 다 못 담는 마음을, 당신의 목소리로.</p>
        </header>

        <div className="lines" aria-hidden="true">
          <span /><span /><span />
        </div>

        <nav className="actions">
          <Link href="/record" id="btn-record" className="btn btn-primary">
            <span className="btn-icon" aria-hidden="true">●</span>
            목소리 남기기
          </Link>
          <Link href="/listen" id="btn-listen" className="btn btn-ghost">
            <span className="btn-icon" aria-hidden="true">▶</span>
            목소리 듣기
          </Link>
        </nav>

        <p className="signature">from. 오늘의 나</p>
      </article>

      <footer className="notice">
        <p>회원가입 · 개인정보 수집 없음</p>
        <p>기본 30초 녹음 · 7일 보관</p>
      </footer>
    </main>
  );
}
