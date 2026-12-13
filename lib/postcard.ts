// 클라이언트·서버 공용 상수와 유틸
export const PRICE = 900;
export const FREE = { seconds: 30, ttl: 60 * 60 * 24 * 7, maxBytes: 3 * 1024 * 1024 };
export const PREMIUM = { seconds: 60, maxBytes: 6 * 1024 * 1024 };
export const DAILY_LIMIT = 5; // IP당 하루 생성 횟수
export const MAX_FAILS = 5; // 연속 비밀번호 오류 허용 횟수
export const LOCK_SECONDS = 15 * 60; // 차단 시간

export type CardMeta = {
  type: string;
  to: string;
  from: string;
  createdAt: number;
  expiresAt: number | null; // null = 무제한 보관
  premium: boolean;
  salt: string;
  pwHash: string;
};

/** 소문자 + 공백 제거 */
export function normalizeId(raw: string) {
  return raw.toLowerCase().replace(/\s+/g, '');
}

export function validateId(id: string): string | null {
  if (id.length < 2 || id.length > 20) return 'ID는 2~20자로 정해 주세요.';
  if (!/^[a-z0-9가-힣_-]+$/.test(id)) return 'ID는 한글·영문·숫자·_·- 만 쓸 수 있어요.';
  return null;
}

export function validatePw(pw: string): string | null {
  if (pw.length < 4 || pw.length > 64) return '비밀번호는 4~64자로 정해 주세요.';
  return null;
}
