import { Sparkles, GitCompare, X } from 'lucide-react'
import {
  ARCH_STACK_LABELS,
  ARCH_TRIGGER_LABELS,
  ArchStackOption,
  ArchTriggerType,
  ArchitectureRevision,
  RevisionCompareResult,
} from '../../types/fde'

interface GenerateModalProps {
  isOpen: boolean
  revisions: ArchitectureRevision[]
  triggerType: ArchTriggerType
  focusOption: ArchStackOption
  parentRevisionId: number | null
  customTitle: string
  userPrompt: string
  isRunning: boolean
  isSubmitting: boolean
  onTriggerTypeChange: (v: ArchTriggerType) => void
  onFocusOptionChange: (v: ArchStackOption) => void
  onParentRevisionIdChange: (v: number | null) => void
  onCustomTitleChange: (v: string) => void
  onUserPromptChange: (v: string) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

/**
 * 신규 아키텍처 상세설계(초기 v1 / 현황 반영 / 분기) 생성 모달.
 */
export function GenerateDesignModal({
  isOpen,
  revisions,
  triggerType,
  focusOption,
  parentRevisionId,
  customTitle,
  userPrompt,
  isRunning,
  isSubmitting,
  onTriggerTypeChange,
  onFocusOptionChange,
  onParentRevisionIdChange,
  onCustomTitleChange,
  onUserPromptChange,
  onClose,
  onSubmit,
}: GenerateModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-gray-200 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-violet-600" />
            <h3 className="text-sm font-extrabold text-gray-900">
              {revisions.length === 0 ? '초기 상세설계(v1) 생성' : `새 아키텍처 버전(v${revisions.length + 1}) 생성`}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
            aria-label="닫기"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-gray-600 mb-1">생성 유형</label>
              <select
                value={triggerType}
                onChange={(e) => onTriggerTypeChange(e.target.value as ArchTriggerType)}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
              >
                {(Object.keys(ARCH_TRIGGER_LABELS) as ArchTriggerType[]).map((key) => (
                  <option key={key} value={key}>
                    {ARCH_TRIGGER_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-600 mb-1">집중 검토 옵션</label>
              <select
                value={focusOption}
                onChange={(e) => onFocusOptionChange(e.target.value as ArchStackOption)}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
              >
                {(Object.keys(ARCH_STACK_LABELS) as ArchStackOption[]).map((opt) => (
                  <option key={opt} value={opt}>
                    {ARCH_STACK_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-gray-600 mb-1">기준 버전</label>
              <select
                value={parentRevisionId ?? ''}
                onChange={(e) => onParentRevisionIdChange(e.target.value ? Number(e.target.value) : null)}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
              >
                <option value="">최신 버전 자동 기준</option>
                {revisions.map((r) => (
                  <option key={r.id} value={r.id}>
                    v{r.versionNo} · {r.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-600 mb-1">버전 제목 (선택)</label>
            <input
              value={customTitle}
              onChange={(e) => onCustomTitleChange(e.target.value)}
              placeholder="비우면 AI가 추천 제목으로 자동 명명합니다"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-600 mb-1">
              고객 현황 · 질문 · 제약 조건
            </label>
            <textarea
              rows={4}
              value={userPrompt}
              onChange={(e) => onUserPromptChange(e.target.value)}
              placeholder="예: 금융 망분리 환경에서 GCP + 오픈소스(LangGraph/LiteLLM) 하이브리드 조합으로 월 비용 1,500만원 이내 상세설계를 요청함."
              className="w-full rounded-xl border border-gray-300 p-3 text-xs leading-relaxed focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
            <span className="text-[11px] text-gray-500">
              1·2단계 미팅·프로세스·유스케이스·요구사항이 자동 반영됩니다.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={isRunning || isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles size={13} />
                {isRunning ? '실행 중...' : '설계 시작'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

interface CompareModalProps {
  isOpen: boolean
  revisions: ArchitectureRevision[]
  baseId: number | null
  targetId: number | null
  compareResult?: RevisionCompareResult
  onBaseIdChange: (id: number) => void
  onTargetIdChange: (id: number) => void
  onClose: () => void
}

/**
 * 두 아키텍처 버전 간 추천 옵션·상세설계서 Diff 비교 모달.
 */
export function CompareRevisionsModal({
  isOpen,
  revisions,
  baseId,
  targetId,
  compareResult,
  onBaseIdChange,
  onTargetIdChange,
  onClose,
}: CompareModalProps) {
  if (!isOpen || revisions.length < 2) return null

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[85vh] bg-white rounded-2xl border border-gray-200 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitCompare size={16} className="text-indigo-600" />
            <h3 className="text-sm font-extrabold text-gray-900">버전 비교 (Diff)</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={baseId ?? ''}
              onChange={(e) => onBaseIdChange(Number(e.target.value))}
              className="rounded-lg border border-gray-300 px-2.5 py-1.5 bg-white"
            >
              {revisions.map((r) => (
                <option key={r.id} value={r.id}>
                  기준: v{r.versionNo} ({r.recommendedOption})
                </option>
              ))}
            </select>
            <span className="text-gray-400 font-bold">→</span>
            <select
              value={targetId ?? ''}
              onChange={(e) => onTargetIdChange(Number(e.target.value))}
              className="rounded-lg border border-gray-300 px-2.5 py-1.5 bg-white"
            >
              {revisions.map((r) => (
                <option key={r.id} value={r.id}>
                  대상: v{r.versionNo} ({r.recommendedOption})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
              aria-label="닫기"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {baseId === targetId ? (
            <div className="text-center text-gray-500 py-8">서로 다른 두 버전을 선택해 주세요.</div>
          ) : !compareResult ? (
            <div className="text-center text-gray-400 py-8">비교 결과를 불러오는 중...</div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 space-y-1">
                  <div className="font-bold text-gray-900">
                    v{compareResult.baseRevision.versionNo} · {compareResult.baseRevision.title}
                  </div>
                  <div className="text-gray-600">
                    추천 옵션:{' '}
                    <strong>
                      {ARCH_STACK_LABELS[compareResult.baseRevision.recommendedOption ?? ''] ??
                        compareResult.baseRevision.recommendedOption}
                    </strong>
                  </div>
                </div>
                <div className="rounded-xl bg-indigo-50/50 border border-indigo-200 p-3.5 space-y-1">
                  <div className="font-bold text-indigo-950">
                    v{compareResult.targetRevision.versionNo} · {compareResult.targetRevision.title}
                  </div>
                  <div className="text-indigo-800">
                    추천 옵션:{' '}
                    <strong>
                      {ARCH_STACK_LABELS[compareResult.targetRevision.recommendedOption ?? ''] ??
                        compareResult.targetRevision.recommendedOption}
                    </strong>
                    {compareResult.recommendedOptionChanged && (
                      <span className="ml-2 rounded bg-amber-200 text-amber-900 px-1.5 py-0.5 text-[10px] font-bold">
                        옵션 전환됨
                      </span>
                    )}
                  </div>
                  {compareResult.targetRevision.changeSummary && (
                    <div className="text-indigo-700 pt-0.5">변경 요약: {compareResult.targetRevision.changeSummary}</div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1.5">
                  <div className="font-bold text-emerald-800">
                    + 추가된 주요 설계 라인 ({compareResult.addedLinesSummary.length})
                  </div>
                  {compareResult.addedLinesSummary.length === 0 ? (
                    <div className="text-gray-400">추가된 라인 없음</div>
                  ) : (
                    <ul className="space-y-1 text-emerald-900 font-mono text-[11px]">
                      {compareResult.addedLinesSummary.map((line, idx) => (
                        <li key={idx}>+ {line}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-1.5">
                  <div className="font-bold text-rose-800">
                    - 제거된 주요 설계 라인 ({compareResult.removedLinesSummary.length})
                  </div>
                  {compareResult.removedLinesSummary.length === 0 ? (
                    <div className="text-gray-400">제거된 라인 없음</div>
                  ) : (
                    <ul className="space-y-1 text-rose-900 font-mono text-[11px]">
                      {compareResult.removedLinesSummary.map((line, idx) => (
                        <li key={idx}>- {line}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
