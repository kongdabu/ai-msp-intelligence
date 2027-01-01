import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Users,
  ClipboardList,
  Cpu,
  LayoutGrid,
  Shield,
  Trash2,
  Download,
} from 'lucide-react'
import {
  useDeleteEngagement,
  useEngagement,
  useUpdateEngagement,
} from '../hooks/useFdeEngagements'
import {
  CLOUD_PREFERENCE_LABELS,
  EngagementStage,
  INDUSTRY_LABELS,
  NETWORK_POLICY_LABELS,
  STAGE_COLORS,
  STAGE_LABELS,
} from '../types/fde'
import CustomerFacingTab from '../components/fde/CustomerFacingTab'
import BusinessAnalysisTab from '../components/fde/BusinessAnalysisTab'
import ArchitectureTab from '../components/fde/ArchitectureTab'
import { exportEngagementReport } from '../utils/reportExport'
import { useToastStore } from '../store/toastStore'

type WorkspaceTab = 'overview' | 'facing' | 'analysis' | 'architecture'

export default function EngagementDetail() {
  const { id } = useParams<{ id: string }>()
  const engagementId = Number(id)
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('facing')

  const { data: engagement, isLoading } = useEngagement(engagementId)
  const updateEngagement = useUpdateEngagement(engagementId)
  const deleteEngagement = useDeleteEngagement()
  const showToast = useToastStore((s) => s.showToast)
  const [exporting, setExporting] = useState(false)

  const handleExport = async (format: 'md' | 'doc') => {
    setExporting(true)
    try {
      await exportEngagementReport(engagementId, format)
      showToast(`${format === 'md' ? 'Markdown' : 'Word(.doc)'} 보고서를 다운로드했습니다.`, 'success')
    } catch {
      showToast('보고서 내보내기에 실패했습니다.', 'error')
    } finally {
      setExporting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="h-32 bg-gray-200 rounded-2xl animate-pulse" />
      </div>
    )
  }

  if (!engagement) {
    return (
      <div className="p-6 max-w-4xl mx-auto text-center space-y-3">
        <p className="text-sm text-gray-600">고객 과제를 찾을 수 없습니다.</p>
        <Link to="/engagements" className="text-xs font-semibold text-blue-600 hover:underline">
          과제 목록으로 돌아가기
        </Link>
      </div>
    )
  }

  const handleStageChange = async (newStage: EngagementStage) => {
    await updateEngagement.mutateAsync({
      clientName: engagement.clientName,
      clientAlias: engagement.clientAlias,
      industry: engagement.industry,
      title: engagement.title,
      objective: engagement.objective,
      stage: newStage,
      status: engagement.status,
      cloudPreference: engagement.cloudPreference,
      networkPolicy: engagement.networkPolicy,
      anonymizeForAi: engagement.anonymizeForAi,
      targetStartDate: engagement.targetStartDate,
      targetEndDate: engagement.targetEndDate,
      notes: engagement.notes,
    })
  }

  const handleDelete = async () => {
    if (!window.confirm(`"${engagement.title}" 과제와 모든 관련 기록을 삭제할까요?`)) return
    await deleteEngagement.mutateAsync(engagement.id)
    navigate('/engagements')
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* 상단 과제 헤더 */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <Link
              to="/engagements"
              className="inline-flex items-center gap-1 text-xs font-semibold text-gray-500 hover:text-gray-800"
            >
              <ArrowLeft size={13} /> 고객 과제 목록
            </Link>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-bold text-blue-700">
                {engagement.clientName} · {INDUSTRY_LABELS[engagement.industry] ?? engagement.industry}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STAGE_COLORS[engagement.stage]}`}>
                {STAGE_LABELS[engagement.stage]}
              </span>
              {engagement.anonymizeForAi && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Shield size={11} /> AI 가명처리 활성
                </span>
              )}
            </div>
            <h2 className="text-xl font-extrabold text-gray-900">{engagement.title}</h2>
            {engagement.objective && (
              <p className="text-xs text-gray-600 max-w-3xl leading-relaxed">{engagement.objective}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport('md')}
              className="inline-flex items-center gap-1 rounded-xl border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              title="과제 종합 보고서 Markdown 내보내기"
            >
              <Download size={13} /> MD
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExport('doc')}
              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
              title="과제 종합 보고서 MS Word(.doc) 내보내기"
            >
              <Download size={13} /> Word
            </button>
            <select
              value={engagement.stage}
              onChange={(e) => void handleStageChange(e.target.value as EngagementStage)}
              className="rounded-xl border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700"
            >
              {(Object.keys(STAGE_LABELS) as EngagementStage[]).map((st) => (
                <option key={st} value={st}>단계: {STAGE_LABELS[st]}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleDelete()}
              className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"
              title="과제 삭제"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>

        {/* 메타 태그 + 4개 워크스페이스 탭 */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'overview', label: '개요', icon: LayoutGrid },
                { id: 'facing', label: '1. 고객 Facing', icon: Users },
                { id: 'analysis', label: '2. 업무 분석', icon: ClipboardList },
                { id: 'architecture', label: '3. Agentic 아키텍처', icon: Cpu },
              ] as const
            ).map(({ id: tabId, label, icon: Icon }) => (
              <button
                key={tabId}
                type="button"
                onClick={() => setActiveTab(tabId)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeTab === tabId
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 text-[11px] text-gray-500">
            <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
              {CLOUD_PREFERENCE_LABELS[engagement.cloudPreference] ?? engagement.cloudPreference}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
              {NETWORK_POLICY_LABELS[engagement.networkPolicy] ?? engagement.networkPolicy}
            </span>
          </div>
        </div>
      </div>

      {/* 탭 본문 */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 space-y-4">
          <h3 className="text-sm font-bold text-gray-900">과제 요약 및 제약 조건</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl bg-gray-50 p-4">
              <div className="text-gray-500 font-semibold">고객사 / 가명</div>
              <div className="text-gray-900 font-bold mt-1">
                {engagement.clientName} {engagement.clientAlias ? `(${engagement.clientAlias})` : ''}
              </div>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <div className="text-gray-500 font-semibold">인프라 · 망분리 정책</div>
              <div className="text-gray-900 font-bold mt-1">
                {CLOUD_PREFERENCE_LABELS[engagement.cloudPreference]} / {NETWORK_POLICY_LABELS[engagement.networkPolicy]}
              </div>
            </div>
            <div className="rounded-xl bg-gray-50 p-4">
              <div className="text-gray-500 font-semibold">고객 Facing 현황</div>
              <div className="text-gray-900 font-bold mt-1">
                이해관계자 {engagement.stakeholderCount}명 · 미팅 {engagement.meetingCount}건 · 미완료 액션 {engagement.openActionCount}건
              </div>
            </div>
          </div>
          {engagement.notes && (
            <div className="rounded-xl border border-gray-100 p-4 text-xs text-gray-700 whitespace-pre-line">
              {engagement.notes}
            </div>
          )}
        </div>
      )}

      {activeTab === 'facing' && <CustomerFacingTab engagementId={engagement.id} />}

      {activeTab === 'analysis' && <BusinessAnalysisTab engagementId={engagement.id} />}

      {activeTab === 'architecture' && <ArchitectureTab engagementId={engagement.id} />}
    </div>
  )
}
