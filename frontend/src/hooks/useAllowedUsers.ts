import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'

export interface AllowedUserItem {
  id: number
  email: string
  name: string | null
  role: 'ADMIN' | 'MEMBER'
  enabled: boolean
  pictureUrl: string | null
  createdBy: string | null
  createdAt: string
  lastLoginAt: string | null
}

export interface CreateAllowedUserPayload {
  email: string
  name?: string
  role: 'ADMIN' | 'MEMBER'
  enabled?: boolean
}

export interface UpdateAllowedUserPayload {
  id: number
  name?: string
  role?: 'ADMIN' | 'MEMBER'
  enabled?: boolean
}

const QUERY_KEY = ['admin', 'allowed-users']

export function useAllowedUsers(enabled: boolean) {
  return useQuery<AllowedUserItem[]>({
    queryKey: QUERY_KEY,
    queryFn: async () => {
      const { data } = await axios.get<AllowedUserItem[]>('/api/admin/users')
      return data
    },
    enabled,
  })
}

export function useCreateAllowedUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CreateAllowedUserPayload) => {
      const { data } = await axios.post<AllowedUserItem>('/api/admin/users', payload)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useUpdateAllowedUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, ...body }: UpdateAllowedUserPayload) => {
      const { data } = await axios.put<AllowedUserItem>(`/api/admin/users/${id}`, body)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useDeleteAllowedUser() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(`/api/admin/users/${id}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}
