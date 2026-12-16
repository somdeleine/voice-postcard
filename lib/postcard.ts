// 클라이언트·서버 공용 상수와 유틸
export const PRICE = 900;
export const MAX_SECONDS = 30; // 모든 사용자 공통 최대 30초 녹음
export const TTL_SECONDS = 60 * 60 * 24 * 7; // 기본 7일 보관
export const MAX_BYTES = 3 * 1024 * 1024; // 3MB (30초 음성)
export const DAILY_LIMIT = 5; // IP당 하루 생성 횟수
export const MAX_FAILS = 5; // 연속 비밀번호 오류 허용 횟수
export const LOCK_SECONDS = 15 * 60; // 차단 시간 (15분)

export type CardMeta = {
  type: string;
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
  if (id.length < 2 || id.length > 20) return '제목은 2~20자로 입력해 주세요.';
  if (!/^[a-z0-9가-힣_-]+$/.test(id)) return '제목은 한글·영문·숫자·_·- 만 사용할 수 있어요.';
  return null;
}

export function validatePw(pw: string): string | null {
  if (/\s/.test(pw)) return '비밀번호에는 띄어쓰기를 쓸 수 없어요.';
  if (pw.length < 4 || pw.length > 64) return '비밀번호는 4~64자로 입력해 주세요.';
  return null;
}
