import type { CardMeta } from '@/lib/postcard';
import { fail, kv, sessionId } from '@/lib/server';

export const runtime = 'edge';

/** 세션 토큰으로 음성 재생 (메타데이터는 헤더로 전달) */
export async function GET(req: Request) {
  const id = await sessionId(new URL(req.url).searchParams.get('token'));
  if (!id) return fail('제목과 비밀번호를 다시 입력해 주세요.', 401);

  const { value, metadata } = await kv().getWithMetadata<CardMeta>(`card:${id}`, 'arrayBuffer');
  if (!value || !metadata) return fail('목소리를 찾을 수 없습니다.', 404);

  return new Response(value, {
    headers: {
      'Content-Type': metadata.type,
      'Cache-Control': 'private, no-store',
      'X-Postcard-Id': encodeURIComponent(id),
      'X-Postcard-Premium': metadata.premium ? '1' : '0',
      'X-Postcard-Expires': String(metadata.expiresAt ?? ''),
    },
  });
}
