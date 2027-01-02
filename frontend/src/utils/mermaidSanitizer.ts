/**
 * LLM이 생성한 Mermaid 코드에서 Mermaid v13의 엄격한 파서가 거부하는
 * 비인용 엣지 라벨(|... ( ... ) ...|), 노드 라벨(A[... ( ... ) ...]),
 * subgraph 라벨(subgraph id [...])을 안전하게 큰따옴표로 감싸 자동 보정한다.
 */
export function sanitizeMermaidCode(rawCode: string): string {
  let code = rawCode.trim()

  // 1) 마크다운 코드 펜스 제거
  code = code.replace(/^```(?:mermaid)?\s*\r?\n?/i, '').replace(/\r?\n?```\s*$/i, '').trim()

  const firstNonEmptyLine = code
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('%%'))

  const isFlowchart = Boolean(firstNonEmptyLine && /^(?:flowchart|graph)\b/i.test(firstNonEmptyLine))
  if (!isFlowchart) {
    return code
  }

  return code
    .split(/\r?\n/)
    .map((line) => sanitizeFlowchartLine(line))
    .join('\n')
}

function needsQuotes(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    return false
  }
  return /[()[\]{}:/\\,<>@#]/.test(trimmed)
}

function wrapInQuotes(text: string): string {
  const escaped = text.trim().replace(/"/g, "'")
  return `"${escaped}"`
}

function sanitizeFlowchartLine(line: string): string {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith('%%') || /^(?:classDef|class|style|linkStyle|click)\b/.test(trimmed)) {
    return line
  }

  let result = line

  // 1) subgraph ID [라벨] 보정
  result = result.replace(
    /^(\s*subgraph\s+[A-Za-z0-9_-]+\s*)\[([^\]]+)\]/,
    (_m, prefix: string, label: string) =>
      needsQuotes(label) ? `${prefix}[${wrapInQuotes(label)}]` : `${prefix}[${label}]`
  )

  // 2) 화살표 엣지 라벨 |라벨| 보정 (예: U2 -.->|네이티브 SaaS 질의 (LLM GW 미경유)| CGPT)
  result = result.replace(
    /((?:--|-\.|==|~~)[-.=>ox]*\|)([^|\r\n]+)(\|)/g,
    (_m, open: string, label: string, close: string) =>
      needsQuotes(label) ? `${open}${wrapInQuotes(label)}${close}` : `${open}${label}${close}`
  )

  // 3) 실린더 노드 ID[(라벨)] 보정 (내부에 괄호 등 특수문자가 있을 때)
  result = result.replace(
    /(\b[A-Za-z0-9_-]+)\[\(([^[\]\r\n]+)\)\]/g,
    (_m, nodeId: string, label: string) =>
      needsQuotes(label) ? `${nodeId}[(${wrapInQuotes(label)})]` : `${nodeId}[(${label})]`
  )

  // 4) 사각 노드 ID[라벨] 보정 (단, [["..."]], [("...")], [/.../] 특수 도형은 건드리지 않음)
  result = result.replace(
    /(\b[A-Za-z0-9_-]+)\[([^[\]\r\n]+)\]/g,
    (_m, nodeId: string, label: string) => {
      const t = label.trim()
      if (
        (t.startsWith('(') && t.endsWith(')')) ||
        (t.startsWith('/') && t.endsWith('/')) ||
        (t.startsWith('\\') && t.endsWith('\\')) ||
        (t.startsWith('"') && t.endsWith('"'))
      ) {
        return `${nodeId}[${label}]`
      }
      return needsQuotes(label) ? `${nodeId}[${wrapInQuotes(label)}]` : `${nodeId}[${label}]`
    }
  )

  // 5) 다이아몬드 노드 ID{라벨} 보정 (단, {{...}} 육각형은 제외)
  result = result.replace(
    /(\b[A-Za-z0-9_-]+)\{([^{}\r\n]+)\}/g,
    (_m, nodeId: string, label: string) =>
      needsQuotes(label) ? `${nodeId}{${wrapInQuotes(label)}}` : `${nodeId}{${label}}`
  )

  return result
}
