import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import {
  ActionItem,
  ActionItemPayload,
  Engagement,
  EngagementPayload,
  Meeting,
  MeetingPayload,
  Stakeholder,
  StakeholderPayload,
  WorkbenchDashboard,
} from '../types/fde'
import { useToastStore } from '../store/toastStore'

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(err) && err.response?.data?.message) {
    return err.response.data.message
  }
  return fallback
}

// ── 워크벤치 홈 대시보드 ──

export function useWorkbenchDashboard() {
  return useQuery<WorkbenchDashboard>({
    queryKey: ['fde-dashboard'],
    queryFn: async () => {
      const { data } = await axios.get<WorkbenchDashboard>('/api/engagements/dashboard')
      return data
    },
  })
}

// ── 고객 과제 CRUD ──

export function useEngagements(filters?: { status?: string; stage?: string }) {
  return useQuery<Engagement[]>({
    queryKey: ['fde-engagements', filters],
    queryFn: async () => {
      const { data } = await axios.get<Engagement[]>('/api/engagements', { params: filters })
      return data
    },
  })
}

export function useEngagement(id: number | undefined) {
  return useQuery<Engagement>({
    queryKey: ['fde-engagement', id],
    queryFn: async () => {
      const { data } = await axios.get<Engagement>(`/api/engagements/${id}`)
      return data
    },
    enabled: !!id,
  })
}

export function useCreateEngagement() {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: EngagementPayload) => {
      const { data } = await axios.post<Engagement>('/api/engagements', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-engagements'] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('신규 고객 과제가 등록되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '과제 등록에 실패했습니다.'), 'error'),
  })
}

export function useUpdateEngagement(id: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: EngagementPayload) => {
      const { data } = await axios.put<Engagement>(`/api/engagements/${id}`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-engagements'] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', id] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('과제 정보가 수정되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '과제 수정에 실패했습니다.'), 'error'),
  })
}

export function useDeleteEngagement() {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(`/api/engagements/${id}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-engagements'] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('고객 과제가 삭제되었습니다.', 'info')
    },
    onError: (err) => showToast(extractErrorMessage(err, '과제 삭제에 실패했습니다.'), 'error'),
  })
}

// ── 이해관계자 ──

export function useStakeholders(engagementId: number) {
  return useQuery<Stakeholder[]>({
    queryKey: ['fde-stakeholders', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<Stakeholder[]>(`/api/engagements/${engagementId}/stakeholders`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateStakeholder(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: StakeholderPayload) => {
      const { data } = await axios.post<Stakeholder>(`/api/engagements/${engagementId}/stakeholders`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-stakeholders', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      showToast('이해관계자가 추가되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '이해관계자 등록에 실패했습니다.'), 'error'),
  })
}

export function useDeleteStakeholder(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (stakeholderId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/stakeholders/${stakeholderId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-stakeholders', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      showToast('이해관계자가 삭제되었습니다.', 'info')
    },
  })
}

// ── 미팅 및 AI 브리프/정리 ──

export function useMeetings(engagementId: number) {
  return useQuery<Meeting[]>({
    queryKey: ['fde-meetings', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<Meeting[]>(`/api/engagements/${engagementId}/meetings`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateMeeting(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: MeetingPayload) => {
      const { data } = await axios.post<Meeting>(`/api/engagements/${engagementId}/meetings`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-meetings', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('미팅이 등록되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '미팅 등록에 실패했습니다.'), 'error'),
  })
}

export function useUpdateMeeting(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async ({ meetingId, payload }: { meetingId: number; payload: MeetingPayload }) => {
      const { data } = await axios.put<Meeting>(`/api/engagements/${engagementId}/meetings/${meetingId}`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-meetings', engagementId] })
      showToast('미팅 메모가 저장되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '미팅 저장에 실패했습니다.'), 'error'),
  })
}

export function useDeleteMeeting(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (meetingId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/meetings/${meetingId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-meetings', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('미팅이 삭제되었습니다.', 'info')
    },
  })
}

export function useGenerateMeetingBrief(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (meetingId: number) => {
      const { data } = await axios.post<Meeting>(`/api/engagements/${engagementId}/meetings/${meetingId}/brief`)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-meetings', engagementId] })
      showToast('AI 미팅 준비 브리프가 생성되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '미팅 준비 브리프 생성에 실패했습니다.'), 'error'),
  })
}

export function useAnalyzeMeetingNotes(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async ({ meetingId, rawNotes }: { meetingId: number; rawNotes: string }) => {
      const { data } = await axios.post<Meeting>(
        `/api/engagements/${engagementId}/meetings/${meetingId}/analyze`,
        { rawNotes }
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-meetings', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-actions', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('미팅 메모가 AI로 구조화되고 액션 아이템이 자동 등록되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '미팅 메모 AI 정리에 실패했습니다.'), 'error'),
  })
}

// ── 액션 아이템 ──

export function useActionItems(engagementId: number) {
  return useQuery<ActionItem[]>({
    queryKey: ['fde-actions', engagementId],
    queryFn: async () => {
      const { data } = await axios.get<ActionItem[]>(`/api/engagements/${engagementId}/actions`)
      return data
    },
    enabled: !!engagementId,
  })
}

export function useCreateActionItem(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (payload: ActionItemPayload) => {
      const { data } = await axios.post<ActionItem>(`/api/engagements/${engagementId}/actions`, payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-actions', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('액션 아이템이 추가되었습니다.', 'success')
    },
    onError: (err) => showToast(extractErrorMessage(err, '액션 등록에 실패했습니다.'), 'error'),
  })
}

export function useUpdateActionItem(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async ({ actionId, payload }: { actionId: number; payload: ActionItemPayload }) => {
      const { data } = await axios.put<ActionItem>(
        `/api/engagements/${engagementId}/actions/${actionId}`,
        payload
      )
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-actions', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
    },
    onError: (err) => showToast(extractErrorMessage(err, '액션 상태 변경에 실패했습니다.'), 'error'),
  })
}

export function useDeleteActionItem(engagementId: number) {
  const qc = useQueryClient()
  const showToast = useToastStore((s) => s.showToast)
  return useMutation({
    mutationFn: async (actionId: number) => {
      await axios.delete(`/api/engagements/${engagementId}/actions/${actionId}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['fde-actions', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-engagement', engagementId] })
      void qc.invalidateQueries({ queryKey: ['fde-dashboard'] })
      showToast('액션 아이템이 삭제되었습니다.', 'info')
    },
  })
}
