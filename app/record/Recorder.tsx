'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { RecordCircleSketch } from '@/components/SketchIcons';
import { MAX_SECONDS, normalizeId, validateId, validatePw } from '@/lib/postcard';

type IdCheck = { state: 'empty' | 'checking' | 'ok' | 'bad'; msg: string };

function pickMime() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  const list = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
  return list.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export default function Recorder() {
  const [recording, setRecording] = useState(false);
  const [busyRec, setBusyRec] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');

  const [rawId, setRawId] = useState('');
  const [pw, setPw] = useState('');
  const [idCheck, setIdCheck] = useState<IdCheck>({ state: 'empty', msg: '' });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedId, setSavedId] = useState('');

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);
  const sessionRef = useRef(0);

  const id = normalizeId(rawId);

  function releaseMedia() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    recRef.current = null;
  }

  useEffect(() => () => {
    sessionRef.current += 1;
    try {
      if (recRef.current && recRef.current.state !== 'inactive') recRef.current.stop();
    } catch {}
    releaseMedia();
  }, []);

  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // 제목 실시간 중복 체크 (디바운스)
  useEffect(() => {
    if (!id) return setIdCheck({ state: 'empty', msg: '' });
    const bad = validateId(id);
    if (bad) return setIdCheck({ state: 'bad', msg: bad });
    setIdCheck({ state: 'checking', msg: '중복 확인 중…' });
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/voice/check?id=${encodeURIComponent(id)}`);
        const d = (await r.json()) as { available: boolean; error: string | null };
        setIdCheck(
          d.available
            ? { state: 'ok', msg: '사용할 수 있는 제목이에요.' }
            : { state: 'bad', msg: d.error ?? '사용 중인 제목입니다.' },
        );
      } catch {
        setIdCheck({ state: 'bad', msg: '중복 확인에 실패했어요.' });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [id]);

  async function toggleRecord() {
    if (busyRec) return;
    if (recording) {
      stop();
      return;
    }
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('이 브라우저에서는 마이크 녹음을 지원하지 않아요. (HTTPS 환경 확인)');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('이 브라우저에서는 음성 녹음을 지원하지 않아요. Safari 또는 Chrome을 이용해 주세요.');
      return;
    }

    // 1. 이전 미리듣기 <audio>를 완전히 해제·언마운트한 뒤 마이크를 연다 (모바일 오디오 세션 충돌 방지)
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    setBlob(null);
    setUrl('');
    releaseMedia();

    const sid = ++sessionRef.current;
    setBusyRec(true);
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessionRef.current !== sid) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = stream;

      const mime = pickMime();
      let rec: MediaRecorder;
      try {
        rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      } catch {
        rec = new MediaRecorder(stream);
      }

      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      rec.onerror = () => {
        if (sessionRef.current !== sid) return;
        releaseMedia();
        setRecording(false);
        setBusyRec(false);
        setError('녹음 중 문제가 생겼어요. 다시 시도해 주세요.');
      };
      rec.onstop = () => {
        if (sessionRef.current !== sid) return;
        releaseMedia();
        setRecording(false);
        setBusyRec(false);
        const chunkType = chunks.find((c): c is Blob => c instanceof Blob && !!c.type)?.type;
        const type = (chunkType || rec.mimeType || mime || 'audio/webm').split(';')[0];
        const b = new Blob(chunks, { type });
        if (b.size === 0) {
          setError('녹음된 소리가 없어요. 다시 시도해 주세요.');
          return;
        }
        setBlob(b);
        setUrl(URL.createObjectURL(b));
      };

      recRef.current = rec;
      rec.start();
      startRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      setBusyRec(false);

      timerRef.current = setInterval(() => {
        if (sessionRef.current !== sid) return;
        const s = (Date.now() - startRef.current) / 1000;
        setElapsed(Math.min(s, MAX_SECONDS));
        if (s >= MAX_SECONDS) stop();
      }, 100);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      releaseMedia();
      setRecording(false);
      setBusyRec(false);
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('마이크 권한이 거부되었어요. 브라우저 설정에서 마이크를 허용해 주세요.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('연결된 마이크를 찾을 수 없어요.');
      } else {
        setError('마이크를 사용할 수 없어요. 잠시 후 다시 시도해 주세요.');
      }
    }
  }

  function stop() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recRef.current;
    if (rec && rec.state === 'recording') {
      setBusyRec(true);
      try {
        rec.stop();
      } catch {
        releaseMedia();
        setRecording(false);
        setBusyRec(false);
      }
    } else {
      releaseMedia();
      setRecording(false);
      setBusyRec(false);
    }
  }

  const pwError = pw ? validatePw(pw) : null;
  const canSave = !recording && !busyRec && !saving && !!blob && idCheck.state === 'ok' && !validatePw(pw);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave || !blob) return;
    setSaving(true);
    setError('');
    const fd = new FormData();
    fd.append('audio', blob, 'voice');
    fd.append('id', id);
    fd.append('pw', pw);
    try {
      const res = await fetch('/api/voice', { method: 'POST', body: fd });
      const data = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        if (res.status === 409) setIdCheck({ state: 'bad', msg: '사용 중인 제목입니다.' });
        throw new Error(data.error);
      }
      setSavedId(data.id);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : '저장에 실패했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }

  if (savedId) {
    return (
      <>
        <nav className="top-nav">
          <Link href="/" className="back">← 처음으로</Link>
        </nav>
        <div className="saved-box">
          <p className="rec-status">저장 완료 · 기본 7일 보관</p>
          <p className="saved-id" id="postcard-id">{savedId}</p>
          <p className="saved-pw" id="postcard-pw">비밀번호 · {pw}</p>
          <p className="desc">받는 분께 제목과 비밀번호를 알려 주세요.</p>
        </div>
        <div className="actions">
          <Link href="/" className="btn">처음으로</Link>
        </div>
      </>
    );
  }

  const progress = elapsed / MAX_SECONDS;
  const remain = Math.ceil(MAX_SECONDS - elapsed);

  return (
    <form onSubmit={save}>
      <nav className="top-nav">
        <Link href="/" className="back">← 처음으로</Link>
      </nav>

      <h1 className="page-title">목소리 남기기</h1>

      {/* 1. 녹음 버튼 */}
      <div className="sketch-stage">
        <div className="meter" aria-live="polite">
          <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
            <circle cx="60" cy="60" r="54" className="ring-bg" />
            <circle
              cx="60" cy="60" r="54"
              className="ring-fg"
              style={{ strokeDashoffset: 339.3 * (1 - progress) }}
            />
          </svg>
          <button
            id={recording ? 'btn-rec-stop' : 'btn-rec-start'}
            type="button"
            className={`rec-btn ${recording ? 'recording' : ''}`}
            onClick={toggleRecord}
            disabled={saving || busyRec}
            aria-label={recording ? '녹음 멈추기' : '녹음 시작'}
          >
            <RecordCircleSketch recording={recording} />
          </button>
        </div>

        <p className="btn-caption">
          {recording && <><strong>멈춤</strong> · {remain}초</>}
          {!recording && !blob && <strong>녹음</strong>}
          {!recording && blob && <><strong>다시 녹음</strong> · {Math.max(1, Math.round(elapsed))}초</>}
        </p>

        {url && !recording && <audio key={url} ref={audioRef} src={url} controls preload="auto" className="player" />}
      </div>

      {/* 2. 제목 입력 & 3. 비밀번호 입력 */}
      <div className="fields">
        <div className="field">
          <label htmlFor="input-id">제목</label>
          <input
            id="input-id"
            value={rawId}
            onChange={(e) => setRawId(e.target.value.replace(/\s+/g, ''))}
            onKeyDown={(e) => { if (e.key === ' ') e.preventDefault(); }}
            maxLength={30}
            placeholder="제목 입력 (2~20자)"
            autoCapitalize="none"
            autoComplete="off"
          />
          {idCheck.msg && (
            <p className={`field-msg ${idCheck.state}`}>
              {idCheck.msg}
              {id && rawId !== id && idCheck.state === 'ok' ? ` (저장 제목: ${id})` : ''}
            </p>
          )}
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
            placeholder="비밀번호 입력 (4자 이상)"
            autoComplete="new-password"
          />
          {pwError && <p className="field-msg bad">{pwError}</p>}
        </div>
      </div>

      {/* 4. 저장하기 버튼 */}
      <div className="actions">
        <button id="btn-send" type="submit" className="btn" disabled={!canSave}>
          {saving ? '저장 중…' : '저장하기'}
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="notice">
        <p>회원가입 · 개인정보 수집 없음</p>
        <p>최대 30초 녹음 · 기본 7일 보관</p>
      </div>
    </form>
  );
}
