export type EngagementStage = 'DISCOVERY' | 'ANALYSIS' | 'ARCHITECTURE' | 'POC' | 'ROLLOUT'
export type EngagementStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED'
export type EngagementIndustry = 'FINANCE' | 'PUBLIC' | 'MANUFACTURING' | 'TELECOM' | 'RETAIL' | 'ETC'
export type CloudPreference = 'UNDECIDED' | 'OSS_ONLY' | 'AWS' | 'AZURE' | 'GCP' | 'GCP_OSS' | 'HYBRID'
export type NetworkPolicy = 'PUBLIC_CLOUD' | 'VPC_PRIVATE' | 'AIR_GAPPED' | 'HYBRID'

export interface Engagement {
  id: number
  clientName: string
  clientAlias: string | null
  industry: EngagementIndustry
  title: string
  objective: string | null
  stage: EngagementStage
  status: EngagementStatus
  cloudPreference: CloudPreference
  networkPolicy: NetworkPolicy
  anonymizeForAi: boolean
  targetStartDate: string | null
  targetEndDate: string | null
  notes: string | null
  stakeholderCount: number
  meetingCount: number
  openActionCount: number
  createdAt: string
  updatedAt: string
}

export interface EngagementPayload {
  clientName: string
  clientAlias?: string | null
  industry: EngagementIndustry
  title: string
  objective?: string | null
  stage: EngagementStage
  status: EngagementStatus
  cloudPreference: CloudPreference
  networkPolicy: NetworkPolicy
  anonymizeForAi: boolean
  targetStartDate?: string | null
  targetEndDate?: string | null
  notes?: string | null
}

export type InfluenceLevel = 'HIGH' | 'MEDIUM' | 'LOW'
export type StakeholderStance = 'CHAMPION' | 'SUPPORTIVE' | 'NEUTRAL' | 'CONCERNED' | 'BLOCKER'

export interface Stakeholder {
  id: number
  engagementId: number
  name: string
  aliasName: string | null
  department: string | null
  roleTitle: string | null
  influenceLevel: InfluenceLevel
  stance: StakeholderStance
  keyConcerns: string | null
  createdAt: string
  updatedAt: string
}

export interface StakeholderPayload {
  name: string
  aliasName?: string | null
  department?: string | null
  roleTitle?: string | null
  influenceLevel: InfluenceLevel
  stance: StakeholderStance
  keyConcerns?: string | null
}

export type MeetingType = 'KICKOFF' | 'DISCOVERY' | 'WORKSHOP' | 'ARCHITECTURE_REVIEW' | 'EXECUTIVE' | 'WEEKLY'

export interface MeetingPrepBrief {
  objective?: string
  talkingPoints?: string[]
  expectedQuestions?: Array<{ question: string; suggestedAnswer: string }>
  checklist?: string[]
  radarContext?: string[]
}

