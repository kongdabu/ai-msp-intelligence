import { Link } from 'react-router-dom'
import { Briefcase, Layers, Radar, ArrowRight } from 'lucide-react'

export default function WorkbenchHome() {
  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs">
        <div className="text-xs font-bold text-blue-600 uppercase tracking-wider">FDE Workbench</div>
        <h2 className="text-2xl font-extrabold text-gray-900 mt-1">고객 AX 과제 주도 워크스페이스</h2>
        <p className="text-sm text-gray-600 mt-2">
          고객 Facing, 업무 분석, Agentic 아키텍처 상세설계 및 버전 관리를 한곳에서 수행합니다.
        </p>
        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            to="/engagements"
            className="rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:bg-blue-50/40 transition-colors flex flex-col justify-between"
          >
            <div>
              <Briefcase className="text-blue-600 mb-2" size={20} />
              <div className="font-bold text-gray-900">고객 과제</div>
              <p className="text-xs text-gray-500 mt-1">이해관계자, 미팅 정리, 업무 분석, 아키텍처 상세설계</p>
            </div>
            <div className="mt-3 text-xs font-semibold text-blue-600 flex items-center gap-1">
              과제 목록으로 <ArrowRight size={13} />
            </div>
          </Link>
          <Link
            to="/patterns"
            className="rounded-xl border border-gray-200 p-4 hover:border-indigo-300 hover:bg-indigo-50/40 transition-colors flex flex-col justify-between"
          >
            <div>
              <Layers className="text-indigo-600 mb-2" size={20} />
              <div className="font-bold text-gray-900">패턴 & 아카이브</div>
              <p className="text-xs text-gray-500 mt-1">OSS / CSP / GCP+OSS 레퍼런스 패턴 및 과거 아키텍처 이력</p>
            </div>
            <div className="mt-3 text-xs font-semibold text-indigo-600 flex items-center gap-1">
              아카이브 보기 <ArrowRight size={13} />
            </div>
          </Link>
          <Link
            to="/radar"
            className="rounded-xl border border-gray-200 p-4 hover:border-emerald-300 hover:bg-emerald-50/40 transition-colors flex flex-col justify-between"
          >
            <div>
              <Radar className="text-emerald-600 mb-2" size={20} />
              <div className="font-bold text-gray-900">인더스트리 레이더</div>
              <p className="text-xs text-gray-500 mt-1">고객 미팅·제안 맥락을 지원하는 산업 동향 인텔리전스</p>
            </div>
            <div className="mt-3 text-xs font-semibold text-emerald-600 flex items-center gap-1">
              레이더 보기 <ArrowRight size={13} />
            </div>
          </Link>
        </div>
      </div>
    </div>
  )
}
