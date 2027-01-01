import { Link } from 'react-router-dom'
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  Plus,
  Layers,
  Radar,
  Shield,
} from 'lucide-react'
import { useWorkbenchDashboard } from '../hooks/useFdeEngagements'
import {
  EngagementStage,
  INDUSTRY_LABELS,
  MEETING_TYPE_LABELS,
  STAGE_COLORS,
  STAGE_LABELS,
} from '../types/fde'

const STAGES: EngagementStage[] = ['DISCOVERY', 'ANALYSIS', 'ARCHITECTURE', 'POC', 'ROLLOUT']

export default function WorkbenchHome() {
  const { data, isLoading } = useWorkbenchDashboard()

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="animate-pulse space-y-4">
          <div className="h-24 bg-gray-200 rounded-2xl" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="h-64 bg-gray-200 rounded-2xl" />
            <div className="h-64 bg-gray-200 rounded-2xl" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* 상단 KPI 카드 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">진행 중 고객 과제</span>
            <Briefcase size={16} className="text-blue-600" />
          </div>
          <div className="text-2xl font-extrabold text-gray-900 mt-2">
            {data?.activeEngagementCount ?? 0}
            <span className="text-xs font-medium text-gray-400 ml-1">/ 전체 {data?.totalEngagementCount ?? 0}</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">예정 미팅</span>
            <Calendar size={16} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-extrabold text-gray-900 mt-2">{data?.upcomingMeetingCount ?? 0}</div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500">미완료 액션</span>
            <Clock size={16} className="text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-gray-900 mt-2">{data?.openActionCount ?? 0}</div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs flex flex-col justify-between">
          <span className="text-xs font-semibold text-gray-500">빠른 실행</span>
          <Link
            to="/engagements"
            className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            신규 고객 과제 시작
          </Link>
        </div>
      </div>

      {/* 단계별 파이프라인 요약 */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-gray-900">과제 단계 파이프라인 (진행 중)</h2>
          <Link to="/engagements" className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1">
            전체 과제 보기 <ArrowRight size={13} />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {STAGES.map((stage) => (
            <div key={stage} className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 text-center">
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STAGE_COLORS[stage]}`}>
                {STAGE_LABELS[stage]}
              </span>
              <div className="text-xl font-extrabold text-gray-900 mt-1.5">
                {data?.stageDistribution?.[stage] ?? 0}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 중단: 최근 고객 과제 + 예정 미팅 / 마감 임박 액션 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 최근 고객 과제 */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900">최근 고객 AX 과제</h2>
            <Link to="/engagements" className="text-xs font-semibold text-blue-600 hover:underline">
              관리하기
            </Link>
          </div>

          {!data?.recentEngagements?.length ? (
            <div className="rounded-xl border border-dashed border-gray-300 p-8 text-center">
              <p className="text-sm font-semibold text-gray-700">등록된 고객 과제가 아직 없습니다.</p>
              <p className="text-xs text-gray-500 mt-1">
                첫 고객 AX 과제를 만들고 이해관계자·미팅·업무분석·Agentic 아키텍처 설계를 시작하세요.
              </p>
              <Link
                to="/engagements"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={14} /> 첫 과제 등록하기
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.recentEngagements.map((eng) => (
                <Link
                  key={eng.id}
                  to={`/engagements/${eng.id}`}
                  className="rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:bg-blue-50/30 transition-all flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-700 truncate">
                        {eng.clientName} · {INDUSTRY_LABELS[eng.industry] ?? eng.industry}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${STAGE_COLORS[eng.stage]}`}>
                        {STAGE_LABELS[eng.stage]}
                      </span>
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm mt-1 line-clamp-1">{eng.title}</h3>
                    {eng.objective && (
                      <p className="text-xs text-gray-500 mt-1 line-clamp-2">{eng.objective}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-gray-500 pt-2 border-t border-gray-100">
                    <span>
                      이해관계자 {eng.stakeholderCount} · 미팅 {eng.meetingCount} · 액션 {eng.openActionCount}
                    </span>
                    {eng.anonymizeForAi && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium" title="AI 전송 시 가명 처리">
                        <Shield size={11} /> 가명
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* 우측: 미팅 & 마감 임박 액션 */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Calendar size={15} className="text-indigo-600" />
              예정 · 최근 미팅
            </h2>
            {!data?.upcomingMeetings?.length ? (
              <p className="text-xs text-gray-400 py-4 text-center">등록된 미팅이 없습니다.</p>
            ) : (
              <div className="space-y-2.5">
                {data.upcomingMeetings.slice(0, 5).map((m) => (
                  <Link
                    key={m.id}
                    to={`/engagements/${m.engagementId}`}
                    className="block rounded-xl border border-gray-100 bg-gray-50/70 p-3 hover:border-indigo-200 transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px] text-gray-500">
                      <span className="font-semibold text-indigo-700 truncate">{m.clientName}</span>
                      <span>{new Date(m.meetingDate).toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' })}</span>
                    </div>
                    <div className="text-xs font-bold text-gray-900 mt-0.5 truncate">{m.title}</div>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-gray-500">
                      <span>{MEETING_TYPE_LABELS[m.meetingType] ?? m.meetingType}</span>
                      {m.analyzed && (
                        <span className="text-emerald-600 font-semibold">AI 정리 완료</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <CheckCircle2 size={15} className="text-amber-600" />
              마감 임박 · 미완료 액션
            </h2>
            {!data?.urgentActions?.length ? (
              <p className="text-xs text-gray-400 py-4 text-center">미완료 액션이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {data.urgentActions.slice(0, 6).map((a) => (
                  <Link
                    key={a.id}
                    to={`/engagements/${a.engagementId}`}
                    className="block rounded-xl border border-gray-100 p-2.5 hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-900 truncate">{a.title}</span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          a.priority === 'HIGH'
                            ? 'bg-rose-100 text-rose-700'
                            : a.priority === 'MEDIUM'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {a.priority}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-gray-500 mt-1">
                      <span className="truncate">{a.clientName} · {a.ownerType}</span>
                      <span>{a.dueDate ?? '기한 미정'}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 보조 리소스 바로가기 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          to="/patterns"
          className="bg-white rounded-2xl border border-gray-200 p-4 hover:border-indigo-300 transition-colors flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <Layers size={18} />
            </div>
            <div>
              <div className="text-sm font-bold text-gray-900">아키텍처 패턴 & 버전 아카이브</div>
              <div className="text-xs text-gray-500">OSS / AWS·Azure·GCP / GCP+OSS 레퍼런스 및 과거 제안 이력 검색</div>
            </div>
          </div>
          <ArrowRight size={16} className="text-gray-400" />
        </Link>

        <Link
          to="/radar"
          className="bg-white rounded-2xl border border-gray-200 p-4 hover:border-emerald-300 transition-colors flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <Radar size={18} />
            </div>
            <div>
              <div className="text-sm font-bold text-gray-900">인더스트리 레이더 (시장 인텔리전스)</div>
              <div className="text-xs text-gray-500">고객 미팅 브리프·아키텍처 제안에 활용되는 최신 AI 산업 신호</div>
            </div>
          </div>
          <ArrowRight size={16} className="text-gray-400" />
        </Link>
      </div>
    </div>
  )
}
