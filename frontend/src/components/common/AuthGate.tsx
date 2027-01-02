import { useEffect, useRef, useState } from 'react'
import { ShieldCheck, KeyRound, AlertCircle, Lock, ShieldAlert } from 'lucide-react'
import axios from 'axios'
import { useAuthStore } from '../../store/authStore'
import { useToastStore } from '../../store/toastStore'

const GOOGLE_GSI_SCRIPT_ID = 'google-identity-services-sdk'
const GOOGLE_GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

function loadGoogleGsiScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve()
      return
    }
    const existing = document.getElementById(GOOGLE_GSI_SCRIPT_ID) as HTMLScriptElement | null
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Google 로그인 SDK를 불러오지 못했습니다.')), {
        once: true,
      })
      return
    }
    const script = document.createElement('script')
    script.id = GOOGLE_GSI_SCRIPT_ID
    script.src = GOOGLE_GSI_SCRIPT_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Google 로그인 SDK를 불러오지 못했습니다.'))
    document.head.appendChild(script)
  })
}

/**
 * 운영 환경에서 비인증 사용자의 고객 과제 데이터 접근을 차단하는 전역 로그인 게이트.
 * - GOOGLE_OAUTH 모드: Google Sign-In + 서버 측 허가 사용자(Allowlist) 검증 후 HttpOnly 쿠키 세션 발급
 * - API_TOKEN 모드: 과도기/수동 환경용 API 토큰 폴백 로그인
 */
export default function AuthGate() {
  const { authMode, googleClientId, loginWithGoogle, setAdminToken } = useAuthStore()
  const showToast = useToastStore((s) => s.showToast)

  const [tokenInput, setTokenInput] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [isForbidden, setIsForbidden] = useState(false)
  const [sdkReady, setSdkReady] = useState(false)
  const googleButtonRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (authMode !== 'GOOGLE_OAUTH' || !googleClientId) {
      return
    }
    let cancelled = false

    const initGoogleSignIn = async () => {
      try {
        await loadGoogleGsiScript()
        if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) {
          return
        }

        window.google.accounts.id.initialize({
          client_id: googleClientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          callback: async (response) => {
            if (!response.credential) {
              setErrorMsg('Google 인증 토큰을 수신하지 못했습니다. 다시 시도해 주세요.')
              return
            }
            setIsVerifying(true)
            setErrorMsg(null)
            setIsForbidden(false)
            try {
              await loginWithGoogle(response.credential)
              showToast('Google 계정 인증이 완료되었습니다.', 'success')
            } catch (err: unknown) {
              if (axios.isAxiosError<{ message?: string }>(err)) {
                const status = err.response?.status
                const serverMessage = err.response?.data?.message
                if (status === 403) {
                  setIsForbidden(true)
                  setErrorMsg(
                    serverMessage ||
                      '접근이 허가되지 않은 Google 계정입니다. 관리자에게 계정 등록을 요청해 주세요.'
                  )
                } else if (status === 429) {
                  setErrorMsg('로그인 시도가 너무 많습니다. 1분 후 다시 시도해 주세요.')
                } else {
                  setErrorMsg(serverMessage || 'Google 로그인 검증 중 오류가 발생했습니다.')
                }
              } else {
                setErrorMsg('Google 로그인 처리 중 오류가 발생했습니다.')
              }
            } finally {
              setIsVerifying(false)
            }
          },
        })

        googleButtonRef.current.innerHTML = ''
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'rectangular',
          width: 340,
          locale: 'ko',
        })
        setSdkReady(true)
      } catch (e) {
        if (!cancelled) {
          setErrorMsg(e instanceof Error ? e.message : 'Google 로그인 버튼을 초기화하지 못했습니다.')
        }
      }
    }

    void initGoogleSignIn()
    return () => {
      cancelled = true
    }
  }, [authMode, googleClientId, loginWithGoogle, showToast])

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tokenInput.trim()) {
      setErrorMsg('액세스 토큰을 입력해 주세요.')
      return
    }
    setIsVerifying(true)
    setErrorMsg(null)

    try {
      await axios.post('/api/admin/verify-token', {}, { headers: { 'X-API-Token': tokenInput.trim() } })
      setAdminToken(tokenInput.trim())
      showToast('FDE Workbench 인증이 완료되었습니다.', 'success')
    } catch (err: unknown) {
      if (axios.isAxiosError<{ message?: string }>(err) && err.response?.status === 401) {
        setErrorMsg('토큰이 일치하지 않습니다. 올바른 액세스 토큰을 입력하세요.')
      } else {
        const message = axios.isAxiosError<{ message?: string }>(err)
          ? err.response?.data?.message
          : undefined
        setErrorMsg(message || '인증 요청 중 오류가 발생했습니다.')
      }
    } finally {
      setIsVerifying(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl border border-slate-200">
        <div className="flex items-center gap-3 mb-6">
          <div className="rounded-xl bg-blue-600 p-2.5 text-white">
            <ShieldCheck size={24} />
          </div>
          <div>
            <div className="text-xs font-bold tracking-wider uppercase text-blue-600">AI MSP</div>
            <h1 className="text-xl font-extrabold text-slate-900">FDE Workbench</h1>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 mb-6 flex items-start gap-2.5">
          <Lock size={15} className="text-slate-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {authMode === 'GOOGLE_OAUTH'
              ? '사전 허가된 팀원 Google 계정으로 로그인해 주세요. 인증 후 서버에서 허가 여부를 검증하여 안전하게 세션을 발급합니다.'
              : '고객 과제, 미팅 기록, 업무 분석 및 아키텍처 설계 데이터 보호를 위해 액세스 토큰 인증이 필요합니다.'}
          </p>
        </div>

        {authMode === 'GOOGLE_OAUTH' ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-center min-h-[48px]">
              <div ref={googleButtonRef} className="flex justify-center" />
              {!sdkReady && !errorMsg && (
                <div className="text-xs text-slate-400 py-2">Google 로그인 버튼 준비 중...</div>
              )}
              {isVerifying && (
                <div className="text-xs text-blue-600 font-medium mt-3">
                  Google 계정 및 접근 권한을 확인하는 중...
                </div>
              )}
            </div>

            {errorMsg && (
              <div
                className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
                  isForbidden
                    ? 'border-amber-200 bg-amber-50 text-amber-900'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {isForbidden ? (
                  <ShieldAlert size={16} className="shrink-0 text-amber-600 mt-0.5" />
                ) : (
                  <AlertCircle size={16} className="shrink-0 text-rose-600 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="font-bold">
                    {isForbidden ? '접근 권한이 등록되지 않은 계정입니다' : '로그인 실패'}
                  </div>
                  <p className="leading-relaxed">{errorMsg}</p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleTokenSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <KeyRound size={14} className="text-slate-500" />
                액세스 토큰 (API_SECRET_TOKEN)
              </label>
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="액세스 토큰을 입력하세요"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                autoFocus
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle size={15} className="shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isVerifying}
              className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              {isVerifying ? '인증 확인 중...' : '워크벤치 입장'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
