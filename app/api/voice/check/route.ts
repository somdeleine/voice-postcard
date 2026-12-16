import { normalizeId, validateId } from '@/lib/postcard';
import { cardMeta } from '@/lib/server';

export const runtime = 'edge';

/** ID 중복 체크 */
export async function GET(req: Request) {
  const id = normalizeId(new URL(req.url).searchParams.get('id') ?? '');
  const error = validateId(id);
  if (error) return Response.json({ id, available: false, error });
  const taken = !!(await cardMeta(id));
  return Response.json({ id, available: !taken, error: taken ? '사용 중인 제목입니다.' : null });
}
