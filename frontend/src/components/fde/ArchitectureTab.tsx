import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Cpu,
  Sparkles,
  GitBranch,
  GitCompare,
  History,
  MessageSquare,
  ShieldCheck,
  FileText,
  Network,
  Layers,
  AlertTriangle,
  StopCircle,
  BookmarkPlus,
  Plus,
  Trash2,
  Download,
  PanelRightOpen,
  PanelRightClose,
} from 'lucide-react'
import {
  useAdrs,
  useArchitectureQaLogs,
  useArchitectureRevisions,
  useAskArchitectureQuestion,
  useCancelAgenticDesign,
  useCompareRevisions,
  useCreateAdr,
  useDeleteAdr,
  useDesignJobStatus,
  usePromoteRevisionToPattern,
  useStartAgenticDesign,
  useUpdateRevisionStatus,
} from '../../hooks/useFdeArchitecture'
import {
  ARCH_STACK_LABELS,
  ARCH_STATUS_COLORS,
  ARCH_STATUS_LABELS,
  ARCH_TRIGGER_LABELS,
  ArchRevisionStatus,
  ArchStackOption,
  ArchTriggerType,
  ArchitectureRevision,
  GenerateRevisionPayload,
} from '../../types/fde'
import MermaidDiagram from '../common/MermaidDiagram'
import ArchitectureQaPanel from './ArchitectureQaPanel'
import { exportEngagementReport } from '../../utils/reportExport'
import { useToastStore } from '../../store/toastStore'

interface Props {
  engagementId: number
}

