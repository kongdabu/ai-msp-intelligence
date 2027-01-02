import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  MessageSquare,
  Send,
  Sparkles,
  X,
  ArrowRight,
  CheckSquare,
  Square,
  RotateCcw,
} from 'lucide-react'
import {
  ARCH_STACK_LABELS,
  ArchStackOption,
  ArchitectureQaLog,
  ArchitectureRevision,
  GenerateRevisionPayload,
} from '../../types/fde'

interface Props {
  revision: ArchitectureRevision
  nextVersionNo: number
  qaLogs: ArchitectureQaLog[]
  versionNoMap: Map<number, number>
  targetContext: string
  onTargetContextChange: (next: string) => void
  isAsking: boolean
  isDesignRunning: boolean
  mode: 'side' | 'inline'
  onClose?: () => void
  onAsk: (question: string, targetContext: string) => Promise<ArchitectureQaLog | void>
  onApplyDesign: (payload: GenerateRevisionPayload) => Promise<void>
}

const VALID_STACK_OPTIONS: ArchStackOption[] = [
  'AUTO',
  'OSS_OPTIMAL',
  'AWS_NATIVE',
  'AZURE_NATIVE',
  'GCP_NATIVE',
  'GCP_OSS_HYBRID',
]

function buildApplyInstruction(revisionVersionNo: number, selectedLogs: ArchitectureQaLog[]): string {
  const lines: string[] = [
    `[v${revisionVersionNo} 설계서·다이어그램 수정 Q&A 합의사항 적용 요청]`,
    '아래 질의응답에서 합의된 수정 사항을 기존 상세설계서(HLD+LLD)와 Mermaid 다이어그램, 비용·보안 항목에 일관되게 반영해 주세요.',
    '',
  ]
  selectedLogs.forEach((qa, idx) => {
    lines.push(`${idx + 1}. 수정 요청/질문: ${qa.question}`)
    if (qa.impactSummary) {
      lines.push(`   - 합의된 변경 영향: ${qa.impactSummary}`)
    }
  })
  return lines.join('\n')
}

/**
 * 생성된 설계서·다이어그램을 보면서 멀티턴 수정 질의응답을 수행하고,
 * 합의된 Q&A 항목을 선택해 '적용 요청' 확인 후 실제 Agentic 설계(vN+1)를 시작하는 패널.
 */
