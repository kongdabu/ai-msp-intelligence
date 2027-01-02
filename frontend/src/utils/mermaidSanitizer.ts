/**
 * LLM이 생성한 Mermaid 코드에서 Mermaid v13의 엄격한 파서가 거부하는
 * 비인용 엣지 라벨(|... ( ... ) ...|, 공백 포함 화살표 등), 모든 도형의 노드 라벨
 * (사각/둥근/원형/경기장/실린더/서브루틴/육각/평행사변형/비대칭/중첩 괄호·대괄호),
 * 라벨 내부 비이스케이프 큰따옴표, subgraph 제목 구문 등을 자동 보정한다.
 */

const CONTROL_LINE_PREFIX =
  /^(?:flowchart|graph|direction|end|classDef|class|style|linkStyle|click|accTitle|accDescr)\b/i

interface ShapeSpec {
  open: string
  closes: string[]
  // 단일 괄호 중첩 깊이 추적용 문자 쌍
  nestOpen?: string
  nestClose?: string
}

// 긴 여는 기호부터 우선 매칭해야 오인식을 방지할 수 있다.
const NODE_SHAPES: ShapeSpec[] = [
  { open: '(((', closes: [')))'], nestOpen: '(', nestClose: ')' },
  { open: '((', closes: ['))'], nestOpen: '(', nestClose: ')' },
  { open: '([', closes: ['])'] },
  { open: '[(', closes: [')]'] },
  { open: '[[', closes: [']]'], nestOpen: '[', nestClose: ']' },
  { open: '[/', closes: ['/]', '\\]'] },
  { open: '[\\', closes: ['\\]', '/]'] },
  { open: '{{', closes: ['}}'], nestOpen: '{', nestClose: '}' },
  { open: '[', closes: [']'], nestOpen: '[', nestClose: ']' },
  { open: '(', closes: [')'], nestOpen: '(', nestClose: ')' },
  { open: '{', closes: ['}'], nestOpen: '{', nestClose: '}' },
  { open: '>', closes: [']'] },
]

// 화살표(링크) 토큰 패턴: 양방향/점선/실선/굵은선/투명선 모두 포함
const ARROW_REGEX =
  /^(?:<-->|<==>|<-+\.+(?:-\.+)*-*>[ox]?|o--+o|x--+x|<--+|<==+|--+[>ox]?|-\.+(?:-\.+)*-*[>ox]?|==+[>ox]?|~~~+)/

// 인라인 엣지 텍스트 패턴 (예: -- 텍스트 -->, -. 텍스트 .->, == 텍스트 ==>)
const INLINE_EDGE_REGEX =
  /^(?:(--\s+)([^-\r\n][^\r\n]*?)(\s+--+[>ox]?)|(-\.\s+)([^\r\n]*?)(\s+\.-+[>ox]?)|(==\s+)([^\r\n]*?)(\s+==+[>ox]?))/

// 노드 ID 패턴: 하이픈이 화살표 시작(--, -.)으로 쓰이는 경우를 먹지 않도록 영숫자 연결 하이픈만 허용
const NODE_ID_REGEX = /^[A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)*/

// 노드 닫는 기호 뒤에 올 수 있는 유효한 문장 경계
const BOUNDARY_AFTER_NODE_REGEX =
  /^(?:\s*$|\s+|;|,|&|:::|<-->|<==>|<-+\.+-*>|o--+o|x--+x|--|-\.|==|~~)/

