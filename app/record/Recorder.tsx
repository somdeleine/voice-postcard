'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import UpgradeButton from '@/components/UpgradeButton';
import { completePayment, readRedirect } from '@/lib/pay';
import { FREE, PREMIUM, normalizeId, validateId, validatePw } from '@/lib/postcard';

type Phase = 'idle' | 'recording' | 'review' | 'sending' | 'done';
type IdCheck = { state: 'empty' | 'checking' | 'ok' | 'bad'; msg: string };

const TICKET_KEY = 'vp-ticket';

function pickMime() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  const list = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
  return list.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export default function Recorder() {
  const router = useRouter();
  const params = useSearchParams();

  const [phase, setPhase] = useState<Phase>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [ticket, setTicket] = useState(''); // 유료 결제 ID
  const [rawId, setRawId] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [to, setTo] = useState('');
  const [from, setFrom] = useState('');
  const [idCheck, setIdCheck] = useState<IdCheck>({ state: 'empty', msg: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saved, setSaved] = useState<{ id: string; premium: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  const recRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);

  const limit = ticket ? PREMIUM.seconds : FREE.seconds;
  const id = normalizeId(rawId);

  // 결제 티켓 복원 + 모바일 결제 리다이렉트 처리
  useEffect(() => {
    const kept = sessionStorage.getItem(TICKET_KEY);
    if (kept) setTicket(kept);
    const r = readRedirect(params);
    if (!r) return;
    router.replace('/record');
    if ('error' in r) setError(r.error);
    else void onPaid(r.paymentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    recRef.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // ID 중복 체크 (디바운스)
  useEffect(() => {
    if (!id) return setIdCheck({ state: 'empty', msg: '' });
    const bad = validateId(id);
    if (bad) return setIdCheck({ state: 'bad', msg: bad });
    setIdCheck({ state: 'checking', msg: '확인 중…' });
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/voice/check?id=${encodeURIComponent(id)}`);
        const d = (await r.json()) as { available: boolean; error: string | null };
        setIdCheck(d.available ? { state: 'ok', msg: '사용할 수 있는 ID예요' } : { state: 'bad', msg: d.error ?? '사용 중인 ID입니다' });
      } catch {
        setIdCheck({ state: 'bad', msg: '확인하지 못했어요' });
      }
    }, 400);
    return () => clearTimeout(t);
  }, [id]);

  async function onPaid(paymentId: string) {
    try {
      await completePayment({ paymentId, purpose: 'record' });
      sessionStorage.setItem(TICKET_KEY, paymentId);
      setTicket(paymentId);
      setNotice('업그레이드 완료! 이제 1분까지 녹음하고 기간 없이 보관돼요.');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '결제 확인에 실패했어요.');
    }
  }

  async function start() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('이 브라우저에서는 마이크 녹음을 지원하지 않아요. (HTTPS 환경인지 확인해 주세요)');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('이 브라우저에서는 음성 녹음을 지원하지 않아요. Safari나 Chrome에서 열어 주세요.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      let rec: MediaRecorder;
      try {
        rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      } catch {
        rec = new MediaRecorder(stream);
      }
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const b = new Blob(chunks, { type: (rec.mimeType || mime || 'audio/webm').split(';')[0] });
        if (b.size === 0) {
          setError('녹음된 소리가 없어요. 다시 시도해 주세요.');
          setPhase('idle');
          return;
        }
        setBlob(b);
        setUrl(URL.createObjectURL(b));
        setPhase('review');
      };
      recRef.current = rec;
      rec.start();
      startRef.current = Date.now();
      setElapsed(0);
      setPhase('recording');
      timerRef.current = setInterval(() => {
        const s = (Date.now() - startRef.current) / 1000;
        setElapsed(Math.min(s, limit));
        if (s >= limit) stop();
      }, 100);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('마이크 권한이 거부되었어요. 브라우저 설정에서 마이크를 허용해 주세요.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('연결된 마이크를 찾을 수 없어요.');
      } else {
        setError('마이크를 사용할 수 없어요. 브라우저의 마이크 권한을 확인해 주세요.');
      }
    }
  }

  function stop() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    if (recRef.current?.state === 'recording') recRef.current.stop();
  }

  function reset() {
    setBlob(null);
    setUrl('');
    setElapsed(0);
    setPhase('idle');
  }

  const formError =
    idCheck.state !== 'ok' ? (idCheck.state === 'empty' ? 'ID를 정해 주세요.' : idCheck.msg)
    : validatePw(pw) ?? (pw !== pw2 ? '비밀번호가 서로 달라요.' : null);

  async function send() {
    if (!blob || formError) return;
    setPhase('sending');
    setError('');
    const fd = new FormData();
    fd.append('audio', blob, 'voice');
    fd.append('id', id);
    fd.append('pw', pw);
    fd.append('to', to);
    fd.append('from', from);
    if (ticket) fd.append('paymentId', ticket);
    try {
      const res = await fetch('/api/voice', { method: 'POST', body: fd });
      const data = (await res.json()) as { id?: string; premium?: boolean; error?: string };
      if (!res.ok || !data.id) {
        if (res.status === 409) setIdCheck({ state: 'bad', msg: '사용 중인 ID입니다' });
        throw new Error(data.error);
      }
      sessionStorage.removeItem(TICKET_KEY);
      setSaved({ id: data.id, premium: !!data.premium });
      setPhase('done');
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : '보내지 못했어요. 다시 시도해 주세요.');
      setPhase('review');
    }
  }

  async function share() {
    if (!saved) return;
    const link = `${location.origin}/listen?id=${encodeURIComponent(saved.id)}`;
    const text = `${to ? to + '에게 ' : ''}목소리 엽서가 도착했어요 💌\nID: ${saved.id}\n(비밀번호는 따로 알려줄게요)`;
    if (navigator.share) {
      try { await navigator.share({ title: '목소리 엽서', text, url: link }); } catch {}
      return;
    }
    await navigator.clipboard.writeText(`${text}\n${link}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const progress = elapsed / limit;
  const remain = Math.ceil(limit - elapsed);

  if (phase === 'done' && saved) {
    return (
      <article className="postcard sub">
        <p className="eyebrow">엽서를 부쳤어요</p>
        <h1>마음이 잘 담겼어요</h1>
        <p className="code" id="postcard-id">{saved.id}</p>
        <p className="lede">
          받는 분께 <b>ID</b>와 <b>비밀번호</b>를 함께 전해 주세요.<br />
          {saved.premium ? '이 엽서는 기간 없이 보관돼요.' : '7일 뒤에는 조용히 사라져요.'}
        </p>
        <div className="actions" style={{ marginTop: 22 }}>
          <button id="btn-share" className="btn btn-primary" onClick={share}>
            {copied ? '내용을 복사했어요' : '엽서 전하기'}
          </button>
          <Link href="/" className="btn btn-ghost">처음으로</Link>
        </div>
      </article>
    );
  }

  const reviewing = phase === 'review' || phase === 'sending';

  return (
    <article className="postcard sub">
      <p className="eyebrow">목소리 남기기 {ticket && <span className="badge">업그레이드</span>}</p>
      <h1>{reviewing ? '잘 담겼는지 들어볼까요' : '천천히, 마음을 담아'}</h1>

      <div className="meter" aria-live="polite">
        <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
          <circle cx="60" cy="60" r="54" className="ring-bg" />
          <circle cx="60" cy="60" r="54" className="ring-fg" style={{ strokeDashoffset: 339.3 * (1 - progress) }} />
        </svg>
        {phase === 'idle' && (
          <button id="btn-rec-start" className="rec-btn" onClick={start} aria-label="녹음 시작"><span className="rec-dot" /></button>
        )}
        {phase === 'recording' && (
          <button id="btn-rec-stop" className="rec-btn recording" onClick={stop} aria-label="녹음 멈추기"><span className="rec-square" /></button>
        )}
        {reviewing && <span className="rec-time">{Math.round(elapsed)}초</span>}
      </div>

      <p className="hint">
        {phase === 'idle' && `동그라미를 누르면 녹음이 시작돼요 · 최대 ${limit}초`}
        {phase === 'recording' && `${remain}초 남았어요 · 다 말했다면 눌러서 멈춰요`}
        {reviewing && '들어보고 마음에 들면 엽서를 꾸며 보내 주세요'}
      </p>

      {notice && <p className="ok-msg">{notice}</p>}

      {phase === 'idle' && !ticket && <UpgradeButton redirectPath="/record?pay=record" onPaid={onPaid} />}

      {url && reviewing && (
        <>
          <audio src={url} controls className="player" />
          <div className="fields">
            <label>ID.<input id="input-id" value={rawId} onChange={(e) => setRawId(e.target.value)} maxLength={30} placeholder="엽서 이름 (예: 우리엄마)" autoCapitalize="none" autoComplete="off" /></label>
            {idCheck.msg && <p className={`field-msg ${idCheck.state}`}>{idCheck.msg}{id && rawId !== id && idCheck.state === 'ok' ? ` · ${id}` : ''}</p>}
            <label>PW.<input id="input-pw" type="password" value={pw} onChange={(e) => setPw(e.target.value)} maxLength={64} placeholder="비밀번호 (4자 이상)" autoComplete="new-password" /></label>
            <label>PW.<input id="input-pw2" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} maxLength={64} placeholder="비밀번호 한 번 더" autoComplete="new-password" /></label>
            <label>to.<input id="input-to" value={to} onChange={(e) => setTo(e.target.value)} maxLength={20} placeholder="받는 사람 (선택)" /></label>
            <label>from.<input id="input-from" value={from} onChange={(e) => setFrom(e.target.value)} maxLength={20} placeholder="보내는 사람 (선택)" /></label>
          </div>
          <div className="actions">
            <button id="btn-send" className="btn btn-primary" onClick={send} disabled={phase === 'sending' || !!formError}>
              {phase === 'sending' ? '부치는 중…' : '엽서 보내기'}
            </button>
            <button id="btn-retry" className="btn btn-ghost" onClick={reset} disabled={phase === 'sending'}>다시 녹음하기</button>
          </div>
          {formError && idCheck.state !== 'bad' && <p className="hint">{formError}</p>}
        </>
      )}

      {error && <p className="error" role="alert">{error}</p>}
      {phase === 'idle' && <Link href="/" className="back">← 처음으로</Link>}
    </article>
  );
}
