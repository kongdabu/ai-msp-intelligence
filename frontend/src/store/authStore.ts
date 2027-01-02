import { create } from 'zustand'
import axios from 'axios'

const ADMIN_TOKEN_KEY = 'ai_msp_admin_token'

export type AuthMode = 'GOOGLE_OAUTH' | 'API_TOKEN' | 'DISABLED'

export interface AuthUser {
  email: string
  name: string | null
  role: 'ADMIN' | 'MEMBER' | string
  pictureUrl: string | null
  authType: string
}

interface AuthStatusApiResponse {
  authMode: AuthMode
  authRequired: boolean
  authenticated: boolean
  googleClientId: string | null
  user: AuthUser | null
}

interface AuthStore {
  authMode: AuthMode | null
  googleClientId: string | null
  user: AuthUser | null
  authenticated: boolean
  adminToken: string | null
  isAdmin: boolean
  tokenRequired: boolean | null
  authChecked: boolean
  authError: string | null
  setAdminToken: (token: string) => void
  clearAdminToken: () => void
  loginWithGoogle: (credential: string) => Promise<void>
  logout: () => Promise<void>
  checkAuthStatus: () => Promise<void>
}

// HttpOnly 세션 쿠키 전송을 위해 기본 withCredentials 활성화
axios.defaults.withCredentials = true

const initialToken = localStorage.getItem(ADMIN_TOKEN_KEY)

// API_TOKEN 폴백 모드에서만 저장된 X-API-Token 헤더 첨부
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY)
  if (token) {
    config.headers['X-API-Token'] = token
  }
  return config
})

export const useAuthStore = create<AuthStore>((set) => ({
  authMode: null,
  googleClientId: null,
  user: null,
  authenticated: false,
  adminToken: initialToken,
  isAdmin: false,
  tokenRequired: null,
  authChecked: false,
  authError: null,

  setAdminToken: (token: string) => {
    const trimmed = token.trim()
    localStorage.setItem(ADMIN_TOKEN_KEY, trimmed)
    set({
      adminToken: trimmed,
      authenticated: true,
      isAdmin: true,
      authError: null,
    })
  },

  clearAdminToken: () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    set({
      adminToken: null,
      user: null,
      authenticated: false,
      isAdmin: false,
    })
  },

  loginWithGoogle: async (credential: string) => {
    const { data } = await axios.post<AuthStatusApiResponse>('/api/auth/google', { credential })
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    const isAdmin = data.user?.role === 'ADMIN'
    set({
      authMode: data.authMode,
      googleClientId: data.googleClientId,
      user: data.user,
      authenticated: data.authenticated,
      isAdmin,
      adminToken: null,
      tokenRequired: data.authRequired,
      authChecked: true,
      authError: null,
    })
  },

  logout: async () => {
    try {
      await axios.post('/api/auth/logout')
    } catch {
      // 서버 쿠키 만료 실패 시에도 클라이언트 인증 상태는 초기화
    }
    localStorage.removeItem(ADMIN_TOKEN_KEY)
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect()
    }
    set({
      user: null,
      authenticated: false,
      isAdmin: false,
      adminToken: null,
    })
  },

  checkAuthStatus: async () => {
    set({ authError: null })
    try {
      const { data } = await axios.get<AuthStatusApiResponse>('/api/auth/status')

      if (data.authMode === 'GOOGLE_OAUTH') {
        // Google OAuth 모드에서는 브라우저 localStorage 토큰을 사용하지 않는다.
        localStorage.removeItem(ADMIN_TOKEN_KEY)
        set({
          authMode: data.authMode,
          googleClientId: data.googleClientId,
          user: data.user,
          authenticated: data.authenticated,
          isAdmin: data.authenticated && data.user?.role === 'ADMIN',
          adminToken: null,
          tokenRequired: data.authRequired,
          authChecked: true,
          authError: null,
        })
        return
      }

      if (data.authMode === 'API_TOKEN') {
        const savedToken = localStorage.getItem(ADMIN_TOKEN_KEY)
        if (savedToken) {
          try {
            await axios.post('/api/admin/verify-token', {}, { headers: { 'X-API-Token': savedToken } })
            set({
              authMode: 'API_TOKEN',
              googleClientId: null,
              user: data.user,
              authenticated: true,
              isAdmin: true,
              adminToken: savedToken,
              tokenRequired: true,
              authChecked: true,
              authError: null,
            })
            return
          } catch {
            localStorage.removeItem(ADMIN_TOKEN_KEY)
          }
        }
        set({
          authMode: 'API_TOKEN',
          googleClientId: null,
          user: null,
          authenticated: false,
          isAdmin: false,
          adminToken: null,
          tokenRequired: true,
          authChecked: true,
          authError: null,
        })
        return
      }

      // DISABLED (로컬 개발 모드)
      set({
        authMode: 'DISABLED',
        googleClientId: null,
        user: data.user,
        authenticated: true,
        isAdmin: true,
        adminToken: null,
        tokenRequired: false,
        authChecked: true,
        authError: null,
      })
    } catch {
      // Fail-closed: 인증 상태 확인 실패 시 고객 데이터 접근 차단
      set({
        tokenRequired: true,
        authenticated: false,
        isAdmin: false,
        user: null,
        authChecked: true,
        authError: '서버 인증 상태를 확인할 수 없습니다. 백엔드 서버 연결을 확인한 뒤 다시 시도해 주세요.',
      })
    }
  },
}))

// 401 응답 시 세션/토큰 상태 초기화하여 로그인 화면으로 전환
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url: string = error?.config?.url ?? ''
    if (
      status === 401 &&
      !url.includes('/api/admin/verify-token') &&
      !url.includes('/api/auth/google') &&
      !url.includes('/api/auth/status')
    ) {
      const state = useAuthStore.getState()
      if (state.tokenRequired) {
        state.clearAdminToken()
      }
    }
    return Promise.reject(error)
  }
)
