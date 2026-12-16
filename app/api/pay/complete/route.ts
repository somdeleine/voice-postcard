import type { CardMeta } from '@/lib/postcard';
import { fail, kv, sessionId, verifyPayment, type PayRecord } from '@/lib/server';

export const runtime = 'edge';

/**
 * 포트원 V2 결제 완료 후 서버 검증 (목소리 듣기 화면 전용 후불 업그레이드).
 * 결제 금액(900원) 검증 후 해당 목소리의 KV TTL을 해제해 무제한 보관으로 전환한다.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { paymentId?: string; token?: string };
  const { paymentId = '', token } = body;
  if (!/^vp-[a-z0-9-]{6,40}$/.test(paymentId)) return fail('잘못된 결제 번호입니다.', 400);

  const id = await sessionId(token);
  if (!id) return fail('제목과 비밀번호를 다시 입력해 주세요.', 401);

  const payKey = `pay:${paymentId}`;
  const prev = await kv().get<PayRecord>(payKey, 'json');
  if (prev) return fail('이미 처리된 결제입니다.', 409);

  const { value, metadata } = await kv().getWithMetadata<CardMeta>(`card:${id}`, 'arrayBuffer');
  if (!value || !metadata) return fail('목소리를 찾을 수 없습니다.', 404);

  const err = await verifyPayment(paymentId);
  if (err) return fail(err, 402);

  // expirationTtl 없이 다시 저장 → 7일 자동 삭제 해제 (무제한 보관)
  await kv().put(`card:${id}`, value, {
    metadata: { ...metadata, premium: true, expiresAt: null } satisfies CardMeta,
  });
  await kv().put(payKey, JSON.stringify({ state: 'used', id } satisfies PayRecord));
  return Response.json({ ok: true });
}