export default function ArchitectureTab({ engagementId }: Props) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  const { data: revisions = [] } = useArchitectureRevisions(engagementId)
  const { data: jobStatus } = useDesignJobStatus(engagementId)
  const { data: adrs = [] } = useAdrs(engagementId)

  const startDesign = useStartAgenticDesign(engagementId)
  const cancelDesign = useCancelAgenticDesign(engagementId)
  const updateStatus = useUpdateRevisionStatus(engagementId)
  const askQuestion = useAskArchitectureQuestion(engagementId)
  const promotePattern = usePromoteRevisionToPattern(engagementId)
  const createAdr = useCreateAdr(engagementId)
  const deleteAdr = useDeleteAdr(engagementId)

  const [selectedRevisionId, setSelectedRevisionId] = useState<number | null>(null)
  const selectedRevision: ArchitectureRevision | undefined =
    revisions.find((r) => r.id === selectedRevisionId) ?? revisions[0]

  const [detailTab, setDetailTab] = useState<'options' | 'design' | 'diagrams' | 'qa' | 'governance'>('options')

  // Agentic 신규 버전 생성 폼
  const [showGenerator, setShowGenerator] = useState(false)
  const [triggerType, setTriggerType] = useState<ArchTriggerType>('INITIAL')
  const [focusOption, setFocusOption] = useState<ArchStackOption>('AUTO')
  const [parentRevisionId, setParentRevisionId] = useState<number | null>(null)
  const [customTitle, setCustomTitle] = useState('')
  const [userPrompt, setUserPrompt] = useState('')

  // Diff 비교 모드
  const [compareMode, setCompareMode] = useState(false)
  const [compareBaseId, setCompareBaseId] = useState<number | null>(null)
  const [compareTargetId, setCompareTargetId] = useState<number | null>(null)
  const { data: compareResult } = useCompareRevisions(
    engagementId,
    compareMode ? compareBaseId : null,
    compareMode ? compareTargetId : null
  )

  // Q&A 사이드 패널 & 검토 대상 컨텍스트
  const { data: qaLogs = [] } = useArchitectureQaLogs(engagementId, selectedRevision?.id ?? null)
  const [showQaSidePanel, setShowQaSidePanel] = useState(false)
  const [qaTargetContext, setQaTargetContext] = useState('상세설계서 (HLD+LLD)')
  const pendingQaCount = qaLogs.filter((qa) => !qa.promotedToRevisionId).length

  // ADR 수동 추가
  const [showAdrForm, setShowAdrForm] = useState(false)
  const [adrForm, setAdrForm] = useState({
    title: '',
    context: '',
    optionsConsidered: '',
    decision: '',
    consequences: '',
  })

  // 백그라운드 잡 완료 시 리비전 목록·ADR 자동 갱신 및 새 버전 자동 선택
  const prevJobStatusRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    const prev = prevJobStatusRef.current
    const curr = jobStatus?.status
    if ((prev === 'RUNNING' || prev === 'CANCELLING') && curr === 'COMPLETED') {
      void qc.invalidateQueries({ queryKey: ['fde-arch-revisions', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-arch-adrs', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-arch-qa', engagementId] })
      if (jobStatus?.resultRevisionId) {
        setSelectedRevisionId(jobStatus.resultRevisionId)
      }
      setShowGenerator(false)
      setUserPrompt('')
      setCustomTitle('')
    }
    prevJobStatusRef.current = curr
  }, [jobStatus?.status, jobStatus?.resultRevisionId, engagementId, qc])

  // 최초 리비전이 없으면 생성 패널을 열어둠
  useEffect(() => {
    if (revisions.length === 0) {
      setShowGenerator(true)
      setTriggerType('INITIAL')
    } else if (triggerType === 'INITIAL') {
      setTriggerType('CONTEXT_UPDATE')
    }
  }, [revisions.length]) // eslint-disable-line react-hooks/exhaustive-deps

  const isRunning = jobStatus?.status === 'RUNNING' || jobStatus?.status === 'CANCELLING'

  const handleRunAgentic = async (e: React.FormEvent) => {
    e.preventDefault()
    await startDesign.mutateAsync({
      parentRevisionId,
      triggerType,
      focusOption,
      title: customTitle.trim() || null,
      userPrompt: userPrompt.trim() || null,
    })
  }

  const handleBranchFrom = (rev: ArchitectureRevision) => {
    setParentRevisionId(rev.id)
    setTriggerType('BRANCH')
    setShowGenerator(true)
    setUserPrompt(`[v${rev.versionNo} 기준 분기] `)
  }

  const handleAskQa = async (question: string, targetContext: string) => {
    if (!selectedRevision || !question.trim()) return
    return askQuestion.mutateAsync({
      revisionId: selectedRevision.id,
      question: question.trim(),
      targetContext,
    })
  }

  const handleApplyQaDesign = async (payload: GenerateRevisionPayload) => {
    await startDesign.mutateAsync(payload)
  }

  const openQaForTarget = (target: string) => {
    setQaTargetContext(target)
    if (detailTab === 'qa') {
      return
    }
    setShowQaSidePanel(true)
  }

  const handleSelectDetailTab = (tab: 'options' | 'design' | 'diagrams' | 'qa' | 'governance') => {
    setDetailTab(tab)
    if (tab === 'design') {
      setQaTargetContext('상세설계서 (HLD+LLD)')
    } else if (tab === 'diagrams' && selectedRevision?.mermaidDiagrams[0]) {
      const first = selectedRevision.mermaidDiagrams[0]
      setQaTargetContext(`다이어그램 #1: ${first.title || '다이어그램 1'}`)
    } else if (tab === 'options') {
      setQaTargetContext('멀티 옵션 비교 & FinOps')
    } else if (tab === 'governance') {
      setQaTargetContext('보안 · 컴플라이언스 · ADR')
    }
  }

  const handleAddAdr = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!adrForm.title.trim()) return
    await createAdr.mutateAsync({
      revisionId: selectedRevision?.id ?? null,
      status: 'ACCEPTED',
      ...adrForm,
    })
    setAdrForm({ title: '', context: '', optionsConsidered: '', decision: '', consequences: '' })
    setShowAdrForm(false)
  }

  const openCompareMode = () => {
    if (revisions.length < 2) return
    setCompareTargetId(revisions[0].id)
    setCompareBaseId(revisions[1].id)
    setCompareMode((v) => !v)
  }

  const versionNoMap = new Map(revisions.map((r) => [r.id, r.versionNo]))

  return (
    <div className="space-y-5">
      {/* 상단 액션 바 */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-violet-100 p-2 text-violet-700">
            <Cpu size={18} />
          </div>
          <div>
            <div className="text-sm font-extrabold text-gray-900">
              Agentic 아키텍처 상세설계 & 불변 버전관리
            </div>
            <div className="text-xs text-gray-500">
              OSS 최적 조합 · AWS/Azure/GCP 네이티브 · GCP+OSS 하이브리드 다중 비교 → HLD+LLD 상세설계서 · 크리틱 검증
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {revisions.length >= 2 && (
            <button
              type="button"
              onClick={openCompareMode}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-colors ${
                compareMode
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <GitCompare size={14} />
              {compareMode ? '비교 모드 닫기' : '버전 비교 (Diff)'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGenerator((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700 shadow-xs"
          >
            <Sparkles size={14} />
            {revisions.length === 0 ? '초기 상세설계(v1) 생성' : '현황·질문 반영 새 버전 생성'}
          </button>
        </div>
      </div>

      {/* 실시간 Agentic 실행 진행 상태 스테퍼 */}
      {isRunning && jobStatus && (
        <div className="rounded-2xl border border-violet-300 bg-violet-50/70 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
              <Sparkles size={15} className="animate-pulse text-violet-600" />
              <span>{jobStatus.message || 'Agentic 아키텍처 상세설계 실행 중...'}</span>
            </div>
            <button
              type="button"
              onClick={() => void cancelDesign.mutateAsync()}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
            >
              <StopCircle size={13} /> 취소
            </button>
          </div>
          <div className="w-full h-2 rounded-full bg-violet-200 overflow-hidden">
            <div
              className="h-full bg-violet-600 transition-all duration-500"
              style={{ width: `${Math.max(8, jobStatus.progressPercent)}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-violet-800 font-medium">
            <span>1. 멀티 옵션 탐색</span>
            <span>2. HLD+LLD 집필</span>
            <span>3. 크리틱 검증/보완</span>
            <span>4. 버전 스냅샷 저장 ({jobStatus.progressPercent}%)</span>
          </div>
        </div>
      )}

      {jobStatus?.status === 'FAILED' && jobStatus.message && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
          <AlertTriangle size={15} className="shrink-0" />
          <span>최근 Agentic 설계 실패: {jobStatus.message}</span>
        </div>
      )}

      {/* Agentic 신규 버전 생성 폼 (현황·질문 입력) */}
      {showGenerator && (
        <form onSubmit={handleRunAgentic} className="bg-white rounded-2xl border-2 border-violet-200 p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-violet-950 flex items-center gap-1.5">
              <Sparkles size={15} className="text-violet-600" />
              새 아키텍처 버전(v{revisions.length + 1}) Agentic 상세설계 요청
            </h3>
            {revisions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowGenerator(false)}
                className="text-xs text-gray-500 hover:text-gray-800"
              >
                접기
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">트리거 유형</label>
              <select
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value as ArchTriggerType)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                {(Object.keys(ARCH_TRIGGER_LABELS) as ArchTriggerType[]).map((k) => (
                  <option key={k} value={k}>{ARCH_TRIGGER_LABELS[k]}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">집중 검토 솔루션 조합</label>
              <select
                value={focusOption}
                onChange={(e) => setFocusOption(e.target.value as ArchStackOption)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                {(['AUTO', 'OSS_OPTIMAL', 'GCP_OSS_HYBRID', 'AWS_NATIVE', 'AZURE_NATIVE', 'GCP_NATIVE'] as ArchStackOption[]).map((opt) => (
                  <option key={opt} value={opt}>{ARCH_STACK_LABELS[opt]}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">기준 부모 버전 (계보/분기)</label>
              <select
                value={parentRevisionId ?? ''}
                onChange={(e) => setParentRevisionId(e.target.value ? Number(e.target.value) : null)}
                className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="">
                  {revisions.length > 0 ? `최신 버전 (v${revisions[0].versionNo}) 자동 계승` : '없음 (최초 v1 생성)'}
                </option>
                {revisions.map((r) => (
                  <option key={r.id} value={r.id}>
                    v{r.versionNo} — {r.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">버전 제목 (선택 — 비우면 AI가 자동 명명)</label>
            <input
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="예: v2.0 물리 망분리 제약 및 GCP+오픈소스 하이브리드 전환안"
              className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              제시할 고객 현황 · 질문 · 제약 조건 (이력에 영구 기록됨)
            </label>
            <textarea
              rows={4}
              value={userPrompt}
              onChange={(e) => setUserPrompt(e.target.value)}
              placeholder="예: 고객사가 AWS 단일 종속을 우려하고 있으며, 기존 BigQuery 데이터와 연동 가능한 GCP + 오픈소스(LangGraph/LiteLLM) 하이브리드 조합으로 월 비용 1,500만원 이내 상세설계를 요청함. 금융 망분리 PII 마스킹 필수."
              className="w-full rounded-xl border border-gray-300 p-3 text-xs focus:border-violet-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-gray-500">
              * 1단계 미팅·이해관계자, 2단계 As-Is 프로세스·선택 유스케이스·요구사항이 자동 반영됩니다.
            </span>
            <button
              type="submit"
              disabled={isRunning || startDesign.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-5 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50"
            >
              <Sparkles size={14} />
              {isRunning ? '실행 중...' : 'Agentic 상세설계 시작'}
            </button>
          </div>
        </form>
      )}

      {/* 버전 Diff 비교 모드 */}
      {compareMode && revisions.length >= 2 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-gray-900 flex items-center gap-1.5">
              <GitCompare size={16} className="text-indigo-600" /> 아키텍처 버전 간 비교 (Diff)
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={compareBaseId ?? ''}
                onChange={(e) => setCompareBaseId(Number(e.target.value))}
                className="rounded-lg border border-gray-300 px-2.5 py-1.5 bg-white"
              >
                {revisions.map((r) => (
                  <option key={r.id} value={r.id}>기준: v{r.versionNo} ({r.recommendedOption})</option>
                ))}
              </select>
              <span className="text-gray-400 font-bold">→</span>
              <select
                value={compareTargetId ?? ''}
                onChange={(e) => setCompareTargetId(Number(e.target.value))}
                className="rounded-lg border border-gray-300 px-2.5 py-1.5 bg-white"
              >
                {revisions.map((r) => (
                  <option key={r.id} value={r.id}>대상: v{r.versionNo} ({r.recommendedOption})</option>
                ))}
              </select>
            </div>
          </div>

          {compareResult && (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 space-y-1">
                  <div className="font-bold text-gray-900">
                    v{compareResult.baseRevision.versionNo} · {compareResult.baseRevision.title}
                  </div>
                  <div className="text-gray-600">
                    추천 옵션: <strong>{ARCH_STACK_LABELS[compareResult.baseRevision.recommendedOption ?? ''] ?? compareResult.baseRevision.recommendedOption}</strong>
                  </div>
                  {compareResult.baseRevision.userPrompt && (
                    <div className="text-gray-500 pt-1">입력 현황/질문: {compareResult.baseRevision.userPrompt}</div>
                  )}
                </div>
                <div className="rounded-xl bg-indigo-50/50 border border-indigo-200 p-3.5 space-y-1">
                  <div className="font-bold text-indigo-950">
                    v{compareResult.targetRevision.versionNo} · {compareResult.targetRevision.title}
                  </div>
                  <div className="text-indigo-800">
                    추천 옵션: <strong>{ARCH_STACK_LABELS[compareResult.targetRevision.recommendedOption ?? ''] ?? compareResult.targetRevision.recommendedOption}</strong>
                    {compareResult.recommendedOptionChanged && (
                      <span className="ml-2 rounded bg-amber-200 text-amber-900 px-1.5 py-0.5 text-[10px] font-bold">옵션 전환됨</span>
                    )}
                  </div>
                  {compareResult.targetRevision.changeSummary && (
                    <div className="text-indigo-700 pt-1">변경 요약: {compareResult.targetRevision.changeSummary}</div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                  <div className="font-bold text-emerald-900 mb-2">추가·변경된 주요 설계 내용 ({compareResult.addedLinesSummary.length})</div>
                  <ul className="space-y-1 text-emerald-900 max-h-60 overflow-y-auto">
                    {compareResult.addedLinesSummary.map((line, i) => (
                      <li key={i} className="font-mono text-[11px] bg-white/80 rounded px-2 py-1">+ {line}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5">
                  <div className="font-bold text-rose-900 mb-2">제거·대체된 이전 설계 내용 ({compareResult.removedLinesSummary.length})</div>
                  <ul className="space-y-1 text-rose-900 max-h-60 overflow-y-auto">
                    {compareResult.removedLinesSummary.map((line, i) => (
                      <li key={i} className="font-mono text-[11px] bg-white/80 rounded px-2 py-1">- {line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 메인 레이아웃: 좌측 불변 버전 타임라인 + 우측 선택 버전 상세 */}
      {revisions.length > 0 && selectedRevision && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 좌측 버전 이력 타임라인 */}
          <div className="lg:col-span-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1">
                <History size={13} /> 버전 이력 ({revisions.length})
              </span>
            </div>

            <div className="space-y-2">
              {revisions.map((r) => {
                const active = selectedRevision.id === r.id
                const parentVer = r.parentRevisionId ? versionNoMap.get(r.parentRevisionId) : null
                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedRevisionId(r.id)}
                    className={`rounded-xl border p-3.5 cursor-pointer transition-all space-y-1.5 ${
                      active
                        ? 'border-violet-500 bg-violet-50/50 shadow-xs'
                        : 'border-gray-200 bg-white hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-extrabold text-violet-700">v{r.versionNo}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ARCH_STATUS_COLORS[r.status]}`}>
                          {ARCH_STATUS_LABELS[r.status]}
                        </span>
                      </div>
                      <span className="text-[10px] text-gray-400">
                        {new Date(r.createdAt).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>

                    <div className="text-xs font-bold text-gray-900 line-clamp-2">{r.title}</div>

                    <div className="flex flex-wrap items-center gap-1 text-[10px]">
                      <span className="rounded bg-slate-100 text-slate-700 px-1.5 py-0.5 font-semibold">
                        {ARCH_STACK_LABELS[r.recommendedOption ?? ''] ?? r.recommendedOption}
                      </span>
                      <span className="rounded bg-blue-50 text-blue-700 px-1.5 py-0.5 font-semibold">
                        {ARCH_TRIGGER_LABELS[r.triggerType] ?? r.triggerType}
                      </span>
                      {parentVer && (
                        <span className="text-gray-400">from v{parentVer}</span>
                      )}
                    </div>

                    {r.changeSummary && (
                      <p className="text-[11px] text-gray-500 line-clamp-2 leading-snug">{r.changeSummary}</p>
                    )}

                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleBranchFrom(r)
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 hover:underline"
                      >
                        <GitBranch size={11} /> 이 버전에서 분기
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* 우측 선택 버전 상세 영역 */}
          <div className="lg:col-span-9 space-y-4">
            {/* 버전 헤더 */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold bg-violet-100 text-violet-800 px-2 py-0.5 rounded">
                      v{selectedRevision.versionNo}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${ARCH_STATUS_COLORS[selectedRevision.status]}`}>
                      {ARCH_STATUS_LABELS[selectedRevision.status]}
                    </span>
                    <span className="rounded-md bg-indigo-50 text-indigo-800 px-2 py-0.5 text-[11px] font-bold">
                      추천: {ARCH_STACK_LABELS[selectedRevision.recommendedOption ?? ''] ?? selectedRevision.recommendedOption}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-gray-900">{selectedRevision.title}</h3>
                  {selectedRevision.changeSummary && (
                    <p className="text-xs text-indigo-700 font-medium">변경 요약: {selectedRevision.changeSummary}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={selectedRevision.status}
                    onChange={(e) =>
                      void updateStatus.mutateAsync({
                        revisionId: selectedRevision.id,
                        status: e.target.value as ArchRevisionStatus,
                      })
                    }
                    className="rounded-xl border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700"
                  >
                    {(Object.keys(ARCH_STATUS_LABELS) as ArchRevisionStatus[]).map((st) => (
                      <option key={st} value={st}>상태: {ARCH_STATUS_LABELS[st]}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      void exportEngagementReport(engagementId, 'md', selectedRevision.id)
                        .then(() => showToast(`v${selectedRevision.versionNo} 상세설계서를 다운로드했습니다.`, 'success'))
                        .catch(() => showToast('상세설계서 내보내기에 실패했습니다.', 'error'))
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    title="이 버전 상세설계서 Markdown 다운로드"
                  >
                    <Download size={13} /> v{selectedRevision.versionNo} 내보내기
                  </button>
                  <button
                    type="button"
                    disabled={promotePattern.isPending}
                    onClick={() => void promotePattern.mutateAsync(selectedRevision.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    <BookmarkPlus size={13} /> 패턴 승격
                  </button>
                </div>
              </div>

              {selectedRevision.userPrompt && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-950">
                  <span className="font-bold">이 버전을 생성한 현황·질문: </span>
                  <span className="whitespace-pre-line">{selectedRevision.userPrompt}</span>
                </div>
              )}

              {/* 상세 뷰 서브탭 + 수정 질의응답 사이드 패널 토글 */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'options', label: '옵션 비교 & FinOps', icon: Layers },
                      { id: 'design', label: '상세설계서 (HLD+LLD)', icon: FileText },
                      { id: 'diagrams', label: `다이어그램 (${selectedRevision.mermaidDiagrams.length})`, icon: Network },
                      { id: 'qa', label: `수정 질의응답 (${qaLogs.length})`, icon: MessageSquare },
                      { id: 'governance', label: '크리틱 · ADR · 보안점검', icon: ShieldCheck },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleSelectDetailTab(id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        detailTab === id
                          ? 'bg-violet-600 text-white'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <Icon size={13} />
                      {label}
                    </button>
                  ))}
                </div>

                {detailTab !== 'qa' && (
                  <button
                    type="button"
                    onClick={() => setShowQaSidePanel((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      showQaSidePanel
                        ? 'border-violet-300 bg-violet-50 text-violet-800'
                        : 'border-gray-200 bg-white text-gray-700 hover:bg-violet-50 hover:border-violet-200 hover:text-violet-800'
                    }`}
                  >
                    {showQaSidePanel ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
                    <span>{showQaSidePanel ? '수정 Q&A 패널 닫기' : '보면서 수정 질의응답'}</span>
                    {pendingQaCount > 0 && (
                      <span className="rounded-full bg-violet-600 text-white px-1.5 py-0.5 text-[10px] leading-none">
                        {pendingQaCount}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className={showQaSidePanel && detailTab !== 'qa' ? 'grid grid-cols-1 xl:grid-cols-12 gap-4 items-start' : 'space-y-4'}>
              <div className={showQaSidePanel && detailTab !== 'qa' ? 'xl:col-span-7 space-y-4 min-w-0' : 'space-y-4'}>

            {/* 서브탭 1: 멀티 옵션 비교 매트릭스 & FinOps */}
            {detailTab === 'options' && (
              <div className="space-y-4">
                {selectedRevision.executiveSummary && (
                  <div className="bg-white rounded-2xl border border-gray-200 p-5">
                    <h4 className="text-xs font-bold text-gray-500 uppercase mb-1.5">경영진 요약 및 추천 근거</h4>
                    <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">
                      {selectedRevision.executiveSummary}
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {selectedRevision.optionMatrix.map((opt, idx) => {
                    const isRec = opt.recommended || opt.optionCode === selectedRevision.recommendedOption
                    return (
                      <div
                        key={idx}
                        className={`bg-white rounded-2xl border p-4 space-y-2.5 ${
                          isRec ? 'border-violet-400 ring-2 ring-violet-100' : 'border-gray-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              {isRec && (
                                <span className="rounded-full bg-violet-600 text-white px-2 py-0.5 text-[10px] font-bold">
                                  최적 추천
                                </span>
                              )}
                              <span className="text-[11px] font-mono text-gray-500">{opt.optionCode}</span>
                            </div>
                            <h5 className="font-bold text-gray-900 text-sm mt-1">{opt.optionName}</h5>
                          </div>
                          {opt.fitScore !== undefined && (
                            <div className="text-right shrink-0">
                              <div className="text-lg font-extrabold text-violet-700">{opt.fitScore}</div>
                              <div className="text-[10px] text-gray-400">적합도</div>
                            </div>
                          )}
                        </div>

                        {opt.coreStack && opt.coreStack.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {opt.coreStack.map((st, sIdx) => (
                              <span key={sIdx} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                                {st}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-gray-50 rounded-xl p-2.5">
                          <div><span className="text-gray-400">예상 비용:</span> <strong className="text-gray-800">{opt.estimatedMonthlyCost || '-'}</strong></div>
                          <div><span className="text-gray-400">구축 기간:</span> <strong className="text-gray-800">{opt.buildDuration || '-'}</strong></div>
                          <div><span className="text-gray-400">벤더 락인:</span> <strong className="text-gray-800">{opt.vendorLockIn || '-'}</strong></div>
                          <div><span className="text-gray-400">운영 난이도:</span> <strong className="text-gray-800">{opt.opsComplexity || '-'}</strong></div>
                        </div>

                        <div className="text-xs space-y-1">
                          {opt.securityCompliance && (
                            <div className="text-indigo-800"><strong>보안/망분리:</strong> {opt.securityCompliance}</div>
                          )}
                          {opt.pros && <div className="text-emerald-800"><strong>장점:</strong> {opt.pros}</div>}
                          {opt.cons && <div className="text-rose-800"><strong>고려사항:</strong> {opt.cons}</div>}
                        </div>
                      </div>
                    )
                  })}
                </div>

                {/* FinOps 비용 추정 */}
                {selectedRevision.finops && Object.keys(selectedRevision.finops).length > 0 && (
                  <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-2.5 text-xs">
                    <h4 className="text-sm font-bold text-gray-900">FinOps 월간 비용 추정 및 사이징 가정</h4>
                    {Boolean(selectedRevision.finops.sizingAssumption) && (
                      <p className="text-gray-600">{String(selectedRevision.finops.sizingAssumption)}</p>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      <div className="rounded-xl bg-gray-50 p-3">
                        <div className="text-gray-500">인프라</div>
                        <div className="font-bold text-gray-900 mt-0.5">{String(selectedRevision.finops.monthlyInfraCost ?? '-')}</div>
                      </div>
                      <div className="rounded-xl bg-gray-50 p-3">
                        <div className="text-gray-500">AI 토큰</div>
                        <div className="font-bold text-gray-900 mt-0.5">{String(selectedRevision.finops.monthlyTokenCost ?? '-')}</div>
                      </div>
                      <div className="rounded-xl bg-gray-50 p-3">
                        <div className="text-gray-500">운영/관측</div>
                        <div className="font-bold text-gray-900 mt-0.5">{String(selectedRevision.finops.monthlyOpsCost ?? '-')}</div>
                      </div>
                      <div className="rounded-xl bg-violet-50 p-3 border border-violet-200">
                        <div className="text-violet-700 font-semibold">총 월간 추정</div>
                        <div className="font-extrabold text-violet-900 mt-0.5">{String(selectedRevision.finops.totalEstimatedMonthly ?? '-')}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 서브탭 2: 상세설계서 (HLD+LLD) */}
            {detailTab === 'design' && (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-100">
                  <span className="text-xs font-bold text-gray-700">
                    v{selectedRevision.versionNo} HLD + LLD 상세설계서 전문
                  </span>
                  <button
                    type="button"
                    onClick={() => openQaForTarget('상세설계서 (HLD+LLD)')}
                    className="inline-flex items-center gap-1 rounded-lg bg-violet-50 border border-violet-200 px-2.5 py-1 text-[11px] font-bold text-violet-800 hover:bg-violet-100 cursor-pointer"
                  >
                    <MessageSquare size={12} /> 설계서 수정 질의응답 열기
                  </button>
                </div>
                <div className="prose prose-sm max-w-none whitespace-pre-wrap text-gray-800 leading-relaxed font-sans text-[13px]">
                  {selectedRevision.detailedDesignMd || '상세설계서 본문이 비어 있습니다.'}
                </div>
              </div>
            )}

            {/* 서브탭 3: Mermaid 다이어그램 */}
            {detailTab === 'diagrams' && (
              <div className="space-y-4">
                {selectedRevision.mermaidDiagrams.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-gray-400">
                    생성된 다이어그램이 없습니다.
                  </div>
                ) : (
                  selectedRevision.mermaidDiagrams.map((d, i) => {
                    const diagramLabel = `다이어그램 #${i + 1}: ${d.title || `다이어그램 ${i + 1}`}`
                    return (
                      <div key={i} className="space-y-1.5">
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => openQaForTarget(diagramLabel)}
                            className="inline-flex items-center gap-1 rounded-lg bg-violet-50 border border-violet-200 px-2.5 py-1 text-[11px] font-bold text-violet-800 hover:bg-violet-100 cursor-pointer"
                          >
                            <MessageSquare size={12} /> 이 다이어그램 수정 질문
                          </button>
                        </div>
                        <MermaidDiagram title={d.title || `다이어그램 ${i + 1}`} code={d.code || ''} />
                      </div>
                    )
                  })
                )}
              </div>
            )}

            {/* 서브탭 4: 수정 질의응답 및 적용 요청 (전체 폭 인라인 뷰) */}
            {detailTab === 'qa' && (
              <ArchitectureQaPanel
                revision={selectedRevision}
                nextVersionNo={revisions.length + 1}
                qaLogs={qaLogs}
                versionNoMap={versionNoMap}
                targetContext={qaTargetContext}
                onTargetContextChange={setQaTargetContext}
                isAsking={askQuestion.isPending}
                isDesignRunning={isRunning}
                mode="inline"
                onAsk={handleAskQa}
                onApplyDesign={handleApplyQaDesign}
              />
            )}

            {/* 서브탭 5: 크리틱 검증 · 금융/공공 보안점검표 · ADR */}
            {detailTab === 'governance' && (
              <div className="space-y-4">
                {/* 크리틱 검증 리포트 */}
                {selectedRevision.criticReport && Object.keys(selectedRevision.criticReport).length > 0 && (
                  <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-gray-900">Agentic 크리틱 검증 리포트</h4>
                      {selectedRevision.criticReport.overallScore !== undefined && (
                        <span className="rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 font-extrabold">
                          검증 점수 {String(selectedRevision.criticReport.overallScore)} / 100
                        </span>
                      )}
                    </div>
                    {Array.isArray(selectedRevision.criticReport.strengths) && (
                      <div>
                        <div className="font-bold text-emerald-800 mb-1">설계 강점</div>
                        <ul className="list-disc pl-4 space-y-0.5 text-gray-700">
                          {(selectedRevision.criticReport.strengths as string[]).map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}
                    {Array.isArray(selectedRevision.criticReport.issues) && selectedRevision.criticReport.issues.length > 0 && (
                      <div>
                        <div className="font-bold text-amber-800 mb-1">지적·보완 검토 항목</div>
                        <ul className="list-disc pl-4 space-y-0.5 text-gray-700">
                          {(selectedRevision.criticReport.issues as string[]).map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {/* 금융·공공 보안/컴플라이언스 점검표 */}
                {selectedRevision.complianceChecklist.length > 0 && (
                  <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-2.5 text-xs">
                    <h4 className="text-sm font-bold text-gray-900">금융·공공 보안 및 컴플라이언스 점검표</h4>
                    <div className="divide-y divide-gray-100">
                      {selectedRevision.complianceChecklist.map((c, i) => (
                        <div key={i} className="py-2.5 flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-0.5 flex-1 min-w-[200px]">
                            <div className="font-bold text-gray-900">
                              [{c.category}] {c.item}
                            </div>
                            <div className="text-gray-600">{c.designEvidence}</div>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              c.status === 'PASS'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {c.status || 'CHECK'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ADR 목록 */}
                <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-gray-900">아키텍처 의사결정 기록 (ADR · {adrs.length})</h4>
                    <button
                      type="button"
                      onClick={() => setShowAdrForm((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <Plus size={13} /> ADR 추가
                    </button>
                  </div>

                  {showAdrForm && (
                    <form onSubmit={handleAddAdr} className="rounded-xl bg-gray-50 border border-gray-200 p-3.5 space-y-2 text-xs">
                      <input
                        required
                        value={adrForm.title}
                        onChange={(e) => setAdrForm({ ...adrForm, title: e.target.value })}
                        placeholder="ADR 제목 *"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5"
                      />
                      <input
                        value={adrForm.context}
                        onChange={(e) => setAdrForm({ ...adrForm, context: e.target.value })}
                        placeholder="배경 (Context)"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5"
                      />
                      <input
                        value={adrForm.optionsConsidered}
                        onChange={(e) => setAdrForm({ ...adrForm, optionsConsidered: e.target.value })}
                        placeholder="검토한 선택지 (Options)"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5"
                      />
                      <input
                        value={adrForm.decision}
                        onChange={(e) => setAdrForm({ ...adrForm, decision: e.target.value })}
                        placeholder="결정 및 근거 (Decision)"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5"
                      />
                      <input
                        value={adrForm.consequences}
                        onChange={(e) => setAdrForm({ ...adrForm, consequences: e.target.value })}
                        placeholder="영향 및 트레이드오프 (Consequences)"
                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setShowAdrForm(false)} className="px-3 py-1 rounded-lg border bg-white">취소</button>
                        <button type="submit" className="px-3 py-1 rounded-lg bg-gray-900 text-white font-semibold">저장</button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-2.5 text-xs">
                    {adrs.map((a) => (
                      <div key={a.id} className="rounded-xl border border-gray-200 p-3.5 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                              {a.adrCode}
                            </span>
                            <span className="font-bold text-gray-900">{a.title}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => void deleteAdr.mutateAsync(a.id)}
                            className="text-gray-400 hover:text-rose-600 p-0.5"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                        {a.context && <div className="text-gray-600"><strong>배경:</strong> {a.context}</div>}
                        {a.optionsConsidered && <div className="text-gray-600"><strong>대안:</strong> {a.optionsConsidered}</div>}
                        {a.decision && <div className="text-emerald-900"><strong>결정:</strong> {a.decision}</div>}
                        {a.consequences && <div className="text-gray-500"><strong>영향:</strong> {a.consequences}</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
              </div>

              {/* 설계서·다이어그램 옆에서 바로 수정 논의 후 적용 요청하는 사이드 Q&A 패널 */}
              {showQaSidePanel && detailTab !== 'qa' && (
                <div className="xl:col-span-5 min-w-0">
                  <ArchitectureQaPanel
                    revision={selectedRevision}
                    nextVersionNo={revisions.length + 1}
                    qaLogs={qaLogs}
                    versionNoMap={versionNoMap}
                    targetContext={qaTargetContext}
                    onTargetContextChange={setQaTargetContext}
                    isAsking={askQuestion.isPending}
                    isDesignRunning={isRunning}
                    mode="side"
                    onClose={() => setShowQaSidePanel(false)}
                    onAsk={handleAskQa}
                    onApplyDesign={handleApplyQaDesign}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
