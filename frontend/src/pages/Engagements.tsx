import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Shield, Briefcase, Calendar, Users, CheckSquare, X } from 'lucide-react'
import { useCreateEngagement, useEngagements } from '../hooks/useFdeEngagements'
import {
  CLOUD_PREFERENCE_LABELS,
  CloudPreference,
  EngagementIndustry,
  EngagementPayload,
  EngagementStage,
  INDUSTRY_LABELS,
  NETWORK_POLICY_LABELS,
  NetworkPolicy,
  STAGE_COLORS,
  STAGE_LABELS,
} from '../types/fde'

const INITIAL_FORM: EngagementPayload = {
  clientName: '',
  clientAlias: '',
  industry: 'FINANCE',
  title: '',
  objective: '',
  stage: 'DISCOVERY',
  status: 'ACTIVE',
  cloudPreference: 'UNDECIDED',
  networkPolicy: 'VPC_PRIVATE',
  anonymizeForAi: true,
  targetStartDate: '',
  targetEndDate: '',
  notes: '',
}

export default function Engagements() {
  const navigate = useNavigate()
  const [stageFilter, setStageFilter] = useState<string>('')
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState<EngagementPayload>(INITIAL_FORM)

  const { data: engagements = [], isLoading } = useEngagements(
    stageFilter ? { stage: stageFilter } : undefined
  )
  const createMutation = useCreateEngagement()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.clientName.trim() || !form.title.trim()) return
    const created = await createMutation.mutateAsync({
      ...form,
      targetStartDate: form.targetStartDate || null,
      targetEndDate: form.targetEndDate || null,
    })
    setForm(INITIAL_FORM)
    setShowModal(false)
    navigate(`/engagements/${created.id}`)
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* 상단 필터 및 신규 등록 버튼 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStageFilter('')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              stageFilter === '' ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            전체 ({engagements.length})
          </button>
          {(Object.keys(STAGE_LABELS) as EngagementStage[]).map((stage) => (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter(stage)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                stageFilter === stage
                  ? 'bg-blue-600 text-white'
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {STAGE_LABELS[stage]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 shadow-xs transition-colors"
        >
          <Plus size={15} />
          신규 고객 과제
        </button>
      </div>

      {/* 과제 카드 목록 */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 rounded-2xl bg-gray-200 animate-pulse" />
          ))}
        </div>
      ) : engagements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center">
          <Briefcase size={32} className="mx-auto text-gray-300 mb-3" />
          <div className="text-sm font-bold text-gray-800">표시할 고객 과제가 없습니다</div>
          <p className="text-xs text-gray-500 mt-1">
            신규 고객 AX 과제를 등록하여 고객 Facing, 업무 분석, Agentic 아키텍처 설계를 시작하세요.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={14} /> 과제 등록하기
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {engagements.map((eng) => (
            <Link
              key={eng.id}
              to={`/engagements/${eng.id}`}
              className="bg-white rounded-2xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-blue-700 truncate">
                    {eng.clientName} · {INDUSTRY_LABELS[eng.industry] ?? eng.industry}
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${STAGE_COLORS[eng.stage]}`}>
                    {STAGE_LABELS[eng.stage]}
                  </span>
                </div>
                <h3 className="text-base font-bold text-gray-900 mt-1.5 line-clamp-1">{eng.title}</h3>
                <p className="text-xs text-gray-500 mt-1.5 line-clamp-2 min-h-[2rem]">
                  {eng.objective || '과제 목표가 아직 입력되지 않았습니다.'}
                </p>

                <div className="flex flex-wrap gap-1.5 mt-3">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {CLOUD_PREFERENCE_LABELS[eng.cloudPreference] ?? eng.cloudPreference}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                    {NETWORK_POLICY_LABELS[eng.networkPolicy] ?? eng.networkPolicy}
                  </span>
                  {eng.anonymizeForAi && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <Shield size={10} /> AI 가명처리
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-xs text-gray-500">
                <span className="inline-flex items-center gap-1">
                  <Users size={13} /> {eng.stakeholderCount}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar size={13} /> {eng.meetingCount}
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckSquare size={13} /> 미완료 {eng.openActionCount}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* 신규 과제 생성 모달 */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
              <h2 className="text-base font-bold text-gray-900">신규 고객 AX 과제 등록</h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">고객사명 *</label>
                  <input
                    required
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    placeholder="예: OO은행"
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">AI 전송용 가명 (선택)</label>
                  <input
                    value={form.clientAlias ?? ''}
                    onChange={(e) => setForm({ ...form, clientAlias: e.target.value })}
                    placeholder="예: 시중은행-A (비우면 자동 생성)"
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">과제명 *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="예: 기업여신 심사 Agentic AI 구축"
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">과제 목표 및 배경</label>
                <textarea
                  rows={3}
                  value={form.objective ?? ''}
                  onChange={(e) => setForm({ ...form, objective: e.target.value })}
                  placeholder="고객이 달성하고자 하는 비즈니스 목표, 주요 범위, 제약사항을 간략히 입력하세요."
                  className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">산업군</label>
                  <select
                    value={form.industry}
                    onChange={(e) => setForm({ ...form, industry: e.target.value as EngagementIndustry })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {(Object.keys(INDUSTRY_LABELS) as EngagementIndustry[]).map((k) => (
                      <option key={k} value={k}>{INDUSTRY_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">현재 단계</label>
                  <select
                    value={form.stage}
                    onChange={(e) => setForm({ ...form, stage: e.target.value as EngagementStage })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {(Object.keys(STAGE_LABELS) as EngagementStage[]).map((k) => (
                      <option key={k} value={k}>{STAGE_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">선호 인프라 / 클라우드</label>
                  <select
                    value={form.cloudPreference}
                    onChange={(e) => setForm({ ...form, cloudPreference: e.target.value as CloudPreference })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {(Object.keys(CLOUD_PREFERENCE_LABELS) as CloudPreference[]).map((k) => (
                      <option key={k} value={k}>{CLOUD_PREFERENCE_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">망분리 · 보안 정책</label>
                  <select
                    value={form.networkPolicy}
                    onChange={(e) => setForm({ ...form, networkPolicy: e.target.value as NetworkPolicy })}
                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm bg-white"
                  >
                    {(Object.keys(NETWORK_POLICY_LABELS) as NetworkPolicy[]).map((k) => (
                      <option key={k} value={k}>{NETWORK_POLICY_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.anonymizeForAi}
                  onChange={(e) => setForm({ ...form, anonymizeForAi: e.target.checked })}
                  className="rounded text-emerald-600"
                />
                <div className="text-xs">
                  <div className="font-bold text-emerald-900">AI 호출 시 고객사명·이해관계자 실명 자동 가명 처리</div>
                  <div className="text-emerald-700">Gemini API 전송 전 고객사명과 인명을 가명으로 치환합니다.</div>
                </div>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {createMutation.isPending ? '등록 중...' : '과제 생성'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
