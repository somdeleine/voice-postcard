import { LOCK_SECONDS, MAX_FAILS, normalizeId } from '@/lib/postcard';
import { cardMeta, createSession, fail, hashPw, kv } from '@/lib/server';

export const runtime = 'edge';

type FailRecord = { count: number; until?: number };

/** ID + PW 확인 → 30분짜리 세션 토큰 발급 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { id?: string; pw?: string };
  const id = normalizeId(body.id ?? '');
  const pw = body.pw ?? '';
  if (!id || !pw) return fail('제목과 비밀번호를 모두 적어 주세요.', 400);

  const failKey = `fail:${id}`;
  const rec = await kv().get<FailRecord>(failKey, 'json');
  const now = Date.now();
  if (rec?.until && rec.until > now) {
    const min = Math.ceil((rec.until - now) / 60000);
    return fail(`비밀번호를 ${MAX_FAILS}번 틀려서 잠겼어요. ${min}분 뒤에 다시 시도해 주세요.`, 423);
  }

  const meta = await cardMeta(id);
  if (!meta) return fail('목소리를 찾을 수 없어요. 제목을 확인해 주세요.', 404);

  if ((await hashPw(meta.salt, pw)) !== meta.pwHash) {
    const count = (rec?.until ? 0 : rec?.count ?? 0) + 1;
    if (count >= MAX_FAILS) {
      await kv().put(failKey, JSON.stringify({ count, until: now + LOCK_SECONDS * 1000 }), { expirationTtl: LOCK_SECONDS });
      return fail(`비밀번호를 ${MAX_FAILS}번 틀려서 15분 동안 잠겼어요.`, 423);
    }
    await kv().put(failKey, JSON.stringify({ count }), { expirationTtl: 60 * 60 * 24 });
    return fail(`비밀번호가 맞지 않아요. (${count}/${MAX_FAILS})`, 401);
  }

  if (rec) await kv().delete(failKey);
  return Response.json({ token: await createSession(id) });
}