export interface Meeting {
  id: number
  engagementId: number
  title: string
  meetingDate: string
  meetingType: MeetingType
  attendees: string | null
  prepBrief: MeetingPrepBrief | null
  rawNotes: string | null
  aiSummary: string | null
  decisions: string[]
  painPoints: string[]
  requirementCandidates: string[]
  analyzedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface MeetingPayload {
  title: string
  meetingDate: string
  meetingType: MeetingType
  attendees?: string | null
  rawNotes?: string | null
}

export type ActionOwnerType = 'FDE' | 'CLIENT' | 'JOINT'
export type ActionPriority = 'HIGH' | 'MEDIUM' | 'LOW'
export type ActionStatus = 'OPEN' | 'IN_PROGRESS' | 'DONE' | 'BLOCKED'

export interface ActionItem {
  id: number
  engagementId: number
  engagementTitle: string | null
  clientName: string | null
  meetingId: number | null
  title: string
  ownerType: ActionOwnerType
  ownerName: string | null
  dueDate: string | null
  priority: ActionPriority
  status: ActionStatus
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface ActionItemPayload {
  meetingId?: number | null
  title: string
  ownerType: ActionOwnerType
  ownerName?: string | null
  dueDate?: string | null
  priority: ActionPriority
  status: ActionStatus
  notes?: string | null
}

export interface HomeMeetingItem {
  id: number
  engagementId: number
  engagementTitle: string
  clientName: string
  title: string
  meetingDate: string
  meetingType: MeetingType
  analyzed: boolean
}

export interface WorkbenchDashboard {
  activeEngagementCount: number
  totalEngagementCount: number
  openActionCount: number
  upcomingMeetingCount: number
  stageDistribution: Record<EngagementStage, number>
  recentEngagements: Engagement[]
  upcomingMeetings: HomeMeetingItem[]
  urgentActions: ActionItem[]
}

export const STAGE_LABELS: Record<EngagementStage, string> = {
  DISCOVERY: '발굴',
  ANALYSIS: '업무분석',
  ARCHITECTURE: '아키텍처',
  POC: 'PoC',
  ROLLOUT: '확산',
}

export const STAGE_COLORS: Record<EngagementStage, string> = {
  DISCOVERY: 'bg-sky-100 text-sky-800',
  ANALYSIS: 'bg-indigo-100 text-indigo-800',
  ARCHITECTURE: 'bg-violet-100 text-violet-800',
  POC: 'bg-amber-100 text-amber-800',
  ROLLOUT: 'bg-emerald-100 text-emerald-800',
}

export const INDUSTRY_LABELS: Record<EngagementIndustry, string> = {
  FINANCE: '금융',
  PUBLIC: '공공',
  MANUFACTURING: '제조',
  TELECOM: '통신',
  RETAIL: '유통',
  ETC: '기타',
}

export const CLOUD_PREFERENCE_LABELS: Record<CloudPreference, string> = {
  UNDECIDED: '미정 (다중 옵션 비교)',
  OSS_ONLY: '오픈소스(온프레미스)',
  AWS: 'AWS 네이티브',
  AZURE: 'Azure 네이티브',
  GCP: 'GCP 네이티브',
  GCP_OSS: 'GCP + 오픈소스',
  HYBRID: '하이브리드/멀티클라우드',
}

export const NETWORK_POLICY_LABELS: Record<NetworkPolicy, string> = {
  PUBLIC_CLOUD: '퍼블릭 클라우드 허용',
  VPC_PRIVATE: 'VPC 폐쇄망 / 프라이빗 링크',
  AIR_GAPPED: '물리적 망분리 (Air-Gapped)',
  HYBRID: '하이브리드 망연계',
}

export const STANCE_LABELS: Record<StakeholderStance, string> = {
  CHAMPION: '적극 지지',
  SUPPORTIVE: '우호적',
  NEUTRAL: '중립',
  CONCERNED: '우려',
  BLOCKER: '반대/제동',
}

export const STANCE_COLORS: Record<StakeholderStance, string> = {
  CHAMPION: 'bg-emerald-100 text-emerald-800',
  SUPPORTIVE: 'bg-green-100 text-green-800',
  NEUTRAL: 'bg-gray-100 text-gray-700',
  CONCERNED: 'bg-amber-100 text-amber-800',
  BLOCKER: 'bg-rose-100 text-rose-800',
}

export const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  KICKOFF: '킥오프',
  DISCOVERY: '현업 인터뷰',
  WORKSHOP: '워크숍',
  ARCHITECTURE_REVIEW: '아키텍처 리뷰',
  EXECUTIVE: '임원 보고',
  WEEKLY: '주간 점검',
}

export const ACTION_STATUS_LABELS: Record<ActionStatus, string> = {
  OPEN: '대기',
  IN_PROGRESS: '진행 중',
  DONE: '완료',
  BLOCKED: '보류/차단',
}

// ── 2단계: 업무 분석 타입 ──

export interface BusinessProcess {
  id: number
  engagementId: number
  stepOrder: number
  name: string
  ownerRole: string | null
  currentSystem: string | null
  avgDuration: string | null
  painPoints: string | null
  dataSources: string | null
  sourceMeetingId: number | null
  createdAt: string
  updatedAt: string
}

export interface ProcessPayload {
  stepOrder?: number
  name: string
  ownerRole?: string | null
  currentSystem?: string | null
  avgDuration?: string | null
  painPoints?: string | null
  dataSources?: string | null
  sourceMeetingId?: number | null
}

export type UseCaseCategory = 'RAG' | 'AGENT' | 'DOC_AUTOMATION' | 'COPILOT' | 'ANALYTICS' | 'AIOPS'
export type PriorityTier = 'QUICK_WIN' | 'STRATEGIC' | 'FILL_IN' | 'DEFER'

export interface UseCase {
  id: number
  engagementId: number
  title: string
  category: UseCaseCategory
  description: string | null
  targetProcess: string | null
  expectedEffect: string | null
  businessValueScore: number
  feasibilityScore: number
  dataReadiness: InfluenceLevel
  regulatoryRisk: InfluenceLevel
  priorityTier: PriorityTier
  selectedForArch: boolean
  createdAt: string
  updatedAt: string
}

export interface UseCasePayload {
  title: string
  category: UseCaseCategory
  description?: string | null
  targetProcess?: string | null
  expectedEffect?: string | null
  businessValueScore: number
  feasibilityScore: number
  dataReadiness: InfluenceLevel
  regulatoryRisk: InfluenceLevel
  selectedForArch: boolean
}

export type RequirementType = 'FUNCTIONAL' | 'NON_FUNCTIONAL' | 'SECURITY' | 'INTEGRATION' | 'DATA'
export type RequirementPriority = 'MUST' | 'SHOULD' | 'COULD'

export interface RequirementItem {
  id: number
  engagementId: number
  useCaseId: number | null
  reqCode: string
  reqType: RequirementType
  title: string
  description: string | null
  acceptanceCriteria: string | null
  priority: RequirementPriority
  sourceTrace: string | null
  createdAt: string
  updatedAt: string
}

export interface RequirementPayload {
  useCaseId?: number | null
  reqCode?: string | null
  reqType: RequirementType
  title: string
  description?: string | null
  acceptanceCriteria?: string | null
  priority: RequirementPriority
  sourceTrace?: string | null
}

export const USE_CASE_CATEGORY_LABELS: Record<UseCaseCategory, string> = {
  RAG: 'RAG / 지식검색',
  AGENT: 'Agentic 자동화',
  DOC_AUTOMATION: '문서 처리 자동화',
  COPILOT: '업무 Copilot',
  ANALYTICS: '예측·분석',
  AIOPS: 'AIOps / 운영자동화',
}

export const PRIORITY_TIER_LABELS: Record<PriorityTier, string> = {
  QUICK_WIN: 'Quick Win (최우선)',
  STRATEGIC: '전략 과제 (고부가)',
  FILL_IN: '보완 과제',
  DEFER: '후순위',
}

export const PRIORITY_TIER_COLORS: Record<PriorityTier, string> = {
  QUICK_WIN: 'bg-emerald-100 text-emerald-800',
  STRATEGIC: 'bg-indigo-100 text-indigo-800',
  FILL_IN: 'bg-amber-100 text-amber-800',
  DEFER: 'bg-gray-100 text-gray-600',
}

export const REQ_TYPE_LABELS: Record<RequirementType, string> = {
  FUNCTIONAL: '기능 (FR)',
  NON_FUNCTIONAL: '비기능 (NFR)',
  SECURITY: '보안·규제 (SEC)',
  INTEGRATION: '연계 (INT)',
  DATA: '데이터 (DAT)',
}

// ── 3단계: Agentic 아키텍처 · 불변 버전관리 · 이력/패턴 타입 ──

export type ArchStackOption = 'AUTO' | 'OSS_OPTIMAL' | 'AWS_NATIVE' | 'AZURE_NATIVE' | 'GCP_NATIVE' | 'GCP_OSS_HYBRID'
export type ArchRevisionStatus = 'DRAFT' | 'REVIEWED' | 'PROPOSED' | 'ARCHIVED'
export type ArchTriggerType = 'INITIAL' | 'CONTEXT_UPDATE' | 'QUESTION' | 'REFINEMENT' | 'BRANCH'

export interface ArchOptionMatrixItem {
  optionCode?: string
  optionName?: string
  fitScore?: number
  recommended?: boolean
  coreStack?: string[]
  estimatedMonthlyCost?: string
  buildDuration?: string
  securityCompliance?: string
  vendorLockIn?: string
  opsComplexity?: string
  pros?: string
  cons?: string
  bestFor?: string
}

export interface MermaidDiagramItem {
  title?: string
  type?: string
  code?: string
}

export interface ArchComplianceItem {
  category?: string
  item?: string
  status?: string
  designEvidence?: string
}

export interface ArchTraceItem {
  timestamp?: string
  step?: string
  detail?: string
}

export interface ArchitectureRevision {
  id: number
  engagementId: number
  clientName: string | null
  engagementTitle: string | null
  industry: string | null
  versionNo: number
  parentRevisionId: number | null
  title: string
  status: ArchRevisionStatus
  triggerType: ArchTriggerType
  userPrompt: string | null
  focusOption: ArchStackOption
  recommendedOption: string | null
  changeSummary: string | null
  executiveSummary: string | null
  optionMatrix: ArchOptionMatrixItem[]
  detailedDesignMd: string | null
  mermaidDiagrams: MermaidDiagramItem[]
  finops: Record<string, unknown>
  criticReport: Record<string, unknown>
  complianceChecklist: ArchComplianceItem[]
  agentTrace: ArchTraceItem[]
  createdAt: string
  updatedAt: string
}

export interface GenerateRevisionPayload {
  parentRevisionId?: number | null
  triggerType: ArchTriggerType
  focusOption: ArchStackOption
  title?: string | null
  userPrompt?: string | null
  sourceQaLogId?: number | null
  sourceQaLogIds?: number[] | null
}

export interface RevisionCompareResult {
  baseRevision: ArchitectureRevision
  targetRevision: ArchitectureRevision
  recommendedOptionChanged: boolean
  addedLinesSummary: string[]
  removedLinesSummary: string[]
}

export interface ArchitectureQaLog {
  id: number
  engagementId: number
  revisionId: number
  question: string
  answer: string
  impactSummary: string | null
  promotedToRevisionId: number | null
  createdAt: string
}

export interface AdrItem {
  id: number
  engagementId: number
  revisionId: number | null
  adrCode: string
  title: string
  status: string
  context: string | null
  optionsConsidered: string | null
  decision: string | null
  consequences: string | null
  createdAt: string
  updatedAt: string
}

export interface AdrPayload {
  revisionId?: number | null
  title: string
  status: string
  context?: string | null
  optionsConsidered?: string | null
  decision?: string | null
  consequences?: string | null
}

export interface ArchitecturePattern {
  id: number
  name: string
  stackType: string
  category: string
  summary: string
  components: string[]
  prosCons: string | null
  mermaidTemplate: string | null
  suitableIndustries: string | null
  sourceRevisionId: number | null
  createdAt: string
  updatedAt: string
}

export interface PatternPayload {
  name: string
  stackType: string
  category: string
  summary: string
  components: string[]
  prosCons?: string | null
  mermaidTemplate?: string | null
  suitableIndustries?: string | null
}

export interface DesignJobStatus {
  engagementId: number
  status: 'IDLE' | 'RUNNING' | 'CANCELLING' | 'CANCELLED' | 'COMPLETED' | 'FAILED'
  currentStep: string
  progressPercent: number
  resultRevisionId: number | null
  message: string | null
  startedAt: string | null
  completedAt: string | null
}

export const ARCH_STACK_LABELS: Record<string, string> = {
  AUTO: '자동 다중 비교 (OSS · CSP · GCP+OSS)',
  OSS_OPTIMAL: '오픈소스 최적 조합',
  AWS_NATIVE: 'AWS 네이티브',
  AZURE_NATIVE: 'Azure 네이티브',
  GCP_NATIVE: 'GCP 네이티브',
  GCP_OSS_HYBRID: 'GCP + 오픈소스 하이브리드',
}

export const ARCH_STATUS_LABELS: Record<ArchRevisionStatus, string> = {
  DRAFT: '초안',
  REVIEWED: '내부검토',
  PROPOSED: '고객제안본',
  ARCHIVED: '보관',
}

export const ARCH_STATUS_COLORS: Record<ArchRevisionStatus, string> = {
  DRAFT: 'bg-gray-100 text-gray-700',
  REVIEWED: 'bg-blue-100 text-blue-800',
  PROPOSED: 'bg-emerald-100 text-emerald-800',
  ARCHIVED: 'bg-slate-200 text-slate-600',
}

export const ARCH_TRIGGER_LABELS: Record<ArchTriggerType, string> = {
  INITIAL: '초기 설계',
  CONTEXT_UPDATE: '현황 업데이트',
  QUESTION: '질문·제약 반영',
  REFINEMENT: '설계 고도화',
  BRANCH: '버전 분기',
}


