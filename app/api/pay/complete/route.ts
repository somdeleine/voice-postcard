import type { CardMeta } from '@/lib/postcard';
import { fail, kv, sessionId, verifyPayment, type PayRecord } from '@/lib/server';

export const runtime = 'edge';

/**
 * 포트원 결제 완료 후 서버 검증.
 *  purpose=record  : 녹음 전 결제 → 1회용 업그레이드 티켓 발급 (엽서 생성 시 소모)
 *  purpose=upgrade : 이미 있는 엽서(세션 토큰) → TTL 해제, 무제한 보관 전환
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { paymentId?: string; purpose?: string; token?: string };
  const { paymentId = '', purpose, token } = body;
  if (!/^vp-[a-z0-9-]{6,40}$/.test(paymentId)) return fail('잘못된 결제 번호예요.', 400);

  const payKey = `pay:${paymentId}`;
  const prev = await kv().get<PayRecord>(payKey, 'json');
  if (prev) {
    if (purpose === 'record' && prev.state === 'ticket') return Response.json({ ok: true });
    return fail('이미 사용된 결제예요.', 409);
  }

  const err = await verifyPayment(paymentId);
  if (err) return fail(err, 402);

  if (purpose === 'record') {
    await kv().put(payKey, JSON.stringify({ state: 'ticket' } satisfies PayRecord), { expirationTtl: 60 * 60 * 24 * 7 });
    return Response.json({ ok: true });
  }

  if (purpose === 'upgrade') {
    const id = await sessionId(token);
    if (!id) return fail('다시 ID와 비밀번호를 입력해 주세요.', 401);
    const { value, metadata } = await kv().getWithMetadata<CardMeta>(`card:${id}`, 'arrayBuffer');
    if (!value || !metadata) return fail('엽서를 찾을 수 없어요.', 404);
    // expirationTtl 없이 다시 저장 → 만료 해제
    await kv().put(`card:${id}`, value, { metadata: { ...metadata, premium: true, expiresAt: null } satisfies CardMeta });
    await kv().put(payKey, JSON.stringify({ state: 'used', id } satisfies PayRecord));
    return Response.json({ ok: true });
  }

  return fail('알 수 없는 요청이에요.', 400);
}
