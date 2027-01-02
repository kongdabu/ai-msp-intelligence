import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/layout/Sidebar'
import Header from './components/layout/Header'
import Toaster from './components/common/Toaster'
import AuthGate from './components/common/AuthGate'
import WorkbenchHome from './pages/WorkbenchHome'
import Engagements from './pages/Engagements'
import EngagementDetail from './pages/EngagementDetail'
import PatternsArchive from './pages/PatternsArchive'
import Radar from './pages/Radar'
import StrategyReports from './pages/StrategyReports'
import StoredRadarReports from './pages/StoredRadarReports'
import WatchListSettings from './pages/WatchListSettings'
import Settings from './pages/Settings'
import { useAuthStore } from './store/authStore'

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { authChecked, tokenRequired, authenticated, authError, checkAuthStatus } = useAuthStore()

  useEffect(() => {
    void checkAuthStatus()
  }, [checkAuthStatus])

  // 인증 상태 확인 중 로딩
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center text-sm text-gray-500">
        워크벤치 인증 상태 확인 중...
      </div>
    )
  }

  // 서버 인증 상태 확인 실패 시 Fail-closed 재시도 화면
  if (authError) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4 text-center">
          <div className="text-base font-bold text-slate-900">서버 연결 확인 필요</div>
          <p className="text-xs text-slate-600 leading-relaxed">{authError}</p>
          <button
            type="button"
            onClick={() => void checkAuthStatus()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            다시 시도
          </button>
        </div>
      </div>
    )
  }

  // 인증이 필요한 환경에서는 비인증 접근 차단
  if (tokenRequired && !authenticated) {
    return (
      <>
        <AuthGate />
        <Toaster />
      </>
    )
  }

  return (
    <BrowserRouter>
      <div className="flex min-h-screen bg-gray-50">
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-20 md:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex-1 flex flex-col min-w-0">
          <Header onMenuClick={() => setSidebarOpen(true)} />
          <main className="flex-1 overflow-auto">
            <Routes>
              <Route path="/" element={<WorkbenchHome />} />
              <Route path="/engagements" element={<Engagements />} />
              <Route path="/engagements/:id" element={<EngagementDetail />} />
              <Route path="/patterns" element={<PatternsArchive />} />
              <Route path="/radar" element={<Radar />} />
              <Route path="/strategy-reports" element={<StrategyReports />} />
              <Route path="/stored-radar-reports" element={<StoredRadarReports />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/settings/watch-list" element={<WatchListSettings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
      <Toaster />
    </BrowserRouter>
  )
}
