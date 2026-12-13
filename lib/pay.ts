'use client';

import * as PortOne from '@portone/browser-sdk/v2';
import { PRICE } from './postcard';

export type Provider = 'KAKAOPAY' | 'TOSSPAY';
export type PayResult = { paymentId: string } | { error: string } | null;

/** 포트원 V2 간편결제 요청 (목소리 듣기 화면 전용) */
export async function requestUpgrade(provider: Provider, redirectPath: string): Promise<PayResult> {
  const storeId = process.env.NEXT_PUBLIC_PORTONE_STORE_ID;
  const channelKey =
    provider === 'KAKAOPAY'
      ? process.env.NEXT_PUBLIC_PORTONE_CHANNEL_KAKAOPAY
      : process.env.NEXT_PUBLIC_PORTONE_CHANNEL_TOSSPAY;
  if (!storeId || !channelKey) return { error: '결제 설정(.env.local)이 필요합니다.' };

  const paymentId = `vp-${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}`;
  const res = await PortOne.requestPayment({
    storeId,
    channelKey,
    paymentId,
    orderName: '목소리 무제한 보관 + MP3 저장',
    totalAmount: PRICE,
    currency: 'CURRENCY_KRW',
    payMethod: 'EASY_PAY',
    easyPay: { easyPayProvider: provider },
    redirectUrl: `${location.origin}${redirectPath}`,
  });
  if (!res) return null;
  if (res.code !== undefined) return { error: res.message ?? '결제가 취소되었습니다.' };
  return { paymentId: res.paymentId };
}

/** 서버에 결제 검증 요청 */
export async function completePayment(body: { paymentId: string; token: string }) {
  const res = await fetch('/api/pay/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || '결제 확인에 실패했습니다.');
}

/** 모바일 리다이렉트 복귀 시 URL 파라미터 해석 */
export function readRedirect(params: URLSearchParams): { paymentId: string } | { error: string } | null {
  const paymentId = params.get('paymentId');
  if (!params.get('pay') || !paymentId) return null;
  const code = params.get('code');
  return code ? { error: params.get('message') || '결제가 취소되었습니다.' } : { paymentId };
}
