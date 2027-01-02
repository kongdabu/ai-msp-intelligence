import { useState } from 'react'
import axios from 'axios'
import { Users, UserPlus, Trash2, Shield, CheckCircle2, Ban } from 'lucide-react'
import {
  useAllowedUsers,
  useCreateAllowedUser,
  useDeleteAllowedUser,
  useUpdateAllowedUser,
  AllowedUserItem,
} from '../../hooks/useAllowedUsers'
import { useAuthStore } from '../../store/authStore'
import { useToastStore } from '../../store/toastStore'

function extractErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: string }>(err) && err.response?.data?.message) {
    return err.response.data.message
  }
  return fallback
}

/**
 * 관리자(ADMIN)가 Google OAuth 로그인 허용 사용자(Allowlist)를 등록·권한 변경·비활성화·삭제하는 패널.
 */
export default function AllowedUsersPanel() {
  const { isAdmin, user: currentUser } = useAuthStore()
  const showToast = useToastStore((s) => s.showToast)

  const { data: users = [], isLoading } = useAllowedUsers(isAdmin)
  const createUser = useCreateAllowedUser()
  const updateUser = useUpdateAllowedUser()
  const deleteUser = useDeleteAllowedUser()

  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState<'ADMIN' | 'MEMBER'>('MEMBER')

  if (!isAdmin) {
    return (
      <section className="bg-white border border-gray-200 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-2">
          <Users size={18} className="text-slate-600" />
          <h2 className="text-base font-semibold text-gray-800">허가된 사용자 관리 (Google OAuth)</h2>
        </div>
        <p className="text-xs text-gray-500">
          허가 사용자 등록 및 권한 관리는 관리자(ADMIN) 계정만 접근할 수 있습니다.
        </p>
      </section>
    )
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) return
    try {
      await createUser.mutateAsync({
        email: trimmedEmail,
        name: name.trim() || undefined,
        role,
        enabled: true,
      })
      setEmail('')
      setName('')
      setRole('MEMBER')
      showToast(`${trimmedEmail} 계정을 허가 사용자로 등록했습니다.`, 'success')
    } catch (err) {
      showToast(extractErrorMessage(err, '허가 사용자 등록에 실패했습니다.'), 'error')
    }
  }

  const handleToggleEnabled = async (target: AllowedUserItem) => {
    try {
      await updateUser.mutateAsync({ id: target.id, enabled: !target.enabled })
      showToast(
        `${target.email} 계정을 ${!target.enabled ? '활성화' : '비활성화'}했습니다.`,
        'success'
      )
    } catch (err) {
      showToast(extractErrorMessage(err, '상태 변경에 실패했습니다.'), 'error')
    }
  }

  const handleToggleRole = async (target: AllowedUserItem) => {
    const nextRole = target.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'
    try {
      await updateUser.mutateAsync({ id: target.id, role: nextRole })
      showToast(`${target.email} 계정의 역할을 ${nextRole}(으)로 변경했습니다.`, 'success')
    } catch (err) {
      showToast(extractErrorMessage(err, '역할 변경에 실패했습니다.'), 'error')
    }
  }

  const handleDelete = async (target: AllowedUserItem) => {
    if (!window.confirm(`${target.email} 계정을 허가 목록에서 삭제하시겠습니까?`)) {
      return
    }
    try {
      await deleteUser.mutateAsync(target.id)
      showToast(`${target.email} 계정을 삭제했습니다.`, 'success')
    } catch (err) {
      showToast(extractErrorMessage(err, '사용자 삭제에 실패했습니다.'), 'error')
    }
  }

  return (
    <section className="bg-white border border-gray-200 rounded-lg p-5 space-y-4">
      <div>
        <div className="flex items-center gap-2">
          <Users size={18} className="text-blue-600" />
          <h2 className="text-base font-semibold text-gray-800">허가된 사용자 관리 (Google OAuth)</h2>
        </div>
        <p className="mt-1 text-xs text-gray-500">
          여기에 등록되고 활성화된 Google 이메일 계정만 워크벤치에 로그인할 수 있습니다.
        </p>
      </div>

      {/* 신규 허가 사용자 추가 폼 */}
      <form onSubmit={(e) => void handleAdd(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Google 이메일 (예: member@company.com)"
          className="sm:col-span-5 border border-gray-300 rounded-md text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="이름 (선택)"
          className="sm:col-span-3 border border-gray-300 rounded-md text-xs px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as 'ADMIN' | 'MEMBER')}
          className="sm:col-span-2 border border-gray-300 rounded-md text-xs px-2.5 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="MEMBER">MEMBER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <button
          type="submit"
          disabled={createUser.isPending}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
        >
          <UserPlus size={14} />
          등록
        </button>
      </form>

      {/* 등록 사용자 목록 */}
      {isLoading ? (
        <div className="text-xs text-gray-400 py-4 text-center">사용자 목록 불러오는 중...</div>
      ) : users.length === 0 ? (
        <div className="text-xs text-gray-500 py-6 text-center border border-dashed border-gray-200 rounded-lg">
          등록된 허가 사용자가 없습니다.
        </div>
      ) : (
        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
              <tr>
                <th className="px-3 py-2 font-semibold">사용자</th>
                <th className="px-3 py-2 font-semibold">역할</th>
                <th className="px-3 py-2 font-semibold">상태</th>
                <th className="px-3 py-2 font-semibold hidden md:table-cell">최근 로그인</th>
                <th className="px-3 py-2 font-semibold text-right">관리</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map((item) => {
                const isSelf = currentUser?.email?.toLowerCase() === item.email.toLowerCase()
                return (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-gray-900 flex items-center gap-1.5">
                        <span>{item.name || item.email}</span>
                        {isSelf && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-blue-700">
                            나
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500">{item.email}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        disabled={isSelf || updateUser.isPending}
                        onClick={() => void handleToggleRole(item)}
                        title={isSelf ? '본인 역할은 변경할 수 없습니다' : '클릭하여 ADMIN/MEMBER 전환'}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold transition-colors ${
                          item.role === 'ADMIN'
                            ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        } disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer`}
                      >
                        {item.role === 'ADMIN' && <Shield size={11} />}
                        {item.role}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          item.enabled
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {item.enabled ? <CheckCircle2 size={11} /> : <Ban size={11} />}
                        {item.enabled ? '활성' : '비활성'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-gray-500 hidden md:table-cell">
                      {item.lastLoginAt
                        ? new Date(item.lastLoginAt).toLocaleString('ko-KR')
                        : '미접속'}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        disabled={isSelf || updateUser.isPending}
                        onClick={() => void handleToggleEnabled(item)}
                        className="rounded border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {item.enabled ? '비활성화' : '활성화'}
                      </button>
                      <button
                        type="button"
                        disabled={isSelf || deleteUser.isPending}
                        onClick={() => void handleDelete(item)}
                        className="inline-flex items-center rounded border border-rose-200 bg-rose-50 p-1 text-rose-600 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        title="삭제"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
