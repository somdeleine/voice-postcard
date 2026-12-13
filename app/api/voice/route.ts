import {
  DAILY_LIMIT, FREE, PREMIUM, normalizeId, validateId, validatePw, type CardMeta,
} from '@/lib/postcard';
import { cardMeta, clientIp, fail, hashPw, kv, randomHex, type PayRecord } from '@/lib/server';

export const runtime = 'edge';

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return fail('잘못된 요청이에요.', 400);

  const audio = form.get('audio');
  const id = normalizeId(String(form.get('id') ?? ''));
  const pw = String(form.get('pw') ?? '');
  const paymentId = String(form.get('paymentId') ?? '');
  const clip = (k: string) => String(form.get(k) ?? '').trim().slice(0, 20);

  const bad = validateId(id) ?? validatePw(pw);
  if (bad) return fail(bad, 400);
  if (!(audio instanceof Blob) || audio.size === 0) return fail('음성 파일이 없어요.', 400);
  const type = (audio.type || 'audio/webm').split(';')[0];
  if (!type.startsWith('audio/')) return fail('지원하지 않는 형식이에요.', 415);

  // IP당 하루 5회 제한
  const day = new Date().toISOString().slice(0, 10);
  const rlKey = `rl:${clientIp(req)}:${day}`;
  const used = Number(await kv().get(rlKey)) || 0;
  if (used >= DAILY_LIMIT) return fail(`엽서는 하루 ${DAILY_LIMIT}장까지 만들 수 있어요. 내일 다시 찾아와 주세요.`, 429);

  // 덮어쓰기 방지
  if (await cardMeta(id)) return fail('사용 중인 ID입니다', 409);

  // 유료 티켓 확인
  let premium = false;
  if (paymentId) {
    const rec = await kv().get<PayRecord>(`pay:${paymentId}`, 'json');
    if (rec?.state !== 'ticket') return fail('유효한 업그레이드 결제가 아니에요.', 402);
    premium = true;
  }

  if (audio.size > (premium ? PREMIUM : FREE).maxBytes) return fail('음성이 너무 길어요.', 413);

  const now = Date.now();
  const salt = randomHex(16);
  const meta: CardMeta = {
    type,
    to: clip('to'),
    from: clip('from'),
    createdAt: now,
    expiresAt: premium ? null : now + FREE.ttl * 1000,
    premium,
    salt,
    pwHash: await hashPw(salt, pw),
  };

  await kv().put(`card:${id}`, await audio.arrayBuffer(), {
    metadata: meta,
    ...(premium ? {} : { expirationTtl: FREE.ttl }),
  });
  if (premium) await kv().put(`pay:${paymentId}`, JSON.stringify({ state: 'used', id } satisfies PayRecord));
  await kv().put(rlKey, String(used + 1), { expirationTtl: 60 * 60 * 24 });

  return Response.json({ id, premium, expiresAt: meta.expiresAt });
}
