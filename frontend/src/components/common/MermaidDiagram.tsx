import { useEffect, useId, useState } from 'react'
import mermaid from 'mermaid'
import { Code, Copy, Check, Eye } from 'lucide-react'
import { sanitizeMermaidCode } from '../../utils/mermaidSanitizer'

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'strict',
  fontFamily: 'Pretendard, -apple-system, BlinkMacSystemFont, sans-serif',
})

interface Props {
  code: string
  title?: string
}

export default function MermaidDiagram({ code, title }: Props) {
  const reactId = useId().replace(/:/g, '_')
  const [svg, setSvg] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [showCode, setShowCode] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    const cleanCode = code?.trim()
    if (!cleanCode) {
      setSvg('')
      setError('다이어그램 코드가 비어 있습니다.')
      return
    }

    const render = async () => {
      const renderId = `mmd_${reactId}_${Date.now()}`
      try {
        const result = await mermaid.render(renderId, cleanCode)
        if (active) {
          setSvg(result.svg)
          setError(null)
        }
        return
      } catch (firstErr) {
        // Mermaid v13 엄격 파서 실패 시(비인용 괄호 등) 자동 문법 보정 후 1회 재렌더링 시도
        const sanitized = sanitizeMermaidCode(cleanCode)
        if (sanitized !== cleanCode) {
          try {
            const retryResult = await mermaid.render(`${renderId}_fix`, sanitized)
            if (active) {
              setSvg(retryResult.svg)
              setError(null)
            }
            return
          } catch {
            // 보정본도 실패하면 원본 오류로 폴백
          }
        }
        if (active) {
          setSvg('')
          setError(firstErr instanceof Error ? firstErr.message : 'Mermaid 렌더링에 실패했습니다.')
        }
      }
    }
    void render()
    return () => {
      active = false
    }
  }, [code, reactId])

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
      <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-gray-800">{title || '아키텍처 다이어그램'}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:bg-gray-100"
          >
            {showCode ? <Eye size={12} /> : <Code size={12} />}
            {showCode ? '다이어그램 보기' : '코드 보기'}
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:bg-gray-100"
          >
            {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
            {copied ? '복사됨' : '복사'}
          </button>
        </div>
      </div>

      <div className="p-4 overflow-x-auto">
        {showCode || error ? (
          <div className="space-y-2">
            {error && (
              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                렌더링 폴백 ({error}) — 원본 Mermaid 코드를 표시합니다.
              </div>
            )}
            <pre className="text-xs bg-slate-900 text-slate-100 p-3.5 rounded-xl overflow-x-auto leading-relaxed">
              <code>{code}</code>
            </pre>
          </div>
        ) : svg ? (
          <div
            className="flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <div className="text-xs text-gray-400 py-8 text-center">다이어그램 렌더링 중...</div>
        )}
      </div>
    </div>
  )
}