export function sanitizeMermaidCode(rawCode: string): string {
  const { frontmatter, body } = extractFrontmatter(stripCodeFence(rawCode))
  if (!isFlowchartDiagram(body)) {
    return frontmatter ? `${frontmatter}\n${body}` : body
  }

  const lines = body.split(/\r?\n/)
  const out: string[] = []
  let inMultilineQuote = false

  for (const line of lines) {
    if (inMultilineQuote) {
      out.push(line)
      if (hasOddQuotes(line)) {
        inMultilineQuote = false
      }
      continue
    }

    const sanitized = sanitizeFlowchartLine(line)
    out.push(sanitized)

    // 정상적인 멀티라인 따옴표 라벨이 시작된 경우 다음 줄들을 건드리지 않도록 추적
    if (isOpeningMultilineQuoteLine(sanitized)) {
      inMultilineQuote = true
    }
  }

  const joined = out.join('\n')
  return frontmatter ? `${frontmatter}\n${joined}` : joined
}

/**
 * 1차 보정으로도 파싱에 실패할 때 적용하는 2차 공격적 폴백 보정.
 * - 닫히지 않은 subgraph의 누락된 end 자동 보충
 * - 소문자 예약어 `end`가 노드 ID로 단독 쓰인 경우(`--> end`) `END_NODE`로 치환
 */
export function sanitizeMermaidCodeAggressive(rawCode: string): string {
  const firstPass = sanitizeMermaidCode(rawCode)
  const { frontmatter, body } = extractFrontmatter(firstPass)
  if (!isFlowchartDiagram(body)) {
    return firstPass
  }

  const lines = body.split(/\r?\n/)
  let openSubgraphs = 0
  const out = lines.map((line) => {
    const trimmed = line.trim()
    if (/^subgraph\b/i.test(trimmed)) {
      openSubgraphs++
      return line
    }
    if (/^end\s*$/i.test(trimmed)) {
      if (openSubgraphs > 0) openSubgraphs--
      return line
    }
    // 화살표 타깃/소스에 예약어 소문자 `end`가 단독 노드 ID로 쓰인 경우 보정
    let fixed = line.replace(
      /((?:--|-\.|==|~~)[-.=>ox]*\s*(?:\|[^|\r\n]*\|\s*)?)\bend\b(?=\s*(?:$|;|:::|&))/g,
      '$1END_NODE["end"]'
    )
    fixed = fixed.replace(
      /^(\s*)\bend\b(\s*(?:--|-\.|==|~~))/,
      '$1END_NODE["end"]$2'
    )
    return fixed
  })

  while (openSubgraphs > 0) {
    out.push('end')
    openSubgraphs--
  }

  const joined = out.join('\n')
  return frontmatter ? `${frontmatter}\n${joined}` : joined
}

function stripCodeFence(rawCode: string): string {
  return rawCode
    .trim()
    .replace(/^```(?:mermaid)?\s*\r?\n?/i, '')
    .replace(/\r?\n?```\s*$/i, '')
    .trim()
}

function extractFrontmatter(code: string): { frontmatter: string; body: string } {
  const match = code.match(/^(---\r?\n[\s\S]*?\r?\n---)\r?\n([\s\S]*)$/)
  if (!match) {
    return { frontmatter: '', body: code }
  }
  return { frontmatter: match[1], body: match[2] }
}

function isFlowchartDiagram(body: string): boolean {
  const firstDirective = body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('%%'))
  return Boolean(firstDirective && /^(?:flowchart|graph)\b/i.test(firstDirective))
}

function hasOddQuotes(text: string): boolean {
  let count = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') {
      count++
    }
  }
  return count % 2 === 1
}

function isOpeningMultilineQuoteLine(line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith('%%')) return false
  return hasOddQuotes(trimmed)
}

function needsQuoting(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed) return false
  // 이미 따옴표로 감싸진 경우: 내부에 이스케이프되지 않은 따옴표가 있으면 보정 필요
  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1)
    return inner.includes('"')
  }
  // Mermaid v13 파서가 비인용 라벨에서 거부하는 괄호·구분자·특수문자 검사
  return /[()[\]{}|"#;@\\]/.test(trimmed)
}

