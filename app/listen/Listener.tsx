'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PlayCircleSketch } from '@/components/SketchIcons';
import UpgradeButton from '@/components/UpgradeButton';
import { completePayment, readRedirect } from '@/lib/pay';
import { normalizeId } from '@/lib/postcard';

const SESSION_KEY = 'vp-session';

type Card = { id: string; url: string; blob: Blob; premium: boolean; expires: number | null };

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
        premium: h.get('X-Postcard-Premium') === '1',
        expires: exp ? Number(exp) : null,
      };
    });
    setToken(t);
    return true;
  }, []);

  const onPaid = useCallback(async (paymentId: string, t: string) => {
    try {
      await completePayment({ paymentId, token: t });
      await load(t);
      setNotice('업그레이드 완료! 무제한 보관으로 전환되었고 MP3 파일을 저장할 수 있어요.');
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
      if (!res.ok || !d.token) throw new Error(d.error || '열 수 없어요.');
      sessionStorage.setItem(SESSION_KEY, d.token);
      setPw('');
      if (!(await load(d.token))) throw new Error('목소리를 불러오지 못했어요.');
    } catch (err) {
      setError(err instanceof Error ? err.message : '열 수 없어요.');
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
    setError('');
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
    <form onSubmit={open}>
      <nav className="top-nav">
        <Link href="/" className="back">← 처음으로</Link>
      </nav>

      <h1 className="page-title" style={{ marginBottom: 32 }}>목소리 듣기</h1>

      <div className="fields">
        <div className="field">
          <label htmlFor="input-id">제목</label>
          <input
            id="input-id"
            value={rawId}
            onChange={(e) => setRawId(e.target.value.replace(/\s+/g, ''))}
            onKeyDown={(e) => { if (e.key === ' ') e.preventDefault(); }}
            maxLength={30}
            autoCapitalize="none"
            autoComplete="off"
          />
        </div>

        <div className="field">
          <label htmlFor="input-pw">비밀번호</label>
          <input
            id="input-pw"
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value.replace(/\s+/g, ''))}
            onKeyDown={(e) => { if (e.key === ' ') e.preventDefault(); }}
            maxLength={64}
            autoComplete="current-password"
          />
        </div>
      </div>

      <div className="actions">
        <button id="btn-open" type="submit" className="btn" disabled={!ready || busy}>
          {busy ? '확인 중…' : '목소리 듣기'}
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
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
      a.download = `목소리-${card.id}.mp3`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch {
      setSaveErr('MP3 변환에 실패했어요. 다른 브라우저에서 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }

  const daysLeft = card.expires ? Math.max(0, Math.ceil((card.expires - Date.now()) / 86_400_000)) : null;

  return (
    <>
      <nav className="top-nav">
        <Link href="/" className="back">← 처음으로</Link>
        {card.premium && <span className="badge">무제한 보관</span>}
      </nav>

      <h1 className="page-title">{card.id}</h1>
      <p className="sub-desc">
        {daysLeft === null ? '무제한 보관 중이에요.' : `${daysLeft}일 후 자동 삭제돼요.`}
      </p>

      {notice && <p className="ok-msg">{notice}</p>}

      <div className="sketch-stage">
        <div className="meter">
          <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
            <circle cx="60" cy="60" r="54" className="ring-bg" />
            <circle cx="60" cy="60" r="54" className="ring-fg" style={{ strokeDashoffset: 339.3 * (1 - progress) }} />
          </svg>
          <button
            id="btn-play"
            type="button"
            className="rec-btn"
            onClick={toggle}
            aria-label={playing ? '일시정지' : '재생'}
          >
            <PlayCircleSketch playing={playing} />
          </button>
        </div>

        <p className="rec-status">{playing ? '재생 중…' : '눌러서 목소리 듣기'}</p>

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
      </div>

      <div className="actions">
        <button
          id="btn-download"
          type="button"
          className="btn"
          onClick={download}
          disabled={!card.premium || saving}
        >
          {saving ? 'MP3 변환 중…' : card.premium ? '내 폰에 MP3 파일 저장하기' : '내 폰에 MP3 파일 저장 (업그레이드 필요)'}
        </button>
      </div>
      {saveErr && <p className="error">{saveErr}</p>}

      {!card.premium && <UpgradeButton redirectPath="/listen?pay=upgrade" onPaid={onPaid} />}
      {error && <p className="error" role="alert">{error}</p>}

      <button type="button" className="link-btn" onClick={onClose}>다른 목소리 듣기</button>
    </>
  );
}
