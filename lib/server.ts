import { getRequestContext } from '@cloudflare/next-on-pages';
import { PRICE, type CardMeta } from './postcard';

/*
 * KV 키 구조
 *  card:{id}          음성 바이너리 + CardMeta (무료: 7일 TTL / 유료: TTL 없음)
 *  fail:{id}          { count, until }  비밀번호 연속 오류 · 잠금
 *  rl:{ip}:{date}     하루 생성 횟수 (TTL 1일)
 *  sess:{token}       인증된 ID (TTL 30분)
 *  pay:{paymentId}    { state: 'ticket' | 'used', id? }  결제 재사용 방지
 */

export const env = () => getRequestContext().env;
export const kv = () => env().POSTCARDS;

export const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomHex(bytes = 16) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const hashPw = (salt: string, pw: string) => sha256Hex(`${salt}:${pw}`);

export function clientIp(req: Request) {
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    'local'
  );
}

/** 값(음성)은 내려받지 않고 메타데이터만 조회 */
export async function cardMeta(id: string) {
  const { value, metadata } = await kv().getWithMetadata<CardMeta>(`card:${id}`, 'stream');
  await value?.cancel();
  return value ? metadata : null;
}

export async function createSession(id: string) {
  const token = randomHex(24);
  await kv().put(`sess:${token}`, id, { expirationTtl: 30 * 60 });
  return token;
}

export const sessionId = (token: string | null | undefined) =>
  token ? kv().get(`sess:${token}`) : Promise.resolve(null);

export type PayRecord = { state: 'ticket' | 'used'; id?: string };

/** 포트원 V2 결제 단건 조회로 서버에서 결제 완료·금액 검증. 오류 메시지 또는 null 반환 */
export async function verifyPayment(paymentId: string): Promise<string | null> {
  const secret = env().PORTONE_API_SECRET;
  if (!secret) return '결제 설정(PORTONE_API_SECRET)이 되어 있지 않아요.';
  const res = await fetch(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `PortOne ${secret}` },
  });
  if (!res.ok) return '결제 정보를 확인할 수 없어요.';
  const p = (await res.json()) as { status?: string; amount?: { total?: number }; currency?: string };
  if (p.status !== 'PAID') return '결제가 완료되지 않았어요.';
  if (p.amount?.total !== PRICE || p.currency !== 'KRW') return '결제 금액이 올바르지 않아요.';
  return null;
}