function formatLabel(rawLabel: string): string {
  const trimmed = rawLabel.trim()
  if (!trimmed) return rawLabel

  // 마크다운 문자열("`...`")은 그대로 유지하되 내부 비이스케이프 큰따옴표만 보정
  if (trimmed.startsWith('"`') && trimmed.endsWith('`"') && trimmed.length >= 4) {
    const inner = trimmed.slice(2, -2).replace(/"/g, '#quot;')
    return `"\`${inner}\`"`
  }

  if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2) {
    const inner = trimmed.slice(1, -1)
    if (!inner.includes('"')) {
      return rawLabel
    }
    return `"${inner.replace(/"/g, '#quot;')}"`
  }

  if (!needsQuoting(trimmed)) {
    return rawLabel
  }

  return `"${trimmed.replace(/"/g, '#quot;')}"`
}

function sanitizeFlowchartLine(line: string): string {
  const trimmed = line.trim()
  if (!trimmed || trimmed.startsWith('%%') || CONTROL_LINE_PREFIX.test(trimmed)) {
    return line
  }

  if (/^subgraph\b/i.test(trimmed)) {
    return sanitizeSubgraphLine(line)
  }

  return scanStatementLine(line)
}

function sanitizeSubgraphLine(line: string): string {
  const match = line.match(/^(\s*subgraph\s+)(.+?)\s*$/i)
  if (!match) return line

  const prefix = match[1]
  const rest = match[2]

  // 1) subgraph ID [라벨...] 또는 subgraph ID[라벨...]
  const idWithBracket = rest.match(/^([A-Za-z0-9_-]+)\s*\[([\s\S]+)\]$/)
  if (idWithBracket) {
    const id = idWithBracket[1]
    const label = idWithBracket[2]
    const formatted = formatLabel(label)
    return `${prefix}${id} [${formatted}]`
  }

  // 2) subgraph "제목..." (ID 없이 따옴표만 있는 정상 구문)
  if (rest.startsWith('"') && rest.endsWith('"') && rest.length >= 2) {
    return `${prefix}${formatLabel(rest)}`
  }

  // 3) subgraph ID "제목..." (Mermaid v13에서는 대괄호 필수)
  const idWithQuoted = rest.match(/^([A-Za-z0-9_-]+)\s+("[\s\S]+")$/)
  if (idWithQuoted) {
    const id = idWithQuoted[1]
    const quoted = formatLabel(idWithQuoted[2])
    return `${prefix}${id} [${quoted}]`
  }

  // 4) subgraph ID (공백/특수문자 없는 단순 식별자)
  if (/^[A-Za-z0-9_-]+$/.test(rest)) {
    return line
  }

  // 5) subgraph ID 제목 (첫 토큰이 영문 식별자이고 뒤에 공백+제목이 붙은 경우)
  const idWithPlainTitle = rest.match(/^([A-Za-z][A-Za-z0-9_-]*)\s+(.+)$/)
  if (idWithPlainTitle) {
    const id = idWithPlainTitle[1]
    const title = idWithPlainTitle[2].trim()
    const inner =
      title.startsWith('"') && title.endsWith('"') && title.length >= 2
        ? title.slice(1, -1)
        : title
    return `${prefix}${id} ["${inner.replace(/"/g, '#quot;')}"]`
  }

  // 6) subgraph 한글/공백/괄호 포함 제목
  return `${prefix}"${rest.replace(/"/g, '#quot;')}"`
}

