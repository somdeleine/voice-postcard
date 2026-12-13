'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { MAX_SECONDS, normalizeId, validateId, validatePw } from '@/lib/postcard';

type IdCheck = { state: 'empty' | 'checking' | 'ok' | 'bad'; msg: string };

function pickMime() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return '';
  const list = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'];
  return list.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

export default function Recorder() {
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');

  const [rawId, setRawId] = useState('');
  const [pw, setPw] = useState('');
  const [idCheck, setIdCheck] = useState<IdCheck>({ state: 'empty', msg: '' });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedId, setSavedId] = useState('');
  const [copied, setCopied] = useState(false);

  const recRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startRef = useRef(0);

  const id = normalizeId(rawId);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    recRef.current?.stream.getTracks().forEach((t) => t.stop());
  }, []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  // ID 실시간 중복 체크 (디바운스)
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
            ? { state: 'ok', msg: '사용할 수 있는 ID입니다.' }
            : { state: 'bad', msg: d.error ?? '사용 중인 ID입니다' },
        );
      } catch {
        setIdCheck({ state: 'bad', msg: '중복 확인에 실패했습니다.' });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [id]);

  async function toggleRecord() {
    if (recording) {
      stop();
      return;
    }
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('이 브라우저에서는 마이크 녹음을 지원하지 않습니다. (HTTPS 환경 확인)');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setError('이 브라우저에서는 음성 녹음을 지원하지 않습니다. Safari 또는 Chrome을 이용해 주세요.');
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
          setError('녹음된 소리가 없습니다. 다시 시도해 주세요.');
          return;
        }
        setBlob(b);
        setUrl(URL.createObjectURL(b));
      };
      setBlob(null);
      setUrl('');
      recRef.current = rec;
      rec.start();
      startRef.current = Date.now();
      setElapsed(0);
      setRecording(true);
      timerRef.current = setInterval(() => {
        const s = (Date.now() - startRef.current) / 1000;
        setElapsed(Math.min(s, MAX_SECONDS));
        if (s >= MAX_SECONDS) stop();
      }, 100);
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('마이크 권한이 거부되었습니다. 브라우저 설정에서 마이크를 허용해 주세요.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('연결된 마이크를 찾을 수 없습니다.');
      } else {
        setError('마이크를 사용할 수 없습니다. 권한을 확인해 주세요.');
      }
    }
  }

  function stop() {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setRecording(false);
    if (recRef.current?.state === 'recording') recRef.current.stop();
  }

  const pwError = pw ? validatePw(pw) : null;
  const canSave = !recording && !saving && !!blob && idCheck.state === 'ok' && !validatePw(pw);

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
        if (res.status === 409) setIdCheck({ state: 'bad', msg: '사용 중인 ID입니다' });
        throw new Error(data.error);
      }
      setSavedId(data.id);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : '저장에 실패했습니다. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    if (!savedId) return;
    const link = `${location.origin}/listen?id=${encodeURIComponent(savedId)}`;
    const text = `목소리가 도착했습니다.\nID: ${savedId}\n(비밀번호는 따로 안내해 주세요)`;
    if (navigator.share) {
      try { await navigator.share({ title: '목소리', text, url: link }); } catch {}
      return;
    }
    await navigator.clipboard.writeText(`${text}\n${link}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  if (savedId) {
    return (
      <>
        <nav className="top-nav">
          <Link href="/" className="back">← 처음으로</Link>
        </nav>
        <div className="panel">
          <p className="rec-status">저장 완료 (기본 7일 보관)</p>
          <p className="saved-id" id="postcard-id">{savedId}</p>
          <p className="desc">받는 분께 ID와 비밀번호를 알려 주세요.</p>
        </div>
        <div className="actions">
          <button id="btn-share" type="button" className="btn btn-primary" onClick={share}>
            {copied ? '링크 복사 완료' : '링크 공유하기'}
          </button>
          <Link href="/" className="btn btn-secondary">처음으로</Link>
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
      <p className="sub-desc">최대 30초까지 녹음할 수 있고, 기본 7일간 보관돼요.</p>

      {/* 1. 녹음 버튼 */}
      <div className="panel">
        <div className="meter" aria-live="polite">
          <svg viewBox="0 0 120 120" className="ring" aria-hidden="true">
            <circle cx="60" cy="60" r="54" className="ring-bg" />
            <circle
              cx="60" cy="60" r="54"
              className={`ring-fg ${recording ? 'rec' : ''}`}
              style={{ strokeDashoffset: 339.3 * (1 - progress) }}
            />
          </svg>
          <button
            id={recording ? 'btn-rec-stop' : 'btn-rec-start'}
            type="button"
            className={`rec-btn ${recording ? 'recording' : ''}`}
            onClick={toggleRecord}
            disabled={saving}
            aria-label={recording ? '녹음 멈추기' : '녹음 시작'}
          >
            {recording ? <span className="rec-square" /> : <span className="rec-dot" />}
          </button>
        </div>

        {(recording || blob) && (
          <p className="rec-status">
            {recording && <><strong>녹음 중</strong> · {remain}초 남음 (누르면 중지)</>}
            {!recording && blob && <><strong>{Math.max(1, Math.round(elapsed))}초 녹음됨</strong> · 다시 누르면 재녹음</>}
          </p>
        )}

        {url && !recording && <audio src={url} controls className="player" />}
      </div>

      {/* 2. ID 입력 & 3. 비밀번호 입력 */}
      <div className="fields">
        <div className="field">
          <label htmlFor="input-id">ID</label>
          <input
            id="input-id"
            value={rawId}
            onChange={(e) => setRawId(e.target.value)}
            maxLength={30}
            placeholder="ID 입력 (2~20자)"
            autoCapitalize="none"
            autoComplete="off"
          />
          {idCheck.msg && (
            <p className={`field-msg ${idCheck.state}`}>
              {idCheck.msg}
              {id && rawId !== id && idCheck.state === 'ok' ? ` (저장 ID: ${id})` : ''}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="input-pw">비밀번호</label>
          <input
            id="input-pw"
            type="password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            maxLength={64}
            placeholder="비밀번호 입력 (4자 이상)"
            autoComplete="new-password"
          />
          {pwError && <p className="field-msg bad">{pwError}</p>}
        </div>
      </div>

      {/* 4. 저장하기 버튼 */}
      <div className="actions">
        <button id="btn-send" type="submit" className="btn btn-primary" disabled={!canSave}>
          {saving ? '저장 중…' : '저장하기'}
        </button>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
