import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Sparkles,
  GitBranch,
  GitCompare,
  MessageSquare,
  ShieldCheck,
  FileText,
  Network,
  AlertTriangle,
  StopCircle,
  BookmarkPlus,
  Plus,
  Trash2,
  Download,
  ChevronDown,
  ChevronRight,
  MoreHorizontal,
  Layers,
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
  ArchRevisionStatus,
  ArchStackOption,
  ArchTriggerType,
  ArchitectureRevision,
  GenerateRevisionPayload,
} from '../../types/fde'
import MermaidDiagram from '../common/MermaidDiagram'
import ArchitectureQaPanel from './ArchitectureQaPanel'
import { CompareRevisionsModal, GenerateDesignModal } from './ArchitectureModals'
import { exportEngagementReport } from '../../utils/reportExport'
import { useToastStore } from '../../store/toastStore'

interface Props {
  engagementId: number
}

type SimpleDetailTab = 'design' | 'diagrams' | 'analysis'

/**
 * Simple UI로 정돈된 Agentic 아키텍처 워크스페이스.
 * - 상단 1줄 슬림 툴바(버전 드롭다운 + 수정 Q&A + 새 설계 + 더보기 메뉴)
 * - 핵심 3탭(상세설계서 / 다이어그램 / 비교·검증)
 * - 기본 전체 폭(100%), 수정 Q&A 열기 시 2단 분할(67% 본문 : 33% 수정 Q&A 코파일럿)
 */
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

  const [detailTab, setDetailTab] = useState<SimpleDetailTab>('design')
  const [showQaSidePanel, setShowQaSidePanel] = useState(false)
  const [qaTargetContext, setQaTargetContext] = useState('상세설계서 (HLD+LLD)')
  const [showPromptDetails, setShowPromptDetails] = useState(false)

  // 드롭다운/팝오버
  const [showVersionMenu, setShowVersionMenu] = useState(false)
  const [showMoreMenu, setShowMoreMenu] = useState(false)
  const versionMenuRef = useRef<HTMLDivElement | null>(null)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)

  // 모달 상태 (신규 생성 / Diff 비교)
  const [showGenerateModal, setShowGenerateModal] = useState(false)
  const [triggerType, setTriggerType] = useState<ArchTriggerType>('INITIAL')
  const [focusOption, setFocusOption] = useState<ArchStackOption>('AUTO')
  const [parentRevisionId, setParentRevisionId] = useState<number | null>(null)
  const [customTitle, setCustomTitle] = useState('')
  const [userPrompt, setUserPrompt] = useState('')

  const [showCompareModal, setShowCompareModal] = useState(false)
  const [compareBaseId, setCompareBaseId] = useState<number | null>(null)
  const [compareTargetId, setCompareTargetId] = useState<number | null>(null)
  const { data: compareResult } = useCompareRevisions(
    engagementId,
    showCompareModal ? compareBaseId : null,
    showCompareModal ? compareTargetId : null
  )

  // Q&A 이력
  const { data: qaLogs = [] } = useArchitectureQaLogs(engagementId, selectedRevision?.id ?? null)
  const pendingQaCount = qaLogs.filter((qa) => !qa.promotedToRevisionId).length

  // 비교·검증 탭 접이식 섹션 상태
  const [openGovernanceSection, setOpenGovernanceSection] = useState<'critic' | 'compliance' | 'adr' | null>('critic')
  const [showAdrForm, setShowAdrForm] = useState(false)
  const [adrForm, setAdrForm] = useState({
    title: '',
    context: '',
    optionsConsidered: '',
    decision: '',
    consequences: '',
  })

  // 드롭다운 외부 클릭 닫기
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (versionMenuRef.current && !versionMenuRef.current.contains(e.target as Node)) {
        setShowVersionMenu(false)
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  // 백그라운드 설계 잡 완료 시 리비전·ADR·Q&A 자동 갱신 및 새 버전 자동 선택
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
      setShowGenerateModal(false)
      setUserPrompt('')
      setCustomTitle('')
    }
    prevJobStatusRef.current = curr
  }, [jobStatus?.status, jobStatus?.resultRevisionId, engagementId, qc])

  const isRunning = jobStatus?.status === 'RUNNING' || jobStatus?.status === 'CANCELLING'
  const versionNoMap = new Map(revisions.map((r) => [r.id, r.versionNo]))

  const openNewDesignModal = () => {
    setTriggerType(revisions.length === 0 ? 'INITIAL' : 'CONTEXT_UPDATE')
    setParentRevisionId(null)
    setFocusOption('AUTO')
    setCustomTitle('')
    setUserPrompt('')
    setShowGenerateModal(true)
  }

  const handleBranchFrom = (rev: ArchitectureRevision) => {
    setParentRevisionId(rev.id)
    setTriggerType('BRANCH')
    setFocusOption('AUTO')
    setCustomTitle('')
    setUserPrompt(`[v${rev.versionNo} 기준 분기] `)
    setShowVersionMenu(false)
    setShowMoreMenu(false)
    setShowGenerateModal(true)
  }

  const openCompareModal = () => {
    if (revisions.length < 2) return
    setCompareTargetId(revisions[0].id)
    setCompareBaseId(revisions[1].id)
    setShowMoreMenu(false)
    setShowCompareModal(true)
  }

  const handleRunAgentic = async (e: React.FormEvent) => {
    e.preventDefault()
    await startDesign.mutateAsync({
      parentRevisionId,
      triggerType,
      focusOption,
      title: customTitle.trim() || null,
      userPrompt: userPrompt.trim() || null,
    })
    setShowGenerateModal(false)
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

  const handleSelectTab = (tab: SimpleDetailTab) => {
    setDetailTab(tab)
    if (tab === 'design') {
      setQaTargetContext('상세설계서 (HLD+LLD)')
    } else if (tab === 'diagrams' && selectedRevision?.mermaidDiagrams[0]) {
      const first = selectedRevision.mermaidDiagrams[0]
      setQaTargetContext(`다이어그램 #1: ${first.title || '다이어그램 1'}`)
    } else if (tab === 'analysis') {
      setQaTargetContext('멀티 옵션 비교 & FinOps')
    }
  }

  const openQaForTarget = (target: string) => {
    setQaTargetContext(target)
    setShowQaSidePanel(true)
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

  return (
    <div className="space-y-4">
      {/* 1줄 슬림 툴바 */}
      <div className="bg-white rounded-2xl border border-gray-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* 좌측: 버전 선택 드롭다운 + 상태/추천 배지 */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {selectedRevision ? (
            <div ref={versionMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowVersionMenu((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-900 transition-colors cursor-pointer max-w-[340px]"
              >
                <span className="font-mono text-violet-700 shrink-0">v{selectedRevision.versionNo}</span>
                <span className="truncate">{selectedRevision.title}</span>
                <span className="text-[10px] text-gray-400 shrink-0">({revisions.length})</span>
                <ChevronDown size={14} className="text-gray-500 shrink-0" />
              </button>

              {showVersionMenu && (
                <div className="absolute left-0 mt-1.5 w-80 max-h-80 overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl z-30 p-1.5 space-y-1">
                  {revisions.map((r) => {
                    const active = r.id === selectedRevision.id
                    return (
                      <div
                        key={r.id}
                        className={`rounded-lg p-2.5 flex items-start justify-between gap-2 transition-colors ${
                          active ? 'bg-violet-50 border border-violet-200' : 'hover:bg-gray-50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRevisionId(r.id)
                            setShowVersionMenu(false)
                          }}
                          className="text-left flex-1 min-w-0 space-y-0.5 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-xs font-extrabold text-violet-700">v{r.versionNo}</span>
                            <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${ARCH_STATUS_COLORS[r.status]}`}>
                              {ARCH_STATUS_LABELS[r.status]}
                            </span>
                            <span className="text-[10px] text-gray-400">
                              {new Date(r.createdAt).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-gray-900 truncate">{r.title}</div>
                          <div className="text-[10px] text-gray-500 truncate">
                            {ARCH_STACK_LABELS[r.recommendedOption ?? ''] ?? r.recommendedOption}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBranchFrom(r)}
                          className="shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold text-violet-700 hover:bg-violet-100 cursor-pointer"
                          title={`v${r.versionNo}에서 분기 생성`}
                        >
                          분기
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ) : (
            <span className="text-xs font-bold text-gray-700">Agentic 아키텍처 상세설계</span>
          )}

          {selectedRevision && (
            <>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ARCH_STATUS_COLORS[selectedRevision.status]}`}>
                {ARCH_STATUS_LABELS[selectedRevision.status]}
              </span>
              <span className="hidden md:inline-block rounded-md bg-indigo-50 text-indigo-800 px-2 py-0.5 text-[11px] font-semibold">
                {ARCH_STACK_LABELS[selectedRevision.recommendedOption ?? ''] ?? selectedRevision.recommendedOption}
              </span>
            </>
          )}
        </div>

        {/* 우측: 핵심 액션 2개 + 더보기 메뉴 */}
        <div className="flex items-center gap-2">
          {selectedRevision && (
            <button
              type="button"
              onClick={() => setShowQaSidePanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                showQaSidePanel
                  ? 'border-violet-300 bg-violet-50 text-violet-800'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <MessageSquare size={13} />
              <span>수정 Q&A</span>
              {pendingQaCount > 0 && (
                <span className="rounded-full bg-violet-600 text-white px-1.5 py-0.5 text-[10px] leading-none">
                  {pendingQaCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={isRunning}
            onClick={openNewDesignModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles size={13} />
            <span>{revisions.length === 0 ? '초기 설계 생성' : '+ 새 설계'}</span>
          </button>

          {selectedRevision && (
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu((v) => !v)}
                className="rounded-xl border border-gray-200 bg-white p-1.5 text-gray-600 hover:bg-gray-50 hover:text-gray-900 cursor-pointer"
                title="추가 작업"
                aria-label="추가 작업"
              >
                <MoreHorizontal size={16} />
              </button>

              {showMoreMenu && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-gray-200 bg-white shadow-xl z-30 p-1.5 text-xs space-y-0.5">
                  <div className="px-2.5 py-1 text-[10px] font-bold text-gray-400">버전 상태 변경</div>
                  <div className="grid grid-cols-2 gap-1 px-1.5 pb-1.5">
                    {(Object.keys(ARCH_STATUS_LABELS) as ArchRevisionStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          void updateStatus.mutateAsync({ revisionId: selectedRevision.id, status: st })
                          setShowMoreMenu(false)
                        }}
                        className={`rounded-lg px-2 py-1 text-[11px] font-semibold text-left cursor-pointer ${
                          selectedRevision.status === st
                            ? 'bg-violet-100 text-violet-800'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                        }`}
                      >
                        {ARCH_STATUS_LABELS[st]}
                      </button>
                    ))}
                  </div>

                  <div className="border-t border-gray-100 my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false)
                      void exportEngagementReport(engagementId, 'md', selectedRevision.id)
                        .then(() => showToast(`v${selectedRevision.versionNo} 상세설계서를 다운로드했습니다.`, 'success'))
                        .catch(() => showToast('상세설계서 내보내기에 실패했습니다.', 'error'))
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <Download size={13} /> v{selectedRevision.versionNo} Markdown 내보내기
                  </button>

                  {revisions.length >= 2 && (
                    <button
                      type="button"
                      onClick={openCompareModal}
                      className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <GitCompare size={13} /> 버전 비교 (Diff)
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleBranchFrom(selectedRevision)}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    <GitBranch size={13} /> v{selectedRevision.versionNo}에서 분기 생성
                  </button>

                  <button
                    type="button"
                    disabled={promotePattern.isPending}
                    onClick={() => {
                      setShowMoreMenu(false)
                      void promotePattern.mutateAsync(selectedRevision.id)
                    }}
                    className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 cursor-pointer"
                  >
                    <BookmarkPlus size={13} /> 레퍼런스 패턴 승격
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 실행 중 컴팩트 진행률 배너 */}
      {isRunning && jobStatus && (
        <div className="rounded-xl border border-violet-200 bg-violet-50/70 px-4 py-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-bold text-violet-900 min-w-0">
              <Sparkles size={14} className="animate-pulse text-violet-600 shrink-0" />
              <span className="truncate">{jobStatus.message || 'Agentic 상세설계 실행 중...'}</span>
              <span className="font-mono text-violet-700 shrink-0">({jobStatus.progressPercent}%)</span>
            </div>
            <button
              type="button"
              onClick={() => void cancelDesign.mutateAsync()}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
            >
              <StopCircle size={12} /> 취소
            </button>
          </div>
          <div className="w-full h-1.5 rounded-full bg-violet-200 overflow-hidden">
            <div
              className="h-full bg-violet-600 transition-all duration-500"
              style={{ width: `${Math.max(8, jobStatus.progressPercent)}%` }}
            />
          </div>
        </div>
      )}

      {jobStatus?.status === 'FAILED' && jobStatus.message && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 flex items-center gap-2">
          <AlertTriangle size={14} className="shrink-0" />
          <span>최근 설계 실패: {jobStatus.message}</span>
        </div>
      )}

      {/* 본문 영역 */}
      {!selectedRevision ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center space-y-3">
          <div className="text-sm font-bold text-gray-800">아직 생성된 아키텍처 상세설계가 없습니다.</div>
          <p className="text-xs text-gray-500 max-w-md mx-auto leading-relaxed">
            1·2단계에서 정리한 미팅·프로세스·유스케이스·요구사항을 바탕으로 HLD+LLD 상세설계서와 Mermaid 다이어그램을 생성합니다.
          </p>
          <button
            type="button"
            disabled={isRunning}
            onClick={openNewDesignModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles size={14} /> 초기 상세설계(v1) 생성하기
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* 핵심 3탭 네비게이션 */}
          <div className="flex items-center gap-1 border-b border-gray-200">
            {(
              [
                { id: 'design', label: '상세설계서', icon: FileText },
                { id: 'diagrams', label: `다이어그램 (${selectedRevision.mermaidDiagrams.length})`, icon: Network },
                { id: 'analysis', label: '비교 · 검증', icon: Layers },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectTab(id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 -mb-px transition-colors cursor-pointer ${
                  detailTab === id
                    ? 'border-violet-600 text-violet-700'
                    : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>

          {/* 2단 Split-View (Q&A 닫힘 시 100%, 열림 시 67% : 33%) */}
          <div className={showQaSidePanel ? 'grid grid-cols-1 xl:grid-cols-12 gap-5 items-start' : 'space-y-4'}>
            <div className={showQaSidePanel ? 'xl:col-span-8 space-y-4 min-w-0' : 'space-y-4'}>
              {/* 탭 1: 상세설계서 (기본) */}
              {detailTab === 'design' && (
                <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 space-y-4">
                  {/* 핵심 요약 1블록 */}
                  {(selectedRevision.executiveSummary || selectedRevision.changeSummary) && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5 text-xs">
                      {selectedRevision.changeSummary && (
                        <div className="font-bold text-indigo-700">변경 요약: {selectedRevision.changeSummary}</div>
                      )}
                      {selectedRevision.executiveSummary && (
                        <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                          {selectedRevision.executiveSummary}
                        </p>
                      )}
                      {selectedRevision.userPrompt && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setShowPromptDetails((v) => !v)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showPromptDetails ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                            이 버전 생성 요청 원문 {showPromptDetails ? '접기' : '보기'}
                          </button>
                          {showPromptDetails && (
                            <div className="mt-1.5 rounded-lg bg-white border border-slate-200 p-2.5 text-[11px] text-slate-600 whitespace-pre-line">
                              {selectedRevision.userPrompt}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* HLD+LLD 본문 */}
                  <div className="prose prose-sm max-w-none whitespace-pre-wrap text-gray-800 leading-relaxed font-sans text-[13px]">
                    {selectedRevision.detailedDesignMd || '상세설계서 본문이 비어 있습니다.'}
                  </div>
                </div>
              )}

              {/* 탭 2: 다이어그램 */}
              {detailTab === 'diagrams' && (
                <div className="space-y-4">
                  {selectedRevision.mermaidDiagrams.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-xs text-gray-400">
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
                              className="inline-flex items-center gap-1 rounded-lg bg-violet-50 border border-violet-200 px-2.5 py-1 text-[11px] font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
                            >
                              <MessageSquare size={12} /> 수정 질문
                            </button>
                          </div>
                          <MermaidDiagram title={d.title || `다이어그램 ${i + 1}`} code={d.code || ''} />
                        </div>
                      )
                    })
                  )}
                </div>
              )}

              {/* 탭 3: 비교 · 검증 (옵션 비교 + FinOps + 접이식 크리틱/보안/ADR) */}
              {detailTab === 'analysis' && (
                <div className="space-y-4">
                  {/* FinOps 핵심 4지표 */}
                  {selectedRevision.finops && Object.keys(selectedRevision.finops).length > 0 && (
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-bold text-gray-900">FinOps 월간 비용 추정</h4>
                        {Boolean(selectedRevision.finops.sizingAssumption) && (
                          <span className="text-[11px] text-gray-500">
                            {String(selectedRevision.finops.sizingAssumption)}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="rounded-xl bg-gray-50 p-3">
                          <div className="text-[11px] text-gray-500">인프라</div>
                          <div className="font-bold text-gray-900 mt-0.5">{String(selectedRevision.finops.monthlyInfraCost ?? '-')}</div>
                        </div>
                        <div className="rounded-xl bg-gray-50 p-3">
                          <div className="text-[11px] text-gray-500">AI 토큰</div>
                          <div className="font-bold text-gray-900 mt-0.5">{String(selectedRevision.finops.monthlyTokenCost ?? '-')}</div>
                        </div>
                        <div className="rounded-xl bg-gray-50 p-3">
                          <div className="text-[11px] text-gray-500">운영/관측</div>
                          <div className="font-bold text-gray-900 mt-0.5">{String(selectedRevision.finops.monthlyOpsCost ?? '-')}</div>
                        </div>
                        <div className="rounded-xl bg-violet-50 border border-violet-200 p-3">
                          <div className="text-[11px] text-violet-700 font-semibold">총 월간 추정</div>
                          <div className="font-extrabold text-violet-900 mt-0.5">
                            {String(selectedRevision.finops.totalEstimatedMonthly ?? '-')}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 멀티 옵션 비교 */}
                  {selectedRevision.optionMatrix.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {selectedRevision.optionMatrix.map((opt, idx) => {
                        const isRec = opt.recommended || opt.optionCode === selectedRevision.recommendedOption
                        return (
                          <div
                            key={idx}
                            className={`rounded-2xl border p-4 space-y-2 text-xs bg-white ${
                              isRec ? 'border-violet-400 ring-1 ring-violet-100' : 'border-gray-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-gray-900">{opt.optionName || opt.optionCode}</span>
                                  {isRec && (
                                    <span className="rounded-full bg-violet-600 text-white px-2 py-0.5 text-[10px] font-bold">
                                      추천
                                    </span>
                                  )}
                                </div>
                              </div>
                              {opt.fitScore !== undefined && (
                                <span className="font-mono font-extrabold text-violet-700 shrink-0">
                                  {opt.fitScore}점
                                </span>
                              )}
                            </div>

                            {opt.coreStack && opt.coreStack.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {opt.coreStack.map((st, i) => (
                                  <span key={i} className="rounded bg-gray-100 text-gray-700 px-1.5 py-0.5 text-[10px] font-medium">
                                    {st}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-gray-600 pt-1">
                              <div>비용: <strong className="text-gray-900">{opt.estimatedMonthlyCost || '-'}</strong></div>
                              <div>기간: <strong className="text-gray-900">{opt.buildDuration || '-'}</strong></div>
                            </div>
                            {opt.pros && <div className="text-[11px] text-emerald-800"><strong>강점:</strong> {opt.pros}</div>}
                            {opt.cons && <div className="text-[11px] text-rose-800"><strong>유의:</strong> {opt.cons}</div>}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* 접이식 검증·거버넌스 아코디언 */}
                  <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100 overflow-hidden text-xs">
                    {/* 1) 크리틱 검증 */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setOpenGovernanceSection((s) => (s === 'critic' ? null : 'critic'))}
                        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                      >
                        <span className="font-bold text-gray-900 flex items-center gap-2">
                          <ShieldCheck size={14} className="text-emerald-600" />
                          Agentic 크리틱 검증 리포트
                          {selectedRevision.criticReport?.overallScore !== undefined && (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-extrabold">
                              {String(selectedRevision.criticReport.overallScore)} / 100
                            </span>
                          )}
                        </span>
                        {openGovernanceSection === 'critic' ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                      {openGovernanceSection === 'critic' && (
                        <div className="px-4 pb-4 space-y-2.5 text-gray-700">
                          {Array.isArray(selectedRevision.criticReport?.strengths) && (
                            <div>
                              <div className="font-bold text-emerald-800 mb-1">설계 강점</div>
                              <ul className="list-disc pl-4 space-y-0.5">
                                {(selectedRevision.criticReport.strengths as string[]).map((s, i) => (
                                  <li key={i}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {Array.isArray(selectedRevision.criticReport?.issues) &&
                            selectedRevision.criticReport.issues.length > 0 && (
                              <div>
                                <div className="font-bold text-amber-800 mb-1">보완 검토 항목</div>
                                <ul className="list-disc pl-4 space-y-0.5">
                                  {(selectedRevision.criticReport.issues as string[]).map((s, i) => (
                                    <li key={i}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          {(!selectedRevision.criticReport || Object.keys(selectedRevision.criticReport).length === 0) && (
                            <div className="text-gray-400">크리틱 리포트가 없습니다.</div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* 2) 보안·컴플라이언스 점검표 */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setOpenGovernanceSection((s) => (s === 'compliance' ? null : 'compliance'))}
                        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                      >
                        <span className="font-bold text-gray-900">
                          금융·공공 보안 및 컴플라이언스 점검표 ({selectedRevision.complianceChecklist.length})
                        </span>
                        {openGovernanceSection === 'compliance' ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                      {openGovernanceSection === 'compliance' && (
                        <div className="px-4 pb-4 divide-y divide-gray-100">
                          {selectedRevision.complianceChecklist.length === 0 ? (
                            <div className="text-gray-400">점검 항목이 없습니다.</div>
                          ) : (
                            selectedRevision.complianceChecklist.map((c, i) => (
                              <div key={i} className="py-2 flex items-start justify-between gap-2">
                                <div className="space-y-0.5">
                                  <div className="font-semibold text-gray-900">
                                    [{c.category}] {c.item}
                                  </div>
                                  <div className="text-gray-600">{c.designEvidence}</div>
                                </div>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                                    c.status === 'PASS'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {c.status || 'CHECK'}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>

                    {/* 3) ADR 의사결정 기록 */}
                    <div>
                      <button
                        type="button"
                        onClick={() => setOpenGovernanceSection((s) => (s === 'adr' ? null : 'adr'))}
                        className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer"
                      >
                        <span className="font-bold text-gray-900">아키텍처 의사결정 기록 (ADR · {adrs.length})</span>
                        {openGovernanceSection === 'adr' ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                      </button>
                      {openGovernanceSection === 'adr' && (
                        <div className="px-4 pb-4 space-y-3">
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setShowAdrForm((v) => !v)}
                              className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              <Plus size={12} /> ADR 추가
                            </button>
                          </div>

                          {showAdrForm && (
                            <form onSubmit={(e) => void handleAddAdr(e)} className="rounded-xl bg-gray-50 border border-gray-200 p-3 space-y-2">
                              <input
                                required
                                value={adrForm.title}
                                onChange={(e) => setAdrForm({ ...adrForm, title: e.target.value })}
                                placeholder="ADR 제목"
                                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <textarea
                                rows={2}
                                value={adrForm.context}
                                onChange={(e) => setAdrForm({ ...adrForm, context: e.target.value })}
                                placeholder="배경 (Context)"
                                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <textarea
                                rows={2}
                                value={adrForm.decision}
                                onChange={(e) => setAdrForm({ ...adrForm, decision: e.target.value })}
                                placeholder="최종 결정 (Decision)"
                                className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                              />
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setShowAdrForm(false)}
                                  className="px-2.5 py-1 rounded-lg border bg-white text-gray-600 cursor-pointer"
                                >
                                  취소
                                </button>
                                <button type="submit" className="px-2.5 py-1 rounded-lg bg-gray-900 text-white font-semibold cursor-pointer">
                                  저장
                                </button>
                              </div>
                            </form>
                          )}

                          <div className="space-y-2">
                            {adrs.map((a) => (
                              <div key={a.id} className="rounded-xl border border-gray-200 p-3 space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-extrabold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded text-[10px]">
                                      {a.adrCode}
                                    </span>
                                    <span className="font-bold text-gray-900">{a.title}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => void deleteAdr.mutateAsync(a.id)}
                                    className="text-gray-400 hover:text-rose-600 p-0.5 cursor-pointer"
                                    title="ADR 삭제"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                                {a.context && <div className="text-gray-600"><strong>배경:</strong> {a.context}</div>}
                                {a.decision && <div className="text-emerald-900"><strong>결정:</strong> {a.decision}</div>}
                                {a.consequences && <div className="text-gray-500"><strong>영향:</strong> {a.consequences}</div>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 우측 33% 수정 Q&A 코파일럿 패널 */}
            {showQaSidePanel && (
              <div className="xl:col-span-4 min-w-0">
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
      )}

      {/* 모달: 신규 상세설계 생성 */}
      <GenerateDesignModal
        isOpen={showGenerateModal}
        revisions={revisions}
        triggerType={triggerType}
        focusOption={focusOption}
        parentRevisionId={parentRevisionId}
        customTitle={customTitle}
        userPrompt={userPrompt}
        isRunning={isRunning}
        isSubmitting={startDesign.isPending}
        onTriggerTypeChange={setTriggerType}
        onFocusOptionChange={setFocusOption}
        onParentRevisionIdChange={setParentRevisionId}
        onCustomTitleChange={setCustomTitle}
        onUserPromptChange={setUserPrompt}
        onClose={() => setShowGenerateModal(false)}
        onSubmit={(e) => void handleRunAgentic(e)}
      />

      {/* 모달: 두 버전 Diff 비교 */}
      <CompareRevisionsModal
        isOpen={showCompareModal}
        revisions={revisions}
        baseId={compareBaseId}
        targetId={compareTargetId}
        compareResult={compareResult}
        onBaseIdChange={setCompareBaseId}
        onTargetIdChange={setCompareTargetId}
        onClose={() => setShowCompareModal(false)}
      />
    </div>
  )
}
