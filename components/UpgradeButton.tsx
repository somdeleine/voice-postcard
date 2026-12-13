'use client';

import { useState } from 'react';
import { PRICE } from '@/lib/postcard';
import { requestUpgrade, type Provider } from '@/lib/pay';

type Props = {
  redirectPath: string;
  onPaid: (paymentId: string) => Promise<void> | void;
  disabled?: boolean;
};

export default function UpgradeButton({ redirectPath, onPaid, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pay(provider: Provider) {
    setBusy(true);
    setError('');
    try {
      const r = await requestUpgrade(provider, redirectPath);
      if (!r) return; // 모바일: 결제창으로 이동
      if ('error' in r) setError(r.error);
      else await onPaid(r.paymentId);
    } catch (e) {
      setError(e instanceof Error ? e.message : '결제 중 오류가 발생했습니다.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="upgrade" aria-label="900원 업그레이드">
      <div className="upgrade-head">
        <strong>{PRICE}원 업그레이드</strong>
        <span>무제한 보관(7일 자동 삭제 해제) + 내 폰에 MP3 파일 저장</span>
      </div>

      {!open ? (
        <button
          id="btn-upgrade"
          type="button"
          className="btn btn-primary"
          onClick={() => setOpen(true)}
          disabled={disabled || busy}
        >
          {PRICE}원 결제하고 평생 보관하기
        </button>
      ) : (
        <div className="pay-row">
          <button
            id="btn-pay-kakao"
            type="button"
            className="pay kakao"
            onClick={() => pay('KAKAOPAY')}
            disabled={busy}
          >
            카카오페이
          </button>
          <button
            id="btn-pay-toss"
            type="button"
            className="pay toss"
            onClick={() => pay('TOSSPAY')}
            disabled={busy}
          >
            토스페이
          </button>
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}
