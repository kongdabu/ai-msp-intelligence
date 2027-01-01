import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import {
  BusinessProcess,
  ProcessPayload,
  RequirementItem,
  RequirementPayload,
  UseCase,
  UseCasePayload,
} from '../types/fde'
import { useToastStore } from '../store/toastStore'

function extractError(err: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(err) && err.response?.data?.message) {
    return err.response.data.message
  }
  return fallback
}

// ── As-Is 업무 프로세스 ──

export function useBusinessProcesses(engagementId: number) {
  return useQuery<BusinessProcess[]>({
    queryKey: ['fde-processes', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<BusinessProcess[]>(`/api/engagements/${engagementId}/processes`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateProcess(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: ProcessPayload) => {
      const { data } = await axios.post<BusinessProcess>(`/api/engagements/${engagementId}/processes`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-processes', engagementId] })
      showToast('As-Is 업무 단계가 추가되었습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, '업무 단계 등록 실패'), 'error'),
  })
}

export function useDeleteProcess(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (processId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/processes/${processId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-processes', engagementId] })
      showToast('업무 단계가 삭제되었습니다.', 'info')
    },
  })
}

// ── AX 유스케이스 ──

export function useUseCases(engagementId: number) {
  return useQuery<UseCase[]>({
    queryKey: ['fde-use-cases', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<UseCase[]>(`/api/engagements/${engagementId}/use-cases`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateUseCase(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: UseCasePayload) => {
      const { data } = await axios.post<UseCase>(`/api/engagements/${engagementId}/use-cases`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-use-cases', engagementId] })
      showToast('AX 유스케이스가 등록되었습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, '유스케이스 등록 실패'), 'error'),
  })
}

export function useUpdateUseCase(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async ({ useCaseId, payload }: { useCaseId: number; payload: UseCasePayload }) => {
      const { data } = await axios.put<UseCase>(`/api/engagements/${engagementId}/use-cases/${useCaseId}`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-use-cases', engagementId] })
    },
    onError: (err) => showToast(extractError(err, '유스케이스 수정 실패'), 'error'),
  })
}

export function useDeleteUseCase(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (useCaseId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/use-cases/${useCaseId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-use-cases', engagementId] })
      showToast('유스케이스가 삭제되었습니다.', 'info')
    },
  })
}

export function useGenerateUseCases(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async () => {
      const { data } = await axios.post<UseCase[]>(`/api/engagements/${engagementId}/use-cases/generate`)
      return data
    },
    onSuccess: (list) => {
      void qc.invalidateQueries({ queryKey: ['fde-use-cases', engagementId] })
      showToast(`AI가 AX 유스케이스 ${list.length}건을 발굴했습니다.`, 'success')
    },
    onError: (err) => showToast(extractError(err, 'AI 유스케이스 발굴 실패'), 'error'),
  })
}

// ── 요구사항 정의 ──

export function useRequirements(engagementId: number) {
  return useQuery<RequirementItem[]>({
    queryKey: ['fde-requirements', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<RequirementItem[]>(`/api/engagements/${engagementId}/requirements`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateRequirement(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: RequirementPayload) => {
      const { data } = await axios.post<RequirementItem>(`/api/engagements/${engagementId}/requirements`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-requirements', engagementId] })
      showToast('요구사항이 추가되었습니다.', 'success')
    },
    onError: (err) => showToast(extractError(err, '요구사항 등록 실패'), 'error'),
  })
}

export function useDeleteRequirement(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (reqId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/requirements/${reqId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-requirements', engagementId] })
      showToast('요구사항이 삭제되었습니다.', 'info')
    },
  })
}

export function useGenerateRequirements(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async () => {
      const { data } = await axios.post<RequirementItem[]>(`/api/engagements/${engagementId}/requirements/generate`)
      return data
    },
    onSuccess: (list) => {
      void qc.invalidateQueries({ queryKey: ['fde-requirements', engagementId] })
      showToast(`AI가 요구사항 초안 ${list.length}건을 생성했습니다.`, 'success')
    },
    onError: (err) => showToast(extractError(err, 'AI 요구사항 생성 실패'), 'error'),
  })
}