function scanStatementLine(line: string): string {
  let out = ''
  let i = 0
  const len = line.length

  while (i < len) {
    const remaining = line.slice(i)

    // 0) 인라인 엣지 텍스트 (예: A -- 텍스트 --> B, A -. 텍스트 .-> B, A == 텍스트 ==> B)
    const inlineEdgeMatch = remaining.match(INLINE_EDGE_REGEX)
    if (inlineEdgeMatch) {
      const open = inlineEdgeMatch[1] ?? inlineEdgeMatch[4] ?? inlineEdgeMatch[7] ?? ''
      const label = inlineEdgeMatch[2] ?? inlineEdgeMatch[5] ?? inlineEdgeMatch[8] ?? ''
      const close = inlineEdgeMatch[3] ?? inlineEdgeMatch[6] ?? inlineEdgeMatch[9] ?? ''
      // 인라인 엣지 안에 |가 없는 경우에만 인라인 엣지로 취급
      if (open && close && !label.includes('|')) {
        const formatted = formatLabel(label)
        out += open + formatted + close
        i += inlineEdgeMatch[0].length
        continue
      }
    }

    // 1) 화살표 + 선택적 공백 + |엣지 라벨|
    const arrowMatch = remaining.match(ARROW_REGEX)
    if (arrowMatch) {
      const arrow = arrowMatch[0]
      const cursor = i + arrow.length

      // 화살표와 | 사이의 공백 허용 (예: A -.-> |라벨 (설명)| B)
      let wsEnd = cursor
      while (wsEnd < len && (line[wsEnd] === ' ' || line[wsEnd] === '\t')) {
        wsEnd++
      }

      if (wsEnd < len && line[wsEnd] === '|') {
        const pipeClose = findClosingPipe(line, wsEnd + 1)
        if (pipeClose !== -1) {
          const rawLabel = line.slice(wsEnd + 1, pipeClose)
          const formatted = formatLabel(rawLabel)
          out += arrow + line.slice(cursor, wsEnd) + '|' + formatted + '|'
          i = pipeClose + 1
          continue
        }
      }

      // 인라인 엣지 텍스트가 아닌 일반 화살표 그대로 복사
      out += arrow
      i = cursor
      continue
    }

    // 2) 노드 ID + 도형 여는 기호
    if (isIdStartAt(line, i)) {
      const idMatch = remaining.match(NODE_ID_REGEX)
      if (idMatch) {
        const nodeId = idMatch[0]
        const afterId = i + nodeId.length

        // Mermaid v11+ 신규 `ID@{ ... }` 도형 문법은 건드리지 않고 그대로 통과
        if (line.startsWith('@{', afterId)) {
          const closeBrace = findBalancedBraceEnd(line, afterId + 1)
          if (closeBrace !== -1) {
            out += line.slice(i, closeBrace + 1)
            i = closeBrace + 1
            continue
          }
        }

        const shape = matchShapeOpen(line, afterId)
        if (shape) {
          const contentStart = afterId + shape.open.length
          const closeInfo = findClosingShape(line, contentStart, shape)
          if (closeInfo) {
            const rawLabel = line.slice(contentStart, closeInfo.contentEnd)
            const formatted = formatLabel(rawLabel)
            out += nodeId + shape.open + formatted + closeInfo.closeDelim
            i = closeInfo.nextIndex
            continue
          }
        }

        out += nodeId
        i = afterId
        continue
      }
    }

    // 그 외 문자 그대로 복사
    out += line[i]
    i++
  }

  return out
}

function isIdStartAt(line: string, index: number): boolean {
  const ch = line[index]
  if (!/[A-Za-z0-9_]/.test(ch)) return false
  if (index === 0) return true
  const prev = line[index - 1]
  // 직전 문자가 식별자 일부이거나 `:`(클래스 단축 `:::cls`)이면 새 노드 ID 시작이 아님
  return !/[A-Za-z0-9_:-]/.test(prev)
}

function matchShapeOpen(line: string, pos: number): ShapeSpec | null {
  for (const spec of NODE_SHAPES) {
    if (line.startsWith(spec.open, pos)) {
      return spec
    }
  }
  return null
}

function findClosingPipe(line: string, start: number): number {
  let inQuotes = false
  for (let idx = start; idx < line.length; idx++) {
    const ch = line[idx]
    if (ch === '"') {
      // 닫는 따옴표 바로 뒤가 `|`면 따옴표 종료로 간주
      if (inQuotes && line[idx + 1] === '|') {
        inQuotes = false
        continue
      }
      if (!inQuotes && idx === start) {
        inQuotes = true
        continue
      }
    }
    if (ch === '|' && !inQuotes) {
      return idx
    }
  }
  // 따옴표가 잘못 열려 있었던 경우 일반 첫 `|`로 폴백
  return line.indexOf('|', start)
}