export default function ArchitectureQaPanel({
  revision,
  nextVersionNo,
  qaLogs,
  versionNoMap,
  targetContext,
  onTargetContextChange,
  isAsking,
  isDesignRunning,
  mode,
  onClose,
  onAsk,
  onApplyDesign,
}: Props) {
  const [questionInput, setQuestionInput] = useState('')
  const [selectedQaIds, setSelectedQaIds] = useState<number[]>([])
  const [showApplyConfirm, setShowApplyConfirm] = useState(false)
  const [applyPrompt, setApplyPrompt] = useState('')
  const [applyTitle, setApplyTitle] = useState('')
  const [applyFocusOption, setApplyFocusOption] = useState<ArchStackOption>('AUTO')
  const prevLogIdsRef = useRef<Set<number>>(new Set())

  // 시간순 정렬(오래된 질문 → 최신 질문)으로 연속 대화 흐름 제공
  const chronologicalLogs = useMemo(
    () =>
      [...qaLogs].sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      ),
    [qaLogs]
  )

  const pendingLogs = useMemo(
    () => chronologicalLogs.filter((qa) => !qa.promotedToRevisionId),
    [chronologicalLogs]
  )

  // 검토 대상 드롭다운 옵션 (상세설계서 + 개별 다이어그램 + 기타 영역)
  const targetOptions = useMemo(() => {
    const base = ['상세설계서 (HLD+LLD)', '멀티 옵션 비교 & FinOps', '보안 · 컴플라이언스 · ADR']
    const diagramOpts = revision.mermaidDiagrams.map(
      (d, idx) => `다이어그램 #${idx + 1}: ${d.title || `다이어그램 ${idx + 1}`}`
    )
    const all = [...base, ...diagramOpts]
    if (targetContext && !all.includes(targetContext)) {
      return [targetContext, ...all]
    }
    return all
  }, [revision.mermaidDiagrams, targetContext])

  // 리비전이 바뀌면 선택 상태 및 적용 확인 모달 초기화
  useEffect(() => {
    const initialPendingIds = qaLogs
      .filter((qa) => !qa.promotedToRevisionId)
      .map((qa) => qa.id)
    setSelectedQaIds(initialPendingIds)
    prevLogIdsRef.current = new Set(qaLogs.map((qa) => qa.id))
    setShowApplyConfirm(false)
    const recOpt = revision.recommendedOption as ArchStackOption | null
    setApplyFocusOption(recOpt && VALID_STACK_OPTIONS.includes(recOpt) ? recOpt : 'AUTO')
  }, [revision.id, revision.recommendedOption]) // eslint-disable-line react-hooks/exhaustive-deps

  // 새 Q&A가 추가되면 자동으로 반영 선택 목록에 체크하고, 이미 반영 완료된 항목은 선택 해제
  useEffect(() => {
    const prevIds = prevLogIdsRef.current
    const currentPendingSet = new Set(
      qaLogs.filter((qa) => !qa.promotedToRevisionId).map((qa) => qa.id)
    )
    const newlyAddedPending = qaLogs
      .filter((qa) => !qa.promotedToRevisionId && !prevIds.has(qa.id))
      .map((qa) => qa.id)

    setSelectedQaIds((prev) => {
      const stillValid = prev.filter((id) => currentPendingSet.has(id))
      return Array.from(new Set([...stillValid, ...newlyAddedPending]))
    })
    prevLogIdsRef.current = new Set(qaLogs.map((qa) => qa.id))
  }, [qaLogs])

  const selectedPendingLogs = useMemo(
    () => pendingLogs.filter((qa) => selectedQaIds.includes(qa.id)),
    [pendingLogs, selectedQaIds]
  )

  const toggleQaSelection = (qaId: number) => {
    setSelectedQaIds((prev) =>
      prev.includes(qaId) ? prev.filter((id) => id !== qaId) : [...prev, qaId]
    )
  }

  const handleToggleAllPending = () => {
    if (selectedPendingLogs.length === pendingLogs.length) {
      setSelectedQaIds([])
    } else {
      setSelectedQaIds(pendingLogs.map((qa) => qa.id))
    }
  }

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = questionInput.trim()
    if (!trimmed) return
    await onAsk(trimmed, targetContext)
    setQuestionInput('')
  }

  const openApplyConfirmation = () => {
    if (selectedPendingLogs.length === 0) return
    setApplyPrompt(buildApplyInstruction(revision.versionNo, selectedPendingLogs))
    setApplyTitle('')
    setShowApplyConfirm(true)
  }

  const handleConfirmApplyDesign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!applyPrompt.trim() || isDesignRunning) return
    await onApplyDesign({
      parentRevisionId: revision.id,
      triggerType: 'QUESTION',
      focusOption: applyFocusOption,
      title: applyTitle.trim() || null,
      userPrompt: applyPrompt.trim(),
      sourceQaLogIds: selectedPendingLogs.map((qa) => qa.id),
    })
    setShowApplyConfirm(false)
  }

  const isSide = mode === 'side'

  return (
    <div
      className={`bg-white rounded-2xl border border-violet-200 shadow-xs flex flex-col ${
        isSide ? 'xl:sticky xl:top-20 xl:max-h-[calc(100vh-6.5rem)]' : ''
      }`}
    >
      {/* 헤더 */}
      <div className="px-4 py-3 border-b border-violet-100 bg-violet-50/60 rounded-t-2xl flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-violet-950">
            <MessageSquare size={14} className="text-violet-600 shrink-0" />
            <span className="truncate">v{revision.versionNo} 설계 수정 질의응답</span>
            {pendingLogs.length > 0 && (
              <span className="rounded-full bg-violet-600 text-white px-1.5 py-0.5 text-[10px] font-bold">
                미반영 {pendingLogs.length}
              </span>
            )}
          </div>
          <p className="text-[11px] text-violet-700 mt-0.5">
            수정 방향을 먼저 협의한 뒤 <strong>적용 요청</strong>을 누르면 v{nextVersionNo} 설계가 시작됩니다.
          </p>
        </div>
        {isSide && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-violet-600 hover:bg-violet-100 transition-colors cursor-pointer"
            title="질의응답 패널 닫기"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* 대화 목록 */}
      <div className={`p-3.5 space-y-3 overflow-y-auto ${isSide ? 'flex-1 min-h-[240px]' : ''}`}>
        {pendingLogs.length > 0 && (
          <div className="flex items-center justify-between text-[11px] text-gray-500 pb-1 border-b border-gray-100">
            <span>적용 요청에 포함할 수정 논의를 선택하세요</span>
            <button
              type="button"
              onClick={handleToggleAllPending}
              className="font-semibold text-violet-700 hover:underline cursor-pointer"
            >
              {selectedPendingLogs.length === pendingLogs.length ? '전체 해제' : '미반영 전체 선택'}
            </button>
          </div>
        )}

        {chronologicalLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 bg-gray-50/70 p-5 text-center text-xs text-gray-500 space-y-1.5">
            <p className="font-semibold text-gray-700">아직 수정 질의응답 이력이 없습니다.</p>
            <p className="text-[11px] leading-relaxed">
              설계서 본문이나 Mermaid 다이어그램에서 수정이 필요한 부분을 질문해 보세요.
              답변을 검토하며 여러 차례 조율한 뒤 한 번에 설계 반영을 요청할 수 있습니다.
            </p>
          </div>
        ) : (
          chronologicalLogs.map((qa) => {
            const isPromoted = Boolean(qa.promotedToRevisionId)
            const isChecked = selectedQaIds.includes(qa.id)
            return (
              <div
                key={qa.id}
                className={`rounded-xl border p-3 space-y-2 text-xs transition-colors ${
                  isPromoted
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : isChecked
                    ? 'border-violet-300 bg-violet-50/25'
                    : 'border-gray-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    {!isPromoted ? (
                      <button
                        type="button"
                        onClick={() => toggleQaSelection(qa.id)}
                        className="mt-0.5 text-violet-600 hover:text-violet-800 shrink-0 cursor-pointer"
                        title={isChecked ? '적용 대상에서 제외' : '적용 대상에 포함'}
                      >
                        {isChecked ? <CheckSquare size={14} /> : <Square size={14} className="text-gray-400" />}
                      </button>
                    ) : (
                      <CheckCircle2 size={14} className="mt-0.5 text-emerald-600 shrink-0" />
                    )}
                    <div className="font-bold text-gray-900 leading-snug break-words">Q. {qa.question}</div>
                  </div>
                  <span className="text-[10px] text-gray-400 shrink-0">
                    {new Date(qa.createdAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>

                <div className="rounded-lg bg-gray-50 p-2.5 text-gray-800 whitespace-pre-line leading-relaxed">
                  {qa.answer}
                </div>

                {qa.impactSummary && (
                  <div className="rounded-lg bg-indigo-50/70 border border-indigo-100 p-2 text-[11px] text-indigo-900 leading-relaxed">
                    <strong>반영 예상 변경:</strong> {qa.impactSummary}
                  </div>
                )}

                {isPromoted && (
                  <div className="text-right text-[11px] font-bold text-emerald-700">
                    v{versionNoMap.get(qa.promotedToRevisionId!) ?? '?'} 버전에 반영 완료
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* 질문 입력 영역 또는 적용 요청 최종 확인 영역 */}
      <div className="p-3.5 border-t border-gray-200 bg-gray-50/70 rounded-b-2xl space-y-3">
        {showApplyConfirm ? (
          <form onSubmit={(e) => void handleConfirmApplyDesign(e)} className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-violet-900 flex items-center gap-1.5">
                <Sparkles size={13} className="text-violet-600" />
                적용 요청 확인 — v{nextVersionNo} 실제 설계 시작
              </span>
              <button
                type="button"
                onClick={() => setShowApplyConfirm(false)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                <RotateCcw size={11} /> 질의응답으로 돌아가기
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-gray-600 mb-1">집중 아키텍처 옵션</label>
                <select
                  value={applyFocusOption}
                  onChange={(e) => setApplyFocusOption(e.target.value as ArchStackOption)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {VALID_STACK_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {ARCH_STACK_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-600 mb-1">새 버전 제목 (선택)</label>
                <input
                  value={applyTitle}
                  onChange={(e) => setApplyTitle(e.target.value)}
                  placeholder={`비우면 v${nextVersionNo}.0 자동 생성`}
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-600 mb-1">
                실제 설계에 반영할 수정 지시서 (선택 Q&A {selectedPendingLogs.length}건 종합 · 편집 가능)
              </label>
              <textarea
                rows={5}
                required
                value={applyPrompt}
                onChange={(e) => setApplyPrompt(e.target.value)}
                className="w-full rounded-lg border border-violet-300 bg-white p-2.5 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-violet-200"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowApplyConfirm(false)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={isDesignRunning || !applyPrompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles size={13} />
                {isDesignRunning ? '설계 파이프라인 실행 중...' : `실제 설계 시작 (v${nextVersionNo} 생성)`}
              </button>
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={(e) => void handleSubmitQuestion(e)} className="space-y-2">
              <div className="flex items-center gap-2">
                <label className="text-[11px] font-bold text-gray-600 shrink-0">검토 대상</label>
                <select
                  value={targetContext}
                  onChange={(e) => onTargetContextChange(e.target.value)}
                  className="flex-1 rounded-lg border border-gray-300 bg-white px-2 py-1 text-[11px] font-medium text-gray-700"
                >
                  {targetOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <textarea
                  rows={2}
                  required
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      if (questionInput.trim() && !isAsking) {
                        void onAsk(questionInput.trim(), targetContext).then(() => setQuestionInput(''))
                      }
                    }
                  }}
                  placeholder="예: 시스템 구성도에서 AI Gateway 앞단에 WAF를 추가하고, 벡터DB를 Qdrant로 바꾸면 망분리·비용 영향이 어떻게 되나요? (Enter 전송)"
                  className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-violet-200"
                />
                <button
                  type="submit"
                  disabled={isAsking || !questionInput.trim()}
                  className="self-end inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 shrink-0 cursor-pointer"
                >
                  <Send size={13} />
                  {isAsking ? '답변 중...' : '질문'}
                </button>
              </div>
            </form>

            {/* 적용 요청 진입 바 */}
            <div className="pt-2 border-t border-gray-200 flex items-center justify-between gap-2">
              <span className="text-[11px] text-gray-600">
                선택된 수정 합의 <strong className="text-violet-700">{selectedPendingLogs.length}건</strong>
              </span>
              <button
                type="button"
                disabled={selectedPendingLogs.length === 0 || isDesignRunning}
                onClick={openApplyConfirmation}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>수정사항 적용 요청</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
