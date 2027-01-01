import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Layers, Archive, Search, Plus, Trash2, ExternalLink } from 'lucide-react'
import {
  useArchitectureArchive,
  useArchitecturePatterns,
  useCreatePattern,
  useDeletePattern,
} from '../hooks/useFdeArchitecture'
import {
  ARCH_STACK_LABELS,
  ARCH_STATUS_COLORS,
  ARCH_STATUS_LABELS,
  ArchitectureRevision,
  INDUSTRY_LABELS,
} from '../types/fde'
import MermaidDiagram from '../components/common/MermaidDiagram'

const STACK_FILTER_OPTIONS = [
  '',
  'OSS_OPTIMAL',
  'GCP_OSS_HYBRID',
  'AWS_NATIVE',
  'AZURE_NATIVE',
  'GCP_NATIVE',
]

export default function PatternsArchive() {
  const [tab, setTab] = useState<'patterns' | 'archive'>('patterns')
  const [stackFilter, setStackFilter] = useState('')
  const [archiveKeyword, setArchiveKeyword] = useState('')
  const [archiveStack, setArchiveStack] = useState('')
  const [archiveStatus, setArchiveStatus] = useState('')
  const [previewRevision, setPreviewRevision] = useState<ArchitectureRevision | null>(null)

  const { data: patterns = [] } = useArchitecturePatterns(stackFilter || undefined)
  const { data: archiveRevisions = [] } = useArchitectureArchive({
    keyword: archiveKeyword,
    stackType: archiveStack,
    status: archiveStatus,
  })
  const createPattern = useCreatePattern()
  const deletePattern = useDeletePattern()

  const [showNewPattern, setShowNewPattern] = useState(false)
  const [pForm, setPForm] = useState({
    name: '',
    stackType: 'GCP_OSS_HYBRID',
    category: 'AGENTIC_WORKFLOW',
    summary: '',
    componentsText: '',
    prosCons: '',
    suitableIndustries: '금융, 공공',
    mermaidTemplate: '',
  })

  const handleAddPattern = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pForm.name.trim() || !pForm.summary.trim()) return
    await createPattern.mutateAsync({
      name: pForm.name,
      stackType: pForm.stackType,
      category: pForm.category,
      summary: pForm.summary,
      components: pForm.componentsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      prosCons: pForm.prosCons || null,
      suitableIndustries: pForm.suitableIndustries || null,
      mermaidTemplate: pForm.mermaidTemplate || null,
    })
    setShowNewPattern(false)
    setPForm({
      name: '',
      stackType: 'GCP_OSS_HYBRID',
      category: 'AGENTIC_WORKFLOW',
      summary: '',
      componentsText: '',
      prosCons: '',
      suitableIndustries: '금융, 공공',
      mermaidTemplate: '',
    })
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5">
      {/* 상단 탭 전환 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('patterns')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'patterns' ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Layers size={14} /> 레퍼런스 패턴 라이브러리 ({patterns.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('archive')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'archive' ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Archive size={14} /> 전체 고객 아키텍처 버전 아카이브 ({archiveRevisions.length})
          </button>
        </div>

        {tab === 'patterns' && (
          <button
            type="button"
            onClick={() => setShowNewPattern((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus size={14} /> 패턴 추가
          </button>
        )}
      </div>

      {/* 탭 1: 레퍼런스 패턴 라이브러리 */}
      {tab === 'patterns' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {STACK_FILTER_OPTIONS.map((st) => (
              <button
                key={st || 'ALL'}
                type="button"
                onClick={() => setStackFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  stackFilter === st ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-600'
                }`}
              >
                {st ? ARCH_STACK_LABELS[st] : '전체 스택'}
              </button>
            ))}
          </div>

          {showNewPattern && (
            <form onSubmit={handleAddPattern} className="bg-white rounded-2xl border border-indigo-200 p-5 space-y-3 text-xs">
              <div className="font-bold text-gray-900">신규 레퍼런스 아키텍처 패턴 등록</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  required
                  value={pForm.name}
                  onChange={(e) => setPForm({ ...pForm, name: e.target.value })}
                  placeholder="패턴명 *"
                  className="rounded-xl border border-gray-300 px-3 py-2"
                />
                <select
                  value={pForm.stackType}
                  onChange={(e) => setPForm({ ...pForm, stackType: e.target.value })}
                  className="rounded-xl border border-gray-300 px-3 py-2 bg-white"
                >
                  {STACK_FILTER_OPTIONS.filter(Boolean).map((st) => (
                    <option key={st} value={st}>{ARCH_STACK_LABELS[st]}</option>
                  ))}
                </select>
                <input
                  value={pForm.componentsText}
                  onChange={(e) => setPForm({ ...pForm, componentsText: e.target.value })}
                  placeholder="핵심 컴포넌트 (쉼표 구분: GKE, LangGraph, LiteLLM)"
                  className="rounded-xl border border-gray-300 px-3 py-2"
                />
              </div>
              <textarea
                required
                rows={2}
                value={pForm.summary}
                onChange={(e) => setPForm({ ...pForm, summary: e.target.value })}
                placeholder="패턴 개요 및 적용 시나리오 *"
                className="w-full rounded-xl border border-gray-300 p-2.5"
              />
              <textarea
                rows={3}
                value={pForm.mermaidTemplate}
                onChange={(e) => setPForm({ ...pForm, mermaidTemplate: e.target.value })}
                placeholder="Mermaid 다이어그램 템플릿 (선택)"
                className="w-full rounded-xl border border-gray-300 p-2.5 font-mono"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewPattern(false)} className="px-3 py-1.5 rounded-lg border">취소</button>
                <button type="submit" className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold">저장</button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {patterns.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-indigo-100 text-indigo-800 px-2.5 py-0.5 text-[10px] font-bold">
                        {ARCH_STACK_LABELS[p.stackType] ?? p.stackType}
                      </span>
                      <span className="rounded bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] font-semibold">
                        {p.category}
                      </span>
                      {p.suitableIndustries && (
                        <span className="text-[11px] text-gray-500">적합: {p.suitableIndustries}</span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold text-gray-900 mt-1.5">{p.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deletePattern.mutateAsync(p.id)}
                    className="text-gray-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <p className="text-xs text-gray-600 leading-relaxed">{p.summary}</p>

                {p.components.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {p.components.map((c, idx) => (
                      <span key={idx} className="rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700">
                        {c}
                      </span>
                    ))}
                  </div>
                )}

                {p.prosCons && (
                  <div className="text-xs text-gray-600 bg-gray-50 rounded-xl p-3">{p.prosCons}</div>
                )}

                {p.mermaidTemplate && <MermaidDiagram code={p.mermaidTemplate} title="참조 아키텍처 다이어그램" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 탭 2: 전체 과제 아키텍처 이력 아카이브 검색 */}
      {tab === 'archive' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap gap-2.5 items-center">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
              <input
                value={archiveKeyword}
                onChange={(e) => setArchiveKeyword(e.target.value)}
                placeholder="키워드 검색 (고객사, 질문 원문, LangGraph, 망분리, 비용 등)"
                className="w-full rounded-xl border border-gray-300 pl-8 pr-3 py-2 text-xs"
              />
            </div>
            <select
              value={archiveStack}
              onChange={(e) => setArchiveStack(e.target.value)}
              className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">전체 스택</option>
              {STACK_FILTER_OPTIONS.filter(Boolean).map((st) => (
                <option key={st} value={st}>{ARCH_STACK_LABELS[st]}</option>
              ))}
            </select>
            <select
              value={archiveStatus}
              onChange={(e) => setArchiveStatus(e.target.value)}
              className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
            >
              <option value="">전체 상태</option>
              {(Object.keys(ARCH_STATUS_LABELS) as Array<keyof typeof ARCH_STATUS_LABELS>).map((st) => (
                <option key={st} value={st}>{ARCH_STATUS_LABELS[st]}</option>
              ))}
            </select>
          </div>

          {archiveRevisions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-10 text-center text-xs text-gray-500">
              검색 조건에 맞는 아키텍처 버전 이력이 없습니다.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 space-y-2.5">
                {archiveRevisions.map((r) => (
                  <div
                    key={r.id}
                    onClick={() => setPreviewRevision(r)}
                    className={`bg-white rounded-xl border p-4 cursor-pointer transition-all space-y-1.5 ${
                      previewRevision?.id === r.id ? 'border-indigo-500 ring-1 ring-indigo-200' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-blue-700">
                        {r.clientName} · {r.industry ? (INDUSTRY_LABELS[r.industry as keyof typeof INDUSTRY_LABELS] ?? r.industry) : ''}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${ARCH_STATUS_COLORS[r.status]}`}>
                        v{r.versionNo} {ARCH_STATUS_LABELS[r.status]}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-gray-900">{r.title}</div>
                    <div className="text-[11px] text-indigo-700 font-semibold">
                      {ARCH_STACK_LABELS[r.recommendedOption ?? ''] ?? r.recommendedOption}
                    </div>
                    {r.userPrompt && (
                      <p className="text-[11px] text-gray-500 line-clamp-2">질문/현황: {r.userPrompt}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="lg:col-span-7">
                {!previewRevision ? (
                  <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-xs text-gray-400">
                    좌측에서 과거 아키텍처 버전을 클릭하면 상세설계서와 질문 이력을 바로 참고할 수 있습니다.
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-3">
                      <div>
                        <div className="text-xs font-bold text-blue-700">
                          {previewRevision.clientName} — {previewRevision.engagementTitle}
                        </div>
                        <h3 className="text-base font-extrabold text-gray-900 mt-0.5">
                          v{previewRevision.versionNo} {previewRevision.title}
                        </h3>
                      </div>
                      <Link
                        to={`/engagements/${previewRevision.engagementId}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                      >
                        과제 열기 <ExternalLink size={12} />
                      </Link>
                    </div>
                    {previewRevision.userPrompt && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950">
                        <strong>당시 입력 현황/질문:</strong> {previewRevision.userPrompt}
                      </div>
                    )}
                    {previewRevision.mermaidDiagrams[0]?.code && (
                      <MermaidDiagram
                        code={previewRevision.mermaidDiagrams[0].code}
                        title={previewRevision.mermaidDiagrams[0].title}
                      />
                    )}
                    <div className="whitespace-pre-wrap text-xs text-gray-800 leading-relaxed max-h-[520px] overflow-y-auto border-t border-gray-100 pt-3">
                      {previewRevision.detailedDesignMd}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
