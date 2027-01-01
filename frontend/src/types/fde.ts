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

