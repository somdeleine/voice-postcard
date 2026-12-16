import {
  DAILY_LIMIT, MAX_BYTES, TTL_SECONDS, normalizeId, validateId, validatePw, type CardMeta,
} from '@/lib/postcard';
import { cardMeta, clientIp, fail, hashPw, kv, randomHex } from '@/lib/server';

export const runtime = 'edge';

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return fail('잘못된 요청입니다.', 400);

  const audio = form.get('audio');
  const id = normalizeId(String(form.get('id') ?? ''));
  const pw = String(form.get('pw') ?? '');

  const bad = validateId(id) ?? validatePw(pw);
  if (bad) return fail(bad, 400);
  if (!(audio instanceof Blob) || audio.size === 0) return fail('녹음된 음성이 없습니다.', 400);
  if (audio.size > MAX_BYTES) return fail('음성 파일이 너무 큽니다.', 413);
  const type = (audio.type || 'audio/webm').split(';')[0];
  if (!type.startsWith('audio/')) return fail('지원하지 않는 오디오 형식입니다.', 415);

  // IP당 하루 5회 제한
  const day = new Date().toISOString().slice(0, 10);
  const rlKey = `rl:${clientIp(req)}:${day}`;
  const used = Number(await kv().get(rlKey)) || 0;
  if (used >= DAILY_LIMIT) return fail(`하루 최대 ${DAILY_LIMIT}개까지 저장할 수 있습니다.`, 429);

  // 덮어쓰기 방지
  if (await cardMeta(id)) return fail('사용 중인 제목입니다.', 409);

  const now = Date.now();
  const salt = randomHex(16);
  const meta: CardMeta = {
    type,
    createdAt: now,
    expiresAt: now + TTL_SECONDS * 1000,
    premium: false,
    salt,
    pwHash: await hashPw(salt, pw),
  };

  await kv().put(`card:${id}`, await audio.arrayBuffer(), {
    metadata: meta,
    expirationTtl: TTL_SECONDS,
  });
  await kv().put(rlKey, String(used + 1), { expirationTtl: 60 * 60 * 24 });

  return Response.json({ id, expiresAt: meta.expiresAt });
}
