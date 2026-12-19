'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  Search,
  SlidersHorizontal,
  Unlock,
  Wallet,
} from 'lucide-react';
import AdminShell from '@/components/admin/AdminShell';
import {
  AdminBalanceAdjustModal,
  AdminPlanGrantModal,
} from '@/components/admin/AdminUserPlanModal';
import { apiFetch } from '@/lib/http';
import { formatDateShort, formatVnd } from '@/lib/format';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<
    'ALL' | 'PAID' | 'ADMIN_GRANT' | 'SUSPENDED'
  >('ALL');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [editingPlanUser, setEditingPlanUser] = useState<any | null>(null);
  const [editingBalanceUser, setEditingBalanceUser] = useState<any | null>(null);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (filterMode === 'PAID') qs.set('planSource', 'PAID');
      if (filterMode === 'ADMIN_GRANT') qs.set('planSource', 'ADMIN_GRANT');
      if (filterMode === 'SUSPENDED') qs.set('status', 'SUSPENDED');
      const res = await apiFetch<any[]>(`/api/admin/users?${qs.toString()}`);
      setUsers(res || []);
    } finally {
      setLoading(false);
    }
  }, [filterMode, search]);

  useEffect(() => {
    const t = window.setTimeout(() => void loadUsers(), 200);
    return () => window.clearTimeout(t);
  }, [loadUsers]);

  const handleSendPasswordReset = async (u: any) => {
    setBusyUserId(u.id);
    setToast(null);
    try {
      const res = await apiFetch<any>(
        `/api/admin/users/${u.id}/send-password-reset`,
        { method: 'POST' },
      );
      setToast({ tone: 'ok', text: res.message });
    } catch (err: any) {
      setToast({
        tone: 'err',
        text: err.message || 'Không thể gửi Email khôi phục mật khẩu',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleLock = async (u: any) => {
    const nextStatus = u.accountStatus === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setBusyUserId(u.id);
    setToast(null);
    try {
      const res = await apiFetch<any>(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ accountStatus: nextStatus }),
      });
      setToast({ tone: 'ok', text: res.message });
      await loadUsers();
    } catch (err: any) {
      setToast({ tone: 'err', text: err.message || 'Không thể cập nhật trạng thái' });
    } finally {
      setBusyUserId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý Người dùng & Gói cước"
      subtitle="Tra cứu hồ sơ, gửi Email đặt lại mật khẩu và cấp gói miễn phí (tách biệt hoàn toàn khỏi doanh thu thực)"
    >
      {toast && (
        <div
          className={`mb-5 flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-medium ${
            toast.tone === 'ok'
              ? 'bg-[#F0FDF4] text-[#15803D]'
              : 'bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {/* Thanh tìm kiếm & bộ lọc phẳng */}
      <div className="flex flex-col justify-between gap-3 pb-5 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7A766D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tên, email, mã REF..."
            className="w-full rounded-xl border border-[#D2CEC3] bg-[#FAF9F6] py-2 pl-9 pr-3 text-xs text-[#141413] outline-none focus:border-[#141413] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {[
            { id: 'ALL', label: 'Tất cả' },
            { id: 'PAID', label: 'Mua thực tế' },
            { id: 'ADMIN_GRANT', label: 'Admin cấp Free (0đ DT)' },
            { id: 'SUSPENDED', label: 'Đang khóa' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id as any)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                filterMode === tab.id
                  ? 'bg-[#141413] text-[#FAF9F6]'
                  : 'bg-[#F5F3EE] text-[#5C5952] hover:text-[#141413]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bảng danh sách người dùng phẳng (chỉ dùng đường kẻ ngang divide-y) */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E2DA] text-[11px] font-semibold uppercase tracking-wider text-[#6E6B63]">
              <th className="py-3 pr-4">Người dùng</th>
              <th className="px-3 py-3">Gói & Nguồn kích hoạt</th>
              <th className="px-3 py-3">Mức dùng</th>
              <th className="px-3 py-3">Mã REF & Ví</th>
              <th className="py-3 pl-3 text-right">Thao tác quản trị</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDEAE2]">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#6E6B63]">
                  Đang tải danh sách tài khoản...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-[#6E6B63]">
                  Không tìm thấy người dùng phù hợp.
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="align-top">
                  <td className="py-3.5 pr-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[#141413]">
                        {u.fullName}
                      </span>
                      {u.role === 'ADMIN' && (
                        <span className="rounded bg-[#141413] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                          ADMIN
                        </span>
                      )}
                      {u.accountStatus === 'SUSPENDED' && (
                        <span className="rounded bg-[#FEF2F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#991B1B]">
                          ĐÃ KHÓA
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[#5C5952]">{u.email}</p>
                    <p className="mt-0.5 text-[11px] text-[#7A766D]">
                      {u.brandName} • Mở ngày {formatDateShort(u.createdAt)}
                    </p>
                  </td>

                  <td className="px-3 py-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono font-bold text-[#141413]">
                        {u.planTier}
                      </span>
                      {u.planTier !== 'FREE' && u.planSource === 'PAID' && (
                        <span className="rounded bg-[#F0FDF4] px-2 py-0.5 text-[11px] font-medium text-[#15803D]">
                          Mua thực tế
                        </span>
                      )}
                      {u.planTier !== 'FREE' && u.planSource === 'ADMIN_GRANT' && (
                        <span className="rounded bg-[#FFF7ED] px-2 py-0.5 text-[11px] font-semibold text-[#B45309]">
                          Admin cấp Free • 0đ DT
                        </span>
                      )}
                      {u.planTier !== 'FREE' &&
                        u.planSource === 'REFERRAL_REWARD' && (
                          <span className="rounded bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]">
                            Đổi Ví REF
                          </span>
                        )}
                    </div>
                    {u.planExpiresAt && u.planTier !== 'FREE' && (
                      <p className="mt-0.5 text-[11px] text-[#6E6B63]">
                        Hạn: {formatDateShort(u.planExpiresAt)}
                      </p>
                    )}
                    {u.planSource === 'ADMIN_GRANT' && u.planGrantNote && (
                      <p className="mt-1 max-w-[230px] text-[11px] text-[#9A3412]">
                        {u.planGrantNote}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-3.5 font-mono text-[11.5px] text-[#4A4843]">
                    <p>
                      Phòng: {u.roomsCreatedCount}
                      {u.planTier === 'FREE' ? `/${u.freeRoomsLimit}` : ' (∞)'}
                    </p>
                    <p className="mt-0.5">
                      Lượt AI: {u.aiCallsUsedCount}
                      {u.planTier === 'FREE' ? `/${u.freeAiLimit}` : ' (∞)'}
                    </p>
                  </td>

                  <td className="px-3 py-3.5 font-mono text-[11.5px]">
                    <p className="text-[#4A4843]">{u.referralCode || '—'}</p>
                    <p className="mt-0.5 font-semibold text-[#15803D]">
                      {formatVnd(u.commissionBalance || 0)}
                    </p>
                  </td>

                  <td className="py-3.5 pl-3 text-right">
                    <div className="inline-flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingPlanUser(u)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F5F3EE] px-2.5 py-1.5 font-medium text-[#141413] hover:bg-[#EDEAE2]"
                      >
                        <SlidersHorizontal className="h-3 w-3" />
                        <span>Cấp gói</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyUserId === u.id}
                        onClick={() => void handleSendPasswordReset(u)}
                        title="Gửi Email chứa link khôi phục & mã 8 số tới người dùng"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F5F3EE] px-2.5 py-1.5 font-medium text-[#141413] hover:bg-[#EDEAE2] disabled:opacity-50"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>Cấp pass (Email)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditingBalanceUser(u)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#F5F3EE] px-2.5 py-1.5 font-medium text-[#141413] hover:bg-[#EDEAE2]"
                      >
                        <Wallet className="h-3 w-3" />
                        <span>Số dư</span>
                      </button>

                      {u.role !== 'ADMIN' && (
                        <button
                          type="button"
                          disabled={busyUserId === u.id}
                          onClick={() => void handleToggleLock(u)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium ${
                            u.accountStatus === 'SUSPENDED'
                              ? 'bg-[#F0FDF4] text-[#15803D]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {u.accountStatus === 'SUSPENDED' ? (
                            <>
                              <Unlock className="h-3 w-3" />
                              <span>Mở</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              <span>Khóa</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editingPlanUser && (
        <AdminPlanGrantModal
          user={editingPlanUser}
          onClose={() => setEditingPlanUser(null)}
          onSaved={(msg) => {
            setEditingPlanUser(null);
            setToast({ tone: 'ok', text: msg });
            void loadUsers();
          }}
        />
      )}

      {editingBalanceUser && (
        <AdminBalanceAdjustModal
          user={editingBalanceUser}
          onClose={() => setEditingBalanceUser(null)}
          onSaved={(msg) => {
            setEditingBalanceUser(null);
            setToast({ tone: 'ok', text: msg });
            void loadUsers();
          }}
        />
      )}
    </AdminShell>
  );
}
