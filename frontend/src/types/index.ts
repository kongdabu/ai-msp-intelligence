export interface SystemConfig {
  maxArticlesForInsight: number
  maxInsightsPerGeneration: number
  minRelevanceScoreForInsight: number
}

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  size: number
  number: number
}

export interface RadarLens {
  code: RadarLensCode
  label: string
  description: string
  signalCount: number
}

export interface RadarPlayer {
  id: number
  name: string
  layer: RadarPlayerLayer
  country: string
  website: string | null
  watchPriority: number
  active: boolean
}

export interface RadarPlayerUpdate {
  website: string | null
  watchPriority: number
  active: boolean
}

export interface RadarAssessment {
  whatChanged: string
  industryStructureImpact: string
  mspOpportunity: string | null
  mspThreat: string | null
  structuralRisk: string | null
  recommendedAction: string
  deliveryModel: string | null
  pricingModel: string | null
}

export interface RadarSignal {
  id: number
  title: string
  fact: string
  sourceUrl: string
  sourceTier: string
  signalType: string
  occurredAt: string
  capturedAt: string
  confidenceScore: number
  impactScore: number
  status: string
  lenses: RadarLensCode[]
  players: string[]
  assessment: RadarAssessment | null
}

export interface RadarWeeklyBrief {
  id: number
  periodStart: string
  periodEnd: string
  title: string
  executiveSummary: string
  playerMoves: string
  partnershipChanges: string
  deliveryModelChanges: string
  pricingChanges: string
  agenticOperationsChanges: string
  koreaImpact: string
  generatedAt: string
}

export interface RadarOverview {
  playerCount: number
  signalCount: number
  highImpactSignalCount: number
  lenses: RadarLens[]
  players: RadarPlayer[]
  recentSignals: RadarSignal[]
  weeklyBriefs: RadarWeeklyBrief[]
}

export interface RadarCollectionStatus {
  status: 'IDLE' | 'RUNNING' | 'CANCELLING' | 'CANCELLED' | 'COMPLETED' | 'FAILED'
  startedAt: string | null
  completedAt: string | null
  collectedArticleCount: number | null
  analyzedArticleCount: number | null
  savedSignalCount: number | null
  message: string | null
}

export type RadarLensCode = 'AI_AGENT' | 'FRONTIER_LABS' | 'PARTNERSHIP' | 'DEPLOYMENT_MODEL' | 'AI_PRICING' | 'AGENTIC_OPERATIONS'
export type RadarPlayerLayer = 'FRONTIER_LAB' | 'CSP_PLATFORM' | 'CONSULTING' | 'GLOBAL_SI_MSP' | 'KOREA_SI_MSP'

export const RADAR_LAYER_LABELS: Record<RadarPlayerLayer, string> = {
  FRONTIER_LAB: 'Frontier Labs',
  CSP_PLATFORM: 'CSP·플랫폼',
  CONSULTING: '컨설팅',
  GLOBAL_SI_MSP: '글로벌 SI·MSP',
  KOREA_SI_MSP: '국내 SI·MSP',
}

export interface StrategyReport {
  id: number
  title: string
  periodStart: string
  periodEnd: string
  executiveSummary: string
  valueChainImpact: string
  fdeDeliveryAnalysis: string | null
  pricingModelAnalysis: string | null
  agenticOpsAnalysis: string | null
  mspOpportunitiesThreats: string | null
  top3Actions: string
  sourceSignalCount: number
  generatedAt: string
}

export interface RadarReportSource {
  id: number
  publisher: string
  title: string
  url: string
  publishedDate: string | null
  sourceType: string
}

export interface StoredRadarSignal {
  id: number
  reportId: number
  reportDate: string
  reportType: string
  company: string
  category: string
  importance: string
  signal: string
  fact: string
  whatChanged: string
  industryImpact: string
  opportunity: string | null
  threat: string | null
  structuralRisk: string | null
  practicalImplication: string | null
  recommendedAction: string
  sources: RadarReportSource[]
}

export interface StoredRadarReport {
  id: number
  reportDate: string
  reportType: string
  title: string
  executiveView: string
  strategicInterpretation: string
  markdown: string
  promptVersion: string | null
  signals: StoredRadarSignal[]
  createdAt: string
  updatedAt: string
}
