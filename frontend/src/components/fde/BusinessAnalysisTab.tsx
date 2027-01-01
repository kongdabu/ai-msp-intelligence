import { useState } from 'react'
import {
  GitBranch,
  Target,
  FileCheck2,
  Plus,
  Trash2,
  Sparkles,
  CheckSquare,
  Square,
} from 'lucide-react'
import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import {
  useBusinessProcesses,
  useCreateProcess,
  useCreateRequirement,
  useCreateUseCase,
  useDeleteProcess,
  useDeleteRequirement,
  useDeleteUseCase,
  useGenerateRequirements,
  useGenerateUseCases,
  useRequirements,
  useUpdateUseCase,
  useUseCases,
} from '../../hooks/useFdeAnalysis'
import {
  InfluenceLevel,
  PRIORITY_TIER_COLORS,
  PRIORITY_TIER_LABELS,
  REQ_TYPE_LABELS,
  RequirementPriority,
  RequirementType,
  USE_CASE_CATEGORY_LABELS,
  UseCase,
  UseCaseCategory,
} from '../../types/fde'

interface Props {
  engagementId: number
}

export default function BusinessAnalysisTab({ engagementId }: Props) {
  const [subTab, setSubTab] = useState<'processes' | 'usecases' | 'requirements'>('processes')
  const [reqTypeFilter, setReqTypeFilter] = useState<string>('')

  const { data: processes = [] } = useBusinessProcesses(engagementId)
  const { data: useCases = [] } = useUseCases(engagementId)
  const { data: requirements = [] } = useRequirements(engagementId)

  const createProcess = useCreateProcess(engagementId)
  const deleteProcess = useDeleteProcess(engagementId)
  const createUseCase = useCreateUseCase(engagementId)
  const updateUseCase = useUpdateUseCase(engagementId)
  const deleteUseCase = useDeleteUseCase(engagementId)
  const generateUseCases = useGenerateUseCases(engagementId)
  const createRequirement = useCreateRequirement(engagementId)
  const deleteRequirement = useDeleteRequirement(engagementId)
  const generateRequirements = useGenerateRequirements(engagementId)

  const [procForm, setProcForm] = useState({
    name: '',
    ownerRole: '',
    currentSystem: '',
    avgDuration: '',
    dataSources: '',
    painPoints: '',
  })

  const [ucForm, setUcForm] = useState({
    title: '',
    category: 'AGENT' as UseCaseCategory,
    targetProcess: '',
    description: '',
    expectedEffect: '',
    businessValueScore: 4,
    feasibilityScore: 4,
    dataReadiness: 'MEDIUM' as InfluenceLevel,
    regulatoryRisk: 'MEDIUM' as InfluenceLevel,
  })

  const [reqForm, setReqForm] = useState({
    reqType: 'FUNCTIONAL' as RequirementType,
    title: '',
    description: '',
    acceptanceCriteria: '',
    priority: 'MUST' as RequirementPriority,
    sourceTrace: '',
  })

  const handleAddProcess = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!procForm.name.trim()) return
    await createProcess.mutateAsync(procForm)
    setProcForm({ name: '', ownerRole: '', currentSystem: '', avgDuration: '', dataSources: '', painPoints: '' })
  }

  const handleAddUseCase = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ucForm.title.trim()) return
    await createUseCase.mutateAsync({ ...ucForm, selectedForArch: true })
    setUcForm({
      title: '',
      category: 'AGENT',
      targetProcess: '',
      description: '',
      expectedEffect: '',
      businessValueScore: 4,
      feasibilityScore: 4,
      dataReadiness: 'MEDIUM',
      regulatoryRisk: 'MEDIUM',
    })
  }

  const toggleSelectForArch = (u: UseCase) => {
    void updateUseCase.mutateAsync({
      useCaseId: u.id,
      payload: {
        title: u.title,
        category: u.category,
        description: u.description,
        targetProcess: u.targetProcess,
        expectedEffect: u.expectedEffect,
        businessValueScore: u.businessValueScore,
        feasibilityScore: u.feasibilityScore,
        dataReadiness: u.dataReadiness,
        regulatoryRisk: u.regulatoryRisk,
        selectedForArch: !u.selectedForArch,
      },
    })
  }

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reqForm.title.trim()) return
    await createRequirement.mutateAsync(reqForm)
    setReqForm({
      reqType: 'FUNCTIONAL',
      title: '',
      description: '',
      acceptanceCriteria: '',
      priority: 'MUST',
      sourceTrace: '',
    })
  }

  const matrixData = useCases.map((u) => ({
    x: u.feasibilityScore,
    y: u.businessValueScore,
    z: u.selectedForArch ? 240 : 120,
    title: u.title,
    tier: PRIORITY_TIER_LABELS[u.priorityTier],
  }))

  const filteredRequirements = reqTypeFilter
    ? requirements.filter((r) => r.reqType === reqTypeFilter)
    : requirements

  return (
    <div className="space-y-5">
      {/* 서브 탭 */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('processes')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'processes' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <GitBranch size={14} /> As-Is 업무 프로세스 ({processes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('usecases')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'usecases' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Target size={14} /> AX 유스케이스 & 매트릭스 ({useCases.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requirements')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              subTab === 'requirements' ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <FileCheck2 size={14} /> 요구사항 정의 ({requirements.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={generateUseCases.isPending}
            onClick={() => {
              setSubTab('usecases')
              void generateUseCases.mutateAsync()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles size={13} />
            {generateUseCases.isPending ? 'AI 발굴 중...' : 'AI 유스케이스 발굴'}
          </button>
          <button
            type="button"
            disabled={generateRequirements.isPending}
            onClick={() => {
              setSubTab('requirements')
              void generateRequirements.mutateAsync()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
          >
            <Sparkles size={13} />
            {generateRequirements.isPending ? 'AI 생성 중...' : 'AI 요구사항 초안'}
          </button>
        </div>
      </div>

      {/* 1) As-Is 업무 프로세스 */}
      {subTab === 'processes' && (
        <div className="space-y-4">
          <form onSubmit={handleAddProcess} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
            <div className="text-xs font-bold text-gray-800">As-Is 업무 단계 추가 (레거시 시스템 · 병목 기록)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <input
                required
                value={procForm.name}
                onChange={(e) => setProcForm({ ...procForm, name: e.target.value })}
                placeholder="업무 단계명 * (예: 여신 신청서류 접수)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={procForm.ownerRole}
                onChange={(e) => setProcForm({ ...procForm, ownerRole: e.target.value })}
                placeholder="담당 부서/역할 (예: 기업심사역)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={procForm.currentSystem}
                onChange={(e) => setProcForm({ ...procForm, currentSystem: e.target.value })}
                placeholder="사용 시스템 (예: 코어뱅킹, ECM)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={procForm.avgDuration}
                onChange={(e) => setProcForm({ ...procForm, avgDuration: e.target.value })}
                placeholder="소요 시간/빈도 (예: 건당 40분, 일 200건)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                value={procForm.dataSources}
                onChange={(e) => setProcForm({ ...procForm, dataSources: e.target.value })}
                placeholder="관련 데이터/문서 (예: PDF 재무제표, 등기부등본, 내부 규정집)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  value={procForm.painPoints}
                  onChange={(e) => setProcForm({ ...procForm, painPoints: e.target.value })}
                  placeholder="핵심 Pain Point / 병목 요인"
                  className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={createProcess.isPending}
                  className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Plus size={14} /> 추가
                </button>
              </div>
            </div>
          </form>

          {processes.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-8 text-center text-xs text-gray-500">
              등록된 As-Is 업무 프로세스가 없습니다. 현업 인터뷰 내용을 바탕으로 단계별 프로세스와 레거시 시스템을 정리해 두면 AI 유스케이스와 아키텍처 설계 정확도가 크게 높아집니다.
            </div>
          ) : (
            <div className="space-y-2.5">
              {processes.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl border border-gray-200 p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <span className="shrink-0 w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-extrabold text-xs flex items-center justify-center">
                      {p.stepOrder}
                    </span>
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-gray-900 text-sm">{p.name}</span>
                        {p.ownerRole && <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{p.ownerRole}</span>}
                        {p.currentSystem && <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] text-blue-700">시스템: {p.currentSystem}</span>}
                        {p.avgDuration && <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">{p.avgDuration}</span>}
                      </div>
                      {p.dataSources && <div className="text-xs text-gray-500">데이터: {p.dataSources}</div>}
                      {p.painPoints && (
                        <div className="text-xs text-rose-800 bg-rose-50/70 border border-rose-100 rounded-lg px-3 py-1.5">
                          Pain Point: {p.painPoints}
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteProcess.mutateAsync(p.id)}
                    className="text-gray-400 hover:text-rose-600 p-1"
                    aria-label="프로세스 삭제"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2) AX 유스케이스 & 2x2 우선순위 매트릭스 */}
      {subTab === 'usecases' && (
        <div className="space-y-5">
          {/* 2x2 우선순위 매트릭스 */}
          {useCases.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-200 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-sm font-bold text-gray-900">2×2 우선순위 매트릭스 (가치 × 실현 가능성)</h3>
                  <p className="text-xs text-gray-500">우상단(4~5점)이 Quick Win 최우선 PoC 후보입니다.</p>
                </div>
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg">
                  아키텍처 설계 포함: {useCases.filter((u) => u.selectedForArch).length} / {useCases.length}건
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 15, right: 20, bottom: 15, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" dataKey="x" domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} name="실현 가능성" />
                    <YAxis type="number" dataKey="y" domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} name="비즈니스 가치" />
                    <ZAxis type="number" dataKey="z" range={[100, 260]} />
                    <ReferenceLine x={3.5} stroke="#94a3b8" strokeDasharray="4 4" />
                    <ReferenceLine y={3.5} stroke="#94a3b8" strokeDasharray="4 4" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      formatter={(_value, name) => [String(_value), name === 'x' ? '실현 가능성' : '비즈니스 가치']}
                      labelFormatter={(_label, payload) => {
                        const first = payload?.[0]?.payload as { title?: string; tier?: string } | undefined
                        return first ? `${first.title ?? ''} (${first.tier ?? ''})` : ''
                      }}
                    />
                    <Scatter data={matrixData} fill="#4f46e5" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* 수동 유스케이스 추가 폼 */}
          <form onSubmit={handleAddUseCase} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2.5">
            <div className="text-xs font-bold text-gray-800">유스케이스 수동 추가</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <input
                required
                value={ucForm.title}
                onChange={(e) => setUcForm({ ...ucForm, title: e.target.value })}
                placeholder="유스케이스 제목 *"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <select
                value={ucForm.category}
                onChange={(e) => setUcForm({ ...ucForm, category: e.target.value as UseCaseCategory })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                {(Object.keys(USE_CASE_CATEGORY_LABELS) as UseCaseCategory[]).map((k) => (
                  <option key={k} value={k}>{USE_CASE_CATEGORY_LABELS[k]}</option>
                ))}
              </select>
              <div className="flex items-center gap-2 text-xs bg-gray-50 rounded-xl px-3 py-1.5 border border-gray-200">
                <span className="font-semibold text-gray-600">가치</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={ucForm.businessValueScore}
                  onChange={(e) => setUcForm({ ...ucForm, businessValueScore: Number(e.target.value) })}
                  className="w-12 rounded border border-gray-300 px-1.5 py-0.5 text-center bg-white"
                />
                <span className="font-semibold text-gray-600">실현</span>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={ucForm.feasibilityScore}
                  onChange={(e) => setUcForm({ ...ucForm, feasibilityScore: Number(e.target.value) })}
                  className="w-12 rounded border border-gray-300 px-1.5 py-0.5 text-center bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={createUseCase.isPending}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus size={14} /> 유스케이스 추가
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={ucForm.description}
                onChange={(e) => setUcForm({ ...ucForm, description: e.target.value })}
                placeholder="적용 방식 설명"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={ucForm.expectedEffect}
                onChange={(e) => setUcForm({ ...ucForm, expectedEffect: e.target.value })}
                placeholder="기대효과 (예: 처리시간 45% 절감)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
            </div>
          </form>

          {/* 유스케이스 카드 목록 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {useCases.map((u) => (
              <div
                key={u.id}
                className={`bg-white rounded-2xl border p-4 space-y-2.5 transition-all ${
                  u.selectedForArch ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-gray-200 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${PRIORITY_TIER_COLORS[u.priorityTier]}`}>
                        {PRIORITY_TIER_LABELS[u.priorityTier]}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                        {USE_CASE_CATEGORY_LABELS[u.category] ?? u.category}
                      </span>
                    </div>
                    <h4 className="font-bold text-gray-900 text-sm">{u.title}</h4>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSelectForArch(u)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                      title="3단계 아키텍처 설계 포함 여부"
                    >
                      {u.selectedForArch ? <CheckSquare size={13} /> : <Square size={13} />}
                      설계 포함
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteUseCase.mutateAsync(u.id)}
                      className="text-gray-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                {u.description && <p className="text-xs text-gray-600 leading-relaxed">{u.description}</p>}
                {u.expectedEffect && (
                  <div className="text-xs font-medium text-emerald-800 bg-emerald-50 rounded-lg px-2.5 py-1.5">
                    기대효과: {u.expectedEffect}
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-gray-500 pt-1 border-t border-gray-100">
                  <span>가치 <strong>{u.businessValueScore}/5</strong></span>
                  <span>실현 <strong>{u.feasibilityScore}/5</strong></span>
                  <span>데이터 준비: {u.dataReadiness}</span>
                  <span>규제 리스크: {u.regulatoryRisk}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3) 요구사항 정의 */}
      {subTab === 'requirements' && (
        <div className="space-y-4">
          <form onSubmit={handleAddRequirement} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2.5">
            <div className="text-xs font-bold text-gray-800">요구사항 수동 추가</div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={reqForm.reqType}
                onChange={(e) => setReqForm({ ...reqForm, reqType: e.target.value as RequirementType })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                {(Object.keys(REQ_TYPE_LABELS) as RequirementType[]).map((k) => (
                  <option key={k} value={k}>{REQ_TYPE_LABELS[k]}</option>
                ))}
              </select>
              <input
                required
                value={reqForm.title}
                onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
                placeholder="요구사항 제목 *"
                className="sm:col-span-2 rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <select
                value={reqForm.priority}
                onChange={(e) => setReqForm({ ...reqForm, priority: e.target.value as RequirementPriority })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="MUST">필수 (MUST)</option>
                <option value="SHOULD">권장 (SHOULD)</option>
                <option value="COULD">선택 (COULD)</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={reqForm.description}
                onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })}
                placeholder="상세 명세"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={reqForm.acceptanceCriteria}
                onChange={(e) => setReqForm({ ...reqForm, acceptanceCriteria: e.target.value })}
                placeholder="수용 기준 (예: P95 응답 3초 이하)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  value={reqForm.sourceTrace}
                  onChange={(e) => setReqForm({ ...reqForm, sourceTrace: e.target.value })}
                  placeholder="출처 추적 (예: 1차 인터뷰)"
                  className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={createRequirement.isPending}
                  className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-700"
                >
                  <Plus size={14} /> 추가
                </button>
              </div>
            </div>
          </form>

          {/* 유형 필터 */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setReqTypeFilter('')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                reqTypeFilter === '' ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600'
              }`}
            >
              전체 ({requirements.length})
            </button>
            {(Object.keys(REQ_TYPE_LABELS) as RequirementType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setReqTypeFilter(t)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  reqTypeFilter === t ? 'bg-violet-600 text-white' : 'bg-white border border-gray-200 text-gray-600'
                }`}
              >
                {REQ_TYPE_LABELS[t]} ({requirements.filter((r) => r.reqType === t).length})
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {filteredRequirements.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">
                등록된 요구사항이 없습니다. 상단 "AI 요구사항 초안" 버튼으로 선택된 유스케이스 기반 초안을 자동 생성할 수 있습니다.
              </div>
            ) : (
              filteredRequirements.map((r) => (
                <div key={r.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-violet-700 bg-violet-50 px-2 py-0.5 rounded">
                        {r.reqCode}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {REQ_TYPE_LABELS[r.reqType] ?? r.reqType}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          r.priority === 'MUST' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {r.priority}
                      </span>
                      <span className="text-sm font-bold text-gray-900">{r.title}</span>
                    </div>
                    {r.description && <p className="text-xs text-gray-600 leading-relaxed">{r.description}</p>}
                    <div className="flex flex-wrap gap-3 text-[11px] text-gray-500 pt-0.5">
                      {r.acceptanceCriteria && <span>수용 기준: <strong className="text-gray-700">{r.acceptanceCriteria}</strong></span>}
                      {r.sourceTrace && <span>출처: {r.sourceTrace}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteRequirement.mutateAsync(r.id)}
                    className="text-gray-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
