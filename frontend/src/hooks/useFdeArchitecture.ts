import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import {
  AdrItem,
  AdrPayload,
  ArchRevisionStatus,
  ArchitecturePattern,
  ArchitectureQaLog,
  ArchitectureRevision,
  DesignJobStatus,
  GenerateRevisionPayload,
  PatternPayload,
  RevisionCompareResult,
} from '../types/fde'
import { useToastStore } from '../store/toastStore'

function extractError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(err) && err.response?.data?.message) {
    return err.response.data.message
  }
  return fallback
}

// ── Agentic 상세설계 비동기 잡 ──

export function useDesignJobStatus(engagementId: number) {
  return useQuery<DesignJobStatus>({
    queryKey: ['fde-arch-job', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<DesignJobStatus>(`/api/engagements/${engagementId}/architecture/job-status`)
      return data
    },
    enabled: !!engagementId,
    refetchInterval: (query) => {
      const st = query.state.data?.status
      return st === 'RUNNING' || st === 'CANCELLING' ? 2000 : false
    },
  })
}

export function useStartAgenticDesign(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: GenerateRevisionPayload) => {
      const { data } = await axios.post<DesignJobStatus>(
        `/api/engagements/${engagementId}/architecture/generate`,
        payload
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-job', engagementId] })
      showToast('Agentic 아키텍처 상세설계 파이프라인을 시작했습니다.', 'info')
    },
    onError: (err) => showToast(extractError(err, '아키텍처 설계 시작 실패'), 'error'),
  })
}

export function useCancelAgenticDesign(engagementId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await axios.delete<DesignJobStatus>(`/api/engagements/${engagementId}/architecture/generate`)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-job', engagementId] })
    },
  })
}

// ── 불변 리비전 & 비교 ──

export function useArchitectureRevisions(engagementId: number) {
  return useQuery<ArchitectureRevision[]>({
    queryKey: ['fde-arch-revisions', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<ArchitectureRevision[]>(`/api/engagements/${engagementId}/architecture/revisions`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useUpdateRevisionStatus(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async ({ revisionId, status, title }: { revisionId: number; status: ArchRevisionStatus; title?: string }) => {
      const { data } = await axios.put<ArchitectureRevision>(
        `/api/engagements/${engagementId}/architecture/revisions/${revisionId}/status`,
        { status, title }
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-revisions', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-arch-archive'] })
      showToast('버전 상태가 업데이트되었습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, '상태 변경 실패'), 'error'),
  })
}

export function useCompareRevisions(engagementId: number, baseId: number | null, targetId: number | null) {
  return useQuery<RevisionCompareResult>({
    queryKey: ['fde-arch-compare', engagementId, baseId, targetId],
    queryFn: async () => {
      const { data } = await axios.get<RevisionCompareResult>(`/api/engagements/${engagementId}/architecture/compare`, {
        params: { baseId, targetId },
      })
      return data
    },
    enabled: !!engagementId && !!baseId && !!targetId && baseId !== targetId,
  })
}

// ── 버전 Q&A 이력 ──

export function useArchitectureQaLogs(engagementId: number, revisionId?: number | null) {
  return useQuery<ArchitectureQaLog[]>({
    queryKey: ['fde-arch-qa', engagementId, revisionId ?? 'all'],
    queryFn: async () => {
      const { data } = await axios.get<ArchitectureQaLog[]>(`/api/engagements/${engagementId}/architecture/qa`, {
        params: revisionId ? { revisionId } : undefined,
      })
      return data
    },
    enabled: !!engagementId,
  })
}

export function useAskArchitectureQuestion(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async ({
      revisionId,
      question,
      targetContext,
    }: {
      revisionId: number
      question: string
      targetContext?: string | null
    }) => {
      const { data } = await axios.post<ArchitectureQaLog>(
        `/api/engagements/${engagementId}/architecture/revisions/${revisionId}/qa`,
        { question, targetContext: targetContext || undefined }
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-qa', engagementId] })
      showToast('수정 질의응답이 기록되었습니다. 반영할 항목을 선택해 [적용 요청]을 진행하세요.', 'success')
    },
    onError: (err) => showToast(extractError(err, '질의응답 처리 실패'), 'error'),
  })
}

export function usePromoteRevisionToPattern(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (revisionId: number) => {
      const { data } = await axios.post<ArchitecturePattern>(
        `/api/engagements/${engagementId}/architecture/revisions/${revisionId}/promote-pattern`
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-patterns'] })
      showToast('해당 버전을 레퍼런스 패턴 라이브러리로 승격했습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, '패턴 승격 실패'), 'error'),
  })
}

// ── ADR ──

export function useAdrs(engagementId: number) {
  return useQuery<AdrItem[]>({
    queryKey: ['fde-arch-adrs', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<AdrItem[]>(`/api/engagements/${engagementId}/architecture/adrs`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateAdr(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: AdrPayload) => {
      const { data } = await axios.post<AdrItem>(`/api/engagements/${engagementId}/architecture/adrs`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-adrs', engagementId] })
      showToast('ADR이 등록되었습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, 'ADR 등록 실패'), 'error'),
  })
}

export function useDeleteAdr(engagementId: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (adrId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/architecture/adrs/${adrId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-adrs', engagementId] })
    },
  })
}

// ── 글로벌 패턴 라이브러리 & 과제 간 아카이브 검색 ──

export function useArchitecturePatterns(stackType?: string) {
  return useQuery<ArchitecturePattern[]>({
    queryKey: ['fde-arch-patterns', stackType ?? 'ALL'],
    queryFn: async () => {
      const { data } = await axios.get<ArchitecturePattern[]>('/api/architecture/patterns', {
        params: stackType ? { stackType } : undefined,
      })
      return data
    },
  })
}

export function useCreatePattern() {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: PatternPayload) => {
      const { data } = await axios.post<ArchitecturePattern>('/api/architecture/patterns', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-patterns'] })
      showToast('레퍼런스 패턴이 등록되었습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, '패턴 등록 실패'), 'error'),
  })
}

export function useDeletePattern() {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (patternId: number) => {
      await axios.delete(`/api/architecture/patterns/${patternId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-arch-patterns'] })
      showToast('패턴이 삭제되었습니다.', 'info')
    },
  })
}

export function useArchitectureArchive(filters: {
  keyword?: string
  stackType?: string
  industry?: string
  status?: string
}) {
  return useQuery<ArchitectureRevision[]>({
    queryKey: ['fde-arch-archive', filters],
    queryFn: async () => {
      const { data } = await axios.get<ArchitectureRevision[]>('/api/architecture/archive', {
        params: {
          keyword: filters.keyword || undefined,
          stackType: filters.stackType || undefined,
          industry: filters.industry || undefined,
          status: filters.status || undefined,
        },
      })
      return data
    },
  })
}
