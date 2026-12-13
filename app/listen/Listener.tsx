'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import UpgradeButton from '@/components/UpgradeButton';
import { completePayment, readRedirect } from '@/lib/pay';
import { normalizeId } from '@/lib/postcard';

const SESSION_KEY = 'vp-session';

type Card = { id: string; url: string; blob: Blob; to: string; from: string; premium: boolean; expires: number | null };

export default function Listener() {
  const router = useRouter();
  const params = useSearchParams();

  const [rawId, setRawId] = useState(params.get('id') ?? '');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [token, setToken] = useState('');
  const [card, setCard] = useState<Card | null>(null);

  const load = useCallback(async (t: string) => {
    const res = await fetch(`/api/voice/audio?token=${encodeURIComponent(t)}`);
    if (!res.ok) {
      sessionStorage.removeItem(SESSION_KEY);
      setToken('');
      return false;
    }
    const h = res.headers;
    const blob = await res.blob();
    const exp = h.get('X-Postcard-Expires');
    setCard((old) => {
      if (old) URL.revokeObjectURL(old.url);
      return {
        id: decodeURIComponent(h.get('X-Postcard-Id') ?? ''),
        url: URL.createObjectURL(blob),
        blob,
        to: decodeURIComponent(h.get('X-Postcard-To') ?? ''),
        from: decodeURIComponent(h.get('X-Postcard-From') ?? ''),
        premium: h.get('X-Postcard-Premium') === '1',
        expires: exp ? Number(exp) : null,
      };
    });
    setToken(t);
    return true;
  }, []);

  const onPaid = useCallback(async (paymentId: string, t: string) => {
    try {
      await completePayment({ paymentId, purpose: 'upgrade', token: t });
      await load(t);
      setNotice('업그레이드 완료! 이제 기간 없이 보관되고 파일로 저장할 수 있어요.');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '결제 확인에 실패했어요.');
    }
  }, [load]);

  // 세션 복원 + 모바일 결제 리다이렉트 처리
  useEffect(() => {
    const t = sessionStorage.getItem(SESSION_KEY);
    const r = readRedirect(params);
    if (r) router.replace('/listen');
    if (!t) return;
    void load(t).then((ok) => {
      if (!ok || !r) return;
      if ('error' in r) setError(r.error);
      else void onPaid(r.paymentId, t);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function open(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/voice/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: normalizeId(rawId), pw }),
      });
      const d = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !d.token) throw new Error(d.error || '열지 못했어요.');
      sessionStorage.setItem(SESSION_KEY, d.token);
      setPw('');
      if (!(await load(d.token))) throw new Error('엽서를 불러오지 못했어요.');
    } catch (err) {
      setError(err instanceof Error ? err.message : '열지 못했어요.');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    sessionStorage.removeItem(SESSION_KEY);
    if (card) URL.revokeObjectURL(card.url);
    setCard(null);
    setToken('');
    setNotice('');
  }

  if (card && token) {
    return (
      <Player
        card={card}
        notice={notice}
        error={error}
        onClose={close}
        onPaid={(pid) => onPaid(pid, token)}
      />
    );
  }

  const ready = normalizeId(rawId).length >= 2 && pw.length >= 4;

  return (
    <form className="postcard sub" onSubmit={open}>
      <p className="eyebrow">목소리 듣기</p>
      <h1>엽서에 적힌<br />ID와 비밀번호를 적어 주세요</h1>
      <div className="fields" style={{ marginTop: 26 }}>
        <label>ID.<input id="input-id" value={rawId} onChange={(e) => setRawId(e.target.value)} maxLength={30} autoCapitalize="none" autoComplete="off" placeholder="엽서 ID" /></label>
        <label>PW.<input id="input-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} maxLength={64} autoComplete="current-password" placeholder="비밀번호" /></label>
      </div>
      <div className="actions">
        <button id="btn-open" className="btn btn-primary" disabled={!ready || busy}>{busy ? '여는 중…' : '엽서 열어보기'}</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <Link href="/" className="back">← 처음으로</Link>
    </form>
  );
}

function Player({ card, notice, error, onClose, onPaid }: {
  card: Card; notice: string; error: string; onClose: () => void; onPaid: (paymentId: string) => Promise<void>;
}) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const audioRef = useRef<HTMLAudioElement>(null);

  function toggle() {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) void a.play(); else a.pause();
  }

  async function download() {
    setSaving(true);
    setSaveErr('');
    try {
      const { toMp3 } = await import('@/lib/mp3');
      const mp3 = await toMp3(card.blob);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(mp3);
      a.download = `목소리엽서-${card.id}.mp3`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      setSaveErr('파일로 바꾸지 못했어요. 다른 브라우저에서 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }

  const daysLeft = card.expires ? Math.max(0, Math.ceil((card.expires - Date.now()) / 86_400_000)) : null;

  return (
    <article className="postcard sub">
      <div className="stamp" aria-hidden="true"><span>♪</span></div>
      <p className="eyebrow left">to. {card.to || '당신'}</p>
      <h1 className="left">목소리 엽서가<br />도착했어요</h1>

      <div className="meter">
        <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
          <circle cx="60" cy="60" r="54" className="ring-bg" />
          <circle cx="60" cy="60" r="54" className="ring-fg" style={{ strokeDashoffset: 339.3 * (1 - progress) }} />
        </svg>
        <button id="btn-play" className={`rec-btn ${playing ? 'recording' : ''}`} onClick={toggle} aria-label={playing ? '멈추기' : '듣기'}>
          {playing ? <span className="pause" /> : <span className="tri" />}
        </button>
      </div>

      <audio
        ref={audioRef}
        src={card.url}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setProgress(1); }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (isFinite(a.duration) && a.duration > 0) setProgress(a.currentTime / a.duration);
        }}
      />

      <p className="signature">from. {card.from || '누군가'}</p>
      <p className="hint">{daysLeft === null ? '기간 없이 보관되는 엽서예요 ♾' : `이 엽서는 ${daysLeft}일 뒤 사라져요`}</p>

      {notice && <p className="ok-msg">{notice}</p>}

      <div className="actions">
        <button id="btn-download" className="btn btn-ghost" onClick={download} disabled={!card.premium || saving}>
          {saving ? '파일 만드는 중…' : card.premium ? '내 폰에 파일 저장하기 (MP3)' : '🔒 내 폰에 파일 저장하기'}
        </button>
      </div>
      {saveErr && <p className="error">{saveErr}</p>}

      {!card.premium && <UpgradeButton redirectPath="/listen?pay=upgrade" onPaid={onPaid} />}
      {error && <p className="error" role="alert">{error}</p>}

      <p style={{ marginTop: 18 }}>
        <Link href="/record" className="back">나도 답장 남기기 →</Link>
      </p>
      <button type="button" className="link-btn" onClick={onClose}>다른 엽서 열기</button>
    </article>
  );
}