function findBalancedBraceEnd(line: string, openBracePos: number): number {
  let depth = 0
  let inQuotes = false
  for (let idx = openBracePos; idx < line.length; idx++) {
    const ch = line[idx]
    if (ch === '"' && line[idx - 1] !== '\\') {
      inQuotes = !inQuotes
      continue
    }
    if (inQuotes) continue
    if (ch === '{') depth++
    else if (ch === '}') {
      depth--
      if (depth === 0) return idx
    }
  }
  return -1
}

function findClosingShape(
  line: string,
  contentStart: number,
  shape: ShapeSpec
): { contentEnd: number; closeDelim: string; nextIndex: number } | null {
  const len = line.length
  const startsWithQuote = line[contentStart] === '"'

  // 이미 `"`로 시작하는 라벨: `"` + closeDelim + 문장 경계 위치를 찾는다.
  // (내부에 이스케이프 안 된 `"`가 있어도 마지막 정상 경계까지 안전하게 포함)
  if (startsWithQuote) {
    for (let idx = contentStart + 1; idx < len; idx++) {
      if (line[idx] !== '"') continue
      for (const closeDelim of shape.closes) {
        const delimStart = idx + 1
        if (
          line.startsWith(closeDelim, delimStart) &&
          BOUNDARY_AFTER_NODE_REGEX.test(line.slice(delimStart + closeDelim.length))
        ) {
          return {
            contentEnd: delimStart,
            closeDelim,
            nextIndex: delimStart + closeDelim.length,
          }
        }
      }
    }
  }

  // 단일 중첩 괄호/대괄호/중괄호 도형: 깊이 추적으로 내부 중첩 괄호 안전 처리
  if (shape.nestOpen && shape.nestClose && shape.open.length === 1) {
    const closeDelim = shape.closes[0]
    let depth = 1
    let firstBoundaryCandidate: number | null = null

    for (let idx = contentStart; idx < len; idx++) {
      const ch = line[idx]
      if (ch === shape.nestOpen) {
        depth++
      } else if (ch === shape.nestClose) {
        depth--
        if (depth === 0) {
          return {
            contentEnd: idx,
            closeDelim,
            nextIndex: idx + 1,
          }
        }
        if (
          firstBoundaryCandidate === null &&
          BOUNDARY_AFTER_NODE_REGEX.test(line.slice(idx + 1))
        ) {
          firstBoundaryCandidate = idx
        }
      }
    }

    if (firstBoundaryCandidate !== null) {
      return {
        contentEnd: firstBoundaryCandidate,
        closeDelim,
        nextIndex: firstBoundaryCandidate + 1,
      }
    }
    return null
  }

  // 복합 닫는 기호 도형 (`])`, `)]`, `]]`, `))`, `)))`, `}}`, `/]`, `\]`, `>...]`)
  // 내부에 같은 여는 기호가 없는 한, 닫는 기호 뒤 문장 경계가 나오는 첫 위치를 선택한다.
  let fallbackMatch: { contentEnd: number; closeDelim: string; nextIndex: number } | null = null
  for (let idx = contentStart; idx < len; idx++) {
    for (const closeDelim of shape.closes) {
      if (line.startsWith(closeDelim, idx)) {
        const after = idx + closeDelim.length
        const candidate = { contentEnd: idx, closeDelim, nextIndex: after }
        if (BOUNDARY_AFTER_NODE_REGEX.test(line.slice(after))) {
          return candidate
        }
        if (!fallbackMatch) {
          fallbackMatch = candidate
        }
      }
    }
  }

  return fallbackMatch
}
