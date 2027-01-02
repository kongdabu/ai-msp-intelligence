/**
 * 외부 출처 링크 렌더링 시 javascript:, data:, vbscript: 등 악성 스킴 주입(XSS)을 차단하기 위해
 * http:// 또는 https:// 프로토콜만 안전 URL로 허용한다.
 */
export function toSafeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}
