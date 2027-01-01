import { useState } from 'react'
import { ShieldCheck, KeyRound, AlertCircle, Lock } from 'lucide-react'
import axios from 'axios'
import { useAuthStore } from '../../store/authStore'
import { useToastStore } from '../../store/toastStore'

/**
 * 운영 환경(API_SECRET_TOKEN 설정 시)에서 비인증 사용자의 고객 과제 데이터 접근을 차단하는 전역 게이트.
 */
export default function AuthGate() {
  const [tokenInput, setTokenInput] = useState('')
  const [isVerifying, setIsVerifying] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const setAdminToken = useAuthStore((s) => s.setAdminToken)
  const showToast = useToastStore((s) => s.showToast)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tokenInput.trim()) {
      setErrorMsg('액세스 토큰을 입력해 주세요.')
      return
    }
    setIsVerifying(true)
    setErrorMsg(null)

    try {
      await axios.post(
        '/api/admin/verify-token',
        {},
        { headers: { 'X-API-Token': tokenInput.trim() } }
      )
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
            고객 과제, 미팅 기록, 업무 분석 및 아키텍처 설계 데이터 보호를 위해 액세스 토큰 인증이 필요합니다.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
      </div>
    </div>
  )
}
