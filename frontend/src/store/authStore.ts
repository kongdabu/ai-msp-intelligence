import { create } from 'zustand'
import axios from 'axios'

const ADMIN_TOKEN_KEY = 'ai_msp_admin_token'

interface AuthStore {
  adminToken: string | null
  isAdmin: boolean
  tokenRequired: boolean | null
  authChecked: boolean
  authError: string | null
  setAdminToken: (token: string) => void
  clearAdminToken: () => void
  checkAuthStatus: () => Promise<void>
}

const initialToken = localStorage.getItem(ADMIN_TOKEN_KEY)

// 모든 API 요청에 저장된 X-API-Token 헤더 자동 첨부
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (token) {
    config.headers['X-API-Token'] = token
  }
  return config
})

export const useAuthStore = create<AuthStore>((set) => ({
  adminToken: initialToken,
  isAdmin: !!initialToken,
  tokenRequired: null,
  authChecked: false,
  authError: null,
  setAdminToken: (token: string) => {
    const trimmed = token.trim()
    localStorage.setItem(ADMIN_TOKEN_KEY, trimmed)
    set({ adminToken: trimmed, isAdmin: true, authError: null })
  },
  clearAdminToken: () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    set({ adminToken: null, isAdmin: false })
  },
  checkAuthStatus: async () => {
    set({ authError: null })
    try {
      const { data } = await axios.get<{ tokenRequired: boolean }>('/api/admin/auth-status')
      const required = Boolean(data?.tokenRequired)
      const savedToken = localStorage.getItem(ADMIN_TOKEN_KEY)

      if (required && savedToken) {
        try {
          await axios.post('/api/admin/verify-token', {}, { headers: { 'X-API-Token': savedToken } })
          set({ tokenRequired: true, isAdmin: true, adminToken: savedToken, authChecked: true, authError: null })
          return
        } catch {
          localStorage.removeItem(ADMIN_TOKEN_KEY)
          set({ tokenRequired: true, isAdmin: false, adminToken: null, authChecked: true, authError: null })
          return
        }
      }

      set({
        tokenRequired: required,
        isAdmin: !required,
        adminToken: savedToken,
        authChecked: true,
        authError: null,
      })
    } catch {
      // Fail-closed: 인증 상태 확인 실패 시 고객 데이터 접근을 허용하지 않고 재시도 안내
      set({
        tokenRequired: true,
        isAdmin: false,
        authChecked: true,
        authError: '서버 인증 상태를 확인할 수 없습니다. 백엔드 서버 연결을 확인한 뒤 다시 시도해 주세요.',
      })
    }
  },
}))

// 401 응답 시 만료/불일치 토큰 초기화하여 인증 화면으로 전환
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url: string = error?.config?.url ?? ''
    if (status === 401 && !url.includes('/api/admin/verify-token')) {
      const state = useAuthStore.getState()
      if (state.tokenRequired) {
        state.clearAdminToken()
      }
    }
    return Promise.reject(error)
  }
)
