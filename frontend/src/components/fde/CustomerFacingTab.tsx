import { useEffect, useState } from 'react'
import {
  Users,
  Calendar,
  CheckSquare,
  Plus,
  Trash2,
  Sparkles,
  FileText,
  Save,
  CheckCircle2,
  AlertTriangle,
  ListChecks,
} from 'lucide-react'
import {
  useActionItems,
  useAnalyzeMeetingNotes,
  useCreateActionItem,
  useCreateMeeting,
  useCreateStakeholder,
  useDeleteActionItem,
  useDeleteMeeting,
  useDeleteStakeholder,
  useGenerateMeetingBrief,
  useMeetings,
  useStakeholders,
  useUpdateActionItem,
  useUpdateMeeting,
} from '../../hooks/useFdeEngagements'
import {
  ACTION_STATUS_LABELS,
  ActionOwnerType,
  ActionPriority,
  ActionStatus,
  InfluenceLevel,
  MEETING_TYPE_LABELS,
  Meeting,
  MeetingType,
  STANCE_COLORS,
  STANCE_LABELS,
  StakeholderStance,
} from '../../types/fde'

interface Props {
  engagementId: number
}

export default function CustomerFacingTab({ engagementId }: Props) {
  const [subTab, setSubTab] = useState<'meetings' | 'stakeholders' | 'actions'>('meetings')

  const { data: stakeholders = [] } = useStakeholders(engagementId)
  const { data: meetings = [] } = useMeetings(engagementId)
  const { data: actions = [] } = useActionItems(engagementId)

  const createStakeholder = useCreateStakeholder(engagementId)
  const deleteStakeholder = useDeleteStakeholder(engagementId)
  const createMeeting = useCreateMeeting(engagementId)
  const updateMeeting = useUpdateMeeting(engagementId)
  const deleteMeeting = useDeleteMeeting(engagementId)
  const generateBrief = useGenerateMeetingBrief(engagementId)
  const analyzeNotes = useAnalyzeMeetingNotes(engagementId)
  const createAction = useCreateActionItem(engagementId)
  const updateAction = useUpdateActionItem(engagementId)
  const deleteAction = useDeleteActionItem(engagementId)

  // 미팅 선택 및 메모 편집 상태
  const [selectedMeetingId, setSelectedMeetingId] = useState<number | null>(null)
  const selectedMeeting: Meeting | undefined =
    meetings.find((m) => m.id === selectedMeetingId) ?? meetings[0]

  const [rawNotesDraft, setRawNotesDraft] = useState('')
  useEffect(() => {
    setRawNotesDraft(selectedMeeting?.rawNotes ?? '')
  }, [selectedMeeting?.id, selectedMeeting?.rawNotes])

  // 신규 이해관계자 폼
  const [shForm, setShForm] = useState({
    name: '',
    aliasName: '',
    department: '',
    roleTitle: '',
    influenceLevel: 'HIGH' as InfluenceLevel,
    stance: 'NEUTRAL' as StakeholderStance,
    keyConcerns: '',
  })

  // 신규 미팅 폼
  const [showNewMeeting, setShowNewMeeting] = useState(false)
  const [mtForm, setMtForm] = useState({
    title: '',
    meetingDate: new Date().toISOString().slice(0, 16),
    meetingType: 'DISCOVERY' as MeetingType,
    attendees: '',
    rawNotes: '',
  })

  // 신규 액션 폼
  const [actForm, setActForm] = useState({
    title: '',
    ownerType: 'FDE' as ActionOwnerType,
    ownerName: '',
    dueDate: '',
    priority: 'MEDIUM' as ActionPriority,
  })

  const handleAddStakeholder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!shForm.name.trim()) return
    await createStakeholder.mutateAsync(shForm)
    setShForm({
      name: '',
      aliasName: '',
      department: '',
      roleTitle: '',
      influenceLevel: 'HIGH',
      stance: 'NEUTRAL',
      keyConcerns: '',
    })
  }

  const handleAddMeeting = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mtForm.title.trim()) return
    const created = await createMeeting.mutateAsync({
      ...mtForm,
      meetingDate: mtForm.meetingDate.length === 16 ? `${mtForm.meetingDate}:00` : mtForm.meetingDate,
    })
    setSelectedMeetingId(created.id)
    setShowNewMeeting(false)
    setMtForm({
      title: '',
      meetingDate: new Date().toISOString().slice(0, 16),
      meetingType: 'DISCOVERY',
      attendees: '',
      rawNotes: '',
    })
  }

  const handleSaveNotes = async () => {
    if (!selectedMeeting) return
    await updateMeeting.mutateAsync({
      meetingId: selectedMeeting.id,
      payload: {
        title: selectedMeeting.title,
        meetingDate: selectedMeeting.meetingDate,
        meetingType: selectedMeeting.meetingType,
        attendees: selectedMeeting.attendees,
        rawNotes: rawNotesDraft,
      },
    })
  }

  const handleAddAction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!actForm.title.trim()) return
    await createAction.mutateAsync({
      title: actForm.title,
      ownerType: actForm.ownerType,
      ownerName: actForm.ownerName || null,
      dueDate: actForm.dueDate || null,
      priority: actForm.priority,
      status: 'OPEN',
    })
    setActForm({ title: '', ownerType: 'FDE', ownerName: '', dueDate: '', priority: 'MEDIUM' })
  }

  return (
    <div className="space-y-5">
      {/* 서브 탭 */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('meetings')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'meetings' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Calendar size={14} /> 미팅 브리프 · AI 정리 ({meetings.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('stakeholders')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'stakeholders' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <Users size={14} /> 이해관계자 맵 ({stakeholders.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('actions')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
            subTab === 'actions' ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
        >
          <CheckSquare size={14} /> 액션 아이템 ({actions.filter((a) => a.status !== 'DONE').length} 미완료)
        </button>
      </div>

      {/* 1) 미팅 브리프 · AI 정리 */}
      {subTab === 'meetings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 좌측 미팅 목록 */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">미팅 이력</h3>
              <button
                type="button"
                onClick={() => setShowNewMeeting((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={13} /> 미팅 추가
              </button>
            </div>

            {showNewMeeting && (
              <form onSubmit={handleAddMeeting} className="bg-blue-50/60 border border-blue-200 rounded-xl p-3.5 space-y-2.5">
                <input
                  required
                  value={mtForm.title}
                  onChange={(e) => setMtForm({ ...mtForm, title: e.target.value })}
                  placeholder="미팅 제목 (예: 현업 워크숍 1차)"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="datetime-local"
                    required
                    value={mtForm.meetingDate}
                    onChange={(e) => setMtForm({ ...mtForm, meetingDate: e.target.value })}
                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <select
                    value={mtForm.meetingType}
                    onChange={(e) => setMtForm({ ...mtForm, meetingType: e.target.value as MeetingType })}
                    className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    {(Object.keys(MEETING_TYPE_LABELS) as MeetingType[]).map((k) => (
                      <option key={k} value={k}>{MEETING_TYPE_LABELS[k]}</option>
                    ))}
                  </select>
                </div>
                <input
                  value={mtForm.attendees}
                  onChange={(e) => setMtForm({ ...mtForm, attendees: e.target.value })}
                  placeholder="참석자 (예: 심사팀장, IT아키텍트)"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowNewMeeting(false)}
                    className="rounded-lg border border-gray-200 bg-white px-3 py-1 text-xs"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    disabled={createMeeting.isPending}
                    className="rounded-lg bg-blue-600 px-3 py-1 text-xs font-semibold text-white"
                  >
                    저장
                  </button>
                </div>
              </form>
            )}

            {meetings.length === 0 ? (
              <div className="bg-white rounded-xl border border-dashed border-gray-300 p-6 text-center text-xs text-gray-500">
                등록된 미팅이 없습니다. 미팅을 추가하고 AI 준비 브리프 또는 메모 자동 정리를 실행해 보세요.
              </div>
            ) : (
              <div className="space-y-2">
                {meetings.map((m) => {
                  const active = selectedMeeting?.id === m.id
                  return (
                    <div
                      key={m.id}
                      onClick={() => setSelectedMeetingId(m.id)}
                      className={`rounded-xl border p-3.5 cursor-pointer transition-all ${
                        active ? 'border-blue-500 bg-blue-50/50 shadow-xs' : 'border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-gray-500">
                            {MEETING_TYPE_LABELS[m.meetingType] ?? m.meetingType} ·{' '}
                            {new Date(m.meetingDate).toLocaleString('ko-KR', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </div>
                          <div className="text-sm font-bold text-gray-900 truncate mt-0.5">{m.title}</div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (window.confirm('이 미팅을 삭제할까요?')) {
                              void deleteMeeting.mutateAsync(m.id)
                            }
                          }}
                          className="text-gray-400 hover:text-rose-600 p-1"
                          aria-label="미팅 삭제"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {m.prepBrief && (
                          <span className="rounded bg-indigo-100 text-indigo-700 px-1.5 py-0.5 text-[10px] font-semibold">
                            브리프 준비됨
                          </span>
                        )}
                        {m.analyzedAt && (
                          <span className="rounded bg-emerald-100 text-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold">
                            AI 구조화 완료
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* 우측 미팅 상세 작업 공간 */}
          <div className="lg:col-span-8 space-y-4">
            {!selectedMeeting ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center text-sm text-gray-500">
                좌측에서 미팅을 선택하거나 새 미팅을 추가해 주세요.
              </div>
            ) : (
              <>
                {/* 미팅 헤더 & AI 실행 바 */}
                <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-blue-600">
                        {MEETING_TYPE_LABELS[selectedMeeting.meetingType] ?? selectedMeeting.meetingType} ·{' '}
                        {new Date(selectedMeeting.meetingDate).toLocaleString('ko-KR')}
                      </div>
                      <h3 className="text-lg font-extrabold text-gray-900 mt-0.5">{selectedMeeting.title}</h3>
                      {selectedMeeting.attendees && (
                        <p className="text-xs text-gray-500 mt-0.5">참석자: {selectedMeeting.attendees}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={generateBrief.isPending}
                      onClick={() => void generateBrief.mutateAsync(selectedMeeting.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Sparkles size={14} />
                      {generateBrief.isPending ? '브리프 생성 중...' : 'AI 미팅 준비 브리프 생성'}
                    </button>
                  </div>

                  {/* AI 미팅 준비 브리프 결과 */}
                  {selectedMeeting.prepBrief && (
                    <div className="rounded-xl bg-indigo-50/50 border border-indigo-200 p-4 space-y-3 text-xs">
                      <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                        <Sparkles size={14} /> AI 미팅 준비 브리프
                      </div>
                      {selectedMeeting.prepBrief.objective && (
                        <div>
                          <span className="font-bold text-gray-800">미팅 목표: </span>
                          <span className="text-gray-700">{selectedMeeting.prepBrief.objective}</span>
                        </div>
                      )}
                      {selectedMeeting.prepBrief.talkingPoints && selectedMeeting.prepBrief.talkingPoints.length > 0 && (
                        <div>
                          <div className="font-bold text-gray-800 mb-1">핵심 논의 포인트</div>
                          <ul className="list-disc pl-4 space-y-1 text-gray-700">
                            {selectedMeeting.prepBrief.talkingPoints.map((tp, idx) => (
                              <li key={idx}>{tp}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {selectedMeeting.prepBrief.expectedQuestions && selectedMeeting.prepBrief.expectedQuestions.length > 0 && (
                        <div>
                          <div className="font-bold text-gray-800 mb-1">예상 질문 & 대응 논리</div>
                          <div className="space-y-1.5">
                            {selectedMeeting.prepBrief.expectedQuestions.map((q, idx) => (
                              <div key={idx} className="rounded-lg bg-white border border-indigo-100 p-2.5">
                                <div className="font-semibold text-gray-900">Q. {q.question}</div>
                                <div className="text-gray-600 mt-1">A. {q.suggestedAnswer}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {selectedMeeting.prepBrief.checklist && selectedMeeting.prepBrief.checklist.length > 0 && (
                        <div>
                          <div className="font-bold text-gray-800 mb-1">필수 확인 체크리스트</div>
                          <ul className="list-disc pl-4 space-y-0.5 text-gray-700">
                            {selectedMeeting.prepBrief.checklist.map((c, idx) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 미팅 원문 메모 입력 + AI 구조화 정리 */}
                <div className="bg-white rounded-2xl border border-gray-200 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                      <FileText size={15} className="text-blue-600" />
                      미팅 메모 원문
                    </h4>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveNotes()}
                        disabled={updateMeeting.isPending}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                      >
                        <Save size={13} /> 메모 저장
                      </button>
                      <button
                        type="button"
                        disabled={analyzeNotes.isPending || !rawNotesDraft.trim()}
                        onClick={() =>
                          void analyzeNotes.mutateAsync({
                            meetingId: selectedMeeting.id,
                            rawNotes: rawNotesDraft,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Sparkles size={13} />
                        {analyzeNotes.isPending ? 'AI 정리 중...' : 'AI 구조화 & 액션 추출'}
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={7}
                    value={rawNotesDraft}
                    onChange={(e) => setRawNotesDraft(e.target.value)}
                    placeholder="미팅 중 작성한 메모, 회의록, 고객 발언 내용을 그대로 붙여 넣으세요. AI가 요약·결정사항·Pain Point·요구사항 후보·액션아이템으로 구조화합니다."
                    className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:border-blue-500 focus:outline-none"
                  />

                  {/* AI 구조화 결과 */}
                  {selectedMeeting.aiSummary && (
                    <div className="rounded-xl bg-emerald-50/50 border border-emerald-200 p-4 space-y-3 text-xs">
                      <div>
                        <div className="font-bold text-emerald-900 mb-1 flex items-center gap-1.5">
                          <CheckCircle2 size={14} /> AI 미팅 요약
                        </div>
                        <p className="text-gray-800 leading-relaxed whitespace-pre-line">{selectedMeeting.aiSummary}</p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="rounded-lg bg-white border border-emerald-100 p-3">
                          <div className="font-bold text-gray-900 mb-1.5 flex items-center gap-1">
                            <ListChecks size={13} className="text-emerald-600" /> 결정 사항
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-gray-700">
                            {selectedMeeting.decisions.map((d, i) => <li key={i}>{d}</li>)}
                          </ul>
                        </div>

                        <div className="rounded-lg bg-white border border-amber-200 p-3">
                          <div className="font-bold text-gray-900 mb-1.5 flex items-center gap-1">
                            <AlertTriangle size={13} className="text-amber-600" /> Pain Point (업무분석 연계)
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-gray-700">
                            {selectedMeeting.painPoints.map((p, i) => <li key={i}>{p}</li>)}
                          </ul>
                        </div>

                        <div className="rounded-lg bg-white border border-blue-200 p-3">
                          <div className="font-bold text-gray-900 mb-1.5 flex items-center gap-1">
                            <Sparkles size={13} className="text-blue-600" /> 요구사항 후보
                          </div>
                          <ul className="list-disc pl-4 space-y-1 text-gray-700">
                            {selectedMeeting.requirementCandidates.map((r, i) => <li key={i}>{r}</li>)}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 2) 이해관계자 맵 */}
      {subTab === 'stakeholders' && (
        <div className="space-y-4">
          <form onSubmit={handleAddStakeholder} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
            <div className="text-xs font-bold text-gray-800">이해관계자 추가</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <input
                required
                value={shForm.name}
                onChange={(e) => setShForm({ ...shForm, name: e.target.value })}
                placeholder="이름 *"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={shForm.aliasName}
                onChange={(e) => setShForm({ ...shForm, aliasName: e.target.value })}
                placeholder="AI 가명 (선택)"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={shForm.department}
                onChange={(e) => setShForm({ ...shForm, department: e.target.value })}
                placeholder="부서"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <input
                value={shForm.roleTitle}
                onChange={(e) => setShForm({ ...shForm, roleTitle: e.target.value })}
                placeholder="직책/역할"
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <select
                value={shForm.influenceLevel}
                onChange={(e) => setShForm({ ...shForm, influenceLevel: e.target.value as InfluenceLevel })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                <option value="HIGH">영향도: 높음</option>
                <option value="MEDIUM">영향도: 중간</option>
                <option value="LOW">영향도: 낮음</option>
              </select>
              <select
                value={shForm.stance}
                onChange={(e) => setShForm({ ...shForm, stance: e.target.value as StakeholderStance })}
                className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
              >
                {(Object.keys(STANCE_LABELS) as StakeholderStance[]).map((k) => (
                  <option key={k} value={k}>태도: {STANCE_LABELS[k]}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={shForm.keyConcerns}
                onChange={(e) => setShForm({ ...shForm, keyConcerns: e.target.value })}
                placeholder="주요 관심사 / 우려사항 (예: 개인정보 유출 우려, 현업 업무 부담 경감 기대)"
                className="flex-1 rounded-xl border border-gray-300 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={createStakeholder.isPending}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={14} /> 추가
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {stakeholders.map((s) => (
              <div key={s.id} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-gray-900 text-sm">
                      {s.name}{' '}
                      {s.aliasName && <span className="text-[11px] font-normal text-gray-400">({s.aliasName})</span>}
                    </div>
                    <div className="text-xs text-gray-500">
                      {[s.department, s.roleTitle].filter(Boolean).join(' · ') || '소속/역할 미입력'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteStakeholder.mutateAsync(s.id)}
                    className="text-gray-400 hover:text-rose-600 p-1"
                    aria-label="이해관계자 삭제"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-slate-100 text-slate-700 px-2 py-0.5 text-[10px] font-bold">
                    영향도 {s.influenceLevel}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STANCE_COLORS[s.stance]}`}>
                    {STANCE_LABELS[s.stance]}
                  </span>
                </div>
                {s.keyConcerns && (
                  <p className="text-xs text-gray-600 bg-gray-50 rounded-lg p-2.5 leading-relaxed">
                    {s.keyConcerns}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3) 액션 아이템 트래커 */}
      {subTab === 'actions' && (
        <div className="space-y-4">
          <form onSubmit={handleAddAction} className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-wrap gap-2">
            <input
              required
              value={actForm.title}
              onChange={(e) => setActForm({ ...actForm, title: e.target.value })}
              placeholder="후속 액션 아이템 제목 *"
              className="flex-1 min-w-[220px] rounded-xl border border-gray-300 px-3 py-2 text-xs"
            />
            <select
              value={actForm.ownerType}
              onChange={(e) => setActForm({ ...actForm, ownerType: e.target.value as ActionOwnerType })}
              className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
            >
              <option value="FDE">담당: 우리(FDE)</option>
              <option value="CLIENT">담당: 고객사</option>
              <option value="JOINT">담당: 공동</option>
            </select>
            <input
              value={actForm.ownerName}
              onChange={(e) => setActForm({ ...actForm, ownerName: e.target.value })}
              placeholder="담당자명"
              className="w-32 rounded-xl border border-gray-300 px-3 py-2 text-xs"
            />
            <input
              type="date"
              value={actForm.dueDate}
              onChange={(e) => setActForm({ ...actForm, dueDate: e.target.value })}
              className="rounded-xl border border-gray-300 px-3 py-2 text-xs"
            />
            <select
              value={actForm.priority}
              onChange={(e) => setActForm({ ...actForm, priority: e.target.value as ActionPriority })}
              className="rounded-xl border border-gray-300 px-3 py-2 text-xs bg-white"
            >
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
            <button
              type="submit"
              disabled={createAction.isPending}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={14} /> 추가
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-gray-200 divide-y divide-gray-100">
            {actions.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400">등록된 액션 아이템이 없습니다.</div>
            ) : (
              actions.map((a) => (
                <div key={a.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <select
                      value={a.status}
                      onChange={(e) =>
                        void updateAction.mutateAsync({
                          actionId: a.id,
                          payload: {
                            meetingId: a.meetingId,
                            title: a.title,
                            ownerType: a.ownerType,
                            ownerName: a.ownerName,
                            dueDate: a.dueDate,
                            priority: a.priority,
                            status: e.target.value as ActionStatus,
                            notes: a.notes,
                          },
                        })
                      }
                      className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                        a.status === 'DONE'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : a.status === 'BLOCKED'
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-gray-50 border-gray-200 text-gray-700'
                      }`}
                    >
                      {(Object.keys(ACTION_STATUS_LABELS) as ActionStatus[]).map((st) => (
                        <option key={st} value={st}>{ACTION_STATUS_LABELS[st]}</option>
                      ))}
                    </select>
                    <div className="min-w-0">
                      <div className={`text-sm font-semibold ${a.status === 'DONE' ? 'line-through text-gray-400' : 'text-gray-900'}`}>
                        {a.title}
                      </div>
                      <div className="text-[11px] text-gray-500">
                        {a.ownerType} {a.ownerName ? `(${a.ownerName})` : ''} · 기한: {a.dueDate ?? '미정'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        a.priority === 'HIGH'
                          ? 'bg-rose-100 text-rose-700'
                          : a.priority === 'MEDIUM'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {a.priority}
                    </span>
                    <button
                      type="button"
                      onClick={() => void deleteAction.mutateAsync(a.id)}
                      className="text-gray-400 hover:text-rose-600 p-1"
                      aria-label="액션 삭제"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}
