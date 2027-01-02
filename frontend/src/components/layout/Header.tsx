import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Menu, Lock, Unlock, LogOut, Shield } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useToastStore } from '../../store/toastStore'
import { toSafeHttpUrl } from '../../utils/safeUrl'
import AdminAuthModal from '../common/AdminAuthModal'

const pageTitles: Record<string, { title: string; description: string }> = {
  '/': { title: 'FDE 워크벤치 홈', description: '진행 중인 고객 AX 과제, 예정 미팅 및 마감 임박 액션 현황' },
  '/engagements': { title: '고객 과제', description: '고객별 AX 과제 발굴·업무분석·Agentic 아키텍처 통합 관리' },
  '/patterns': { title: '패턴 & 아카이브', description: 'OSS·CSP·GCP+OSS 레퍼런스 패턴 및 과거 아키텍처 버전 이력 검색' },
  '/radar': { title: '인더스트리 레이더', description: '35개 주요 사업자 동향 및 6대 산업 재편 관점 검증 신호' },
  '/strategy-reports': { title: '데일리 브리핑', description: '일간 산업 신호 종합, 밸류체인 재편 및 Top 3 Action 리포트' },
  '/stored-radar-reports': { title: '저장된 Radar', description: '외부 수집·저장된 AI Services Radar 보고서 아카이브' },
  '/settings/watch-list': { title: 'Watch List 설정', description: 'Radar 감시 대상 기업 및 우선순위 관리' },
  '/settings': { title: '시스템 설정', description: '수집·AI 분석 파라미터 및 허가된 사용자 관리' },
}

function resolvePageMeta(pathname: string) {
  if (pageTitles[pathname]) return pageTitles[pathname]
  if (pathname.startsWith('/engagements/')) {
    return {
      title: '고객 과제 워크스페이스',
      description: '고객 Facing · 업무 분석 · Agentic 아키텍처 상세설계 및 버전 관리',
    }
  }
  return { title: 'FDE Workbench', description: '' }
}

interface HeaderProps {
  onMenuClick: () => void
}

export default function Header({ onMenuClick }: HeaderProps) {
  const { pathname } = useLocation()
  const { title, description } = resolvePageMeta(pathname)
  const { authMode, user, isAdmin, tokenRequired, logout } = useAuthStore()
  const showToast = useToastStore((s) => s.showToast)
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false)

  const safeAvatarUrl = toSafeHttpUrl(user?.pictureUrl)

  const handleLogout = async () => {
    await logout()
    showToast('로그아웃되었습니다.', 'info')
  }

  return (
    <>
      <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3 sticky top-0 z-20 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <button
            className="md:hidden shrink-0 text-gray-500 hover:text-gray-700 p-1"
            onClick={onMenuClick}
            aria-label="메뉴 열기"
          >
            <Menu size={22} />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-gray-900 truncate">{title}</h1>
            <p className="text-xs sm:text-sm text-gray-500 hidden sm:block">{description}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {authMode === 'GOOGLE_OAUTH' && user && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5">
                {safeAvatarUrl ? (
                  <img
                    src={safeAvatarUrl}
                    alt={user.name || user.email}
                    className="h-5 w-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="h-5 w-5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {(user.name || user.email).slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="hidden sm:flex flex-col leading-tight">
                  <span className="text-xs font-semibold text-slate-800 max-w-[140px] truncate">
                    {user.name || user.email}
                  </span>
                  <span className="text-[10px] text-slate-500 max-w-[140px] truncate">{user.email}</span>
                </div>
                <span
                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    user.role === 'ADMIN'
                      ? 'bg-indigo-100 text-indigo-700'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {user.role === 'ADMIN' && <Shield size={10} />}
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                title="로그아웃"
              >
                <LogOut size={13} />
                <span className="hidden sm:inline">로그아웃</span>
              </button>
            </div>
          )}

          {authMode === 'API_TOKEN' && tokenRequired === true && (
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                isAdmin
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
              title={isAdmin ? '인증 활성 중 (클릭하여 해제)' : '토큰 인증'}
            >
              {isAdmin ? (
                <>
                  <Unlock size={13} className="text-emerald-600" />
                  <span>인증 활성</span>
                </>
              ) : (
                <>
                  <Lock size={13} className="text-slate-400" />
                  <span>토큰 인증</span>
                </>
              )}
            </button>
          )}

          {/* 날짜 배지 */}
          <div className="text-xs text-gray-500 border border-gray-200 bg-gray-50 rounded-lg px-2.5 py-1.5 hidden lg:block font-medium">
            {new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>
      </header>

      <AdminAuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </>
  )
}
