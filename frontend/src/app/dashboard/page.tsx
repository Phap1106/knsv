'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bot,
  ChevronDown,
  ClipboardList,
  Download,
  Landmark,
  MessageSquare,
  Plus,
  Receipt,
  Users,
} from 'lucide-react';
import WorkspaceShell from '@/components/layout/WorkspaceShell';
import HoneyBookShowcaseLanding from '@/components/landing/HoneyBookShowcaseLanding';
import WayfrontActivityChart from '@/components/dashboard/WayfrontActivityChart';
import WayfrontDealsTable from '@/components/dashboard/WayfrontDealsTable';
import {
  WayfrontAllTasksSubView,
  WayfrontClientsSubView,
  WayfrontInvoicesSubView,
} from '@/components/dashboard/WayfrontSubViews';
import { ApiError, apiFetch } from '@/lib/http';
import { clearAuthSession, getAuthToken } from '@/lib/session';

type DashboardTabId = 'projects' | 'tasks' | 'clients' | 'invoices';

function WayfrontDashboardInner({
  onUnauthenticated,
}: {
  onUnauthenticated: () => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab') as DashboardTabId | null;

  const [activeTab, setActiveTab] = useState<DashboardTabId>('projects');
  const [loading, setLoading] = useState(true);
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!actionsOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (
        actionsMenuRef.current &&
        !actionsMenuRef.current.contains(e.target as Node)
      ) {
        setActionsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActionsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [actionsOpen]);
  const [stats, setStats] = useState({
    totalDeals: 0,
    totalCollected: 0,
    totalScopeRescued: 0,
  });
  const [deals, setDeals] = useState<any[]>([]);

  useEffect(() => {
    if (
      tabParam === 'projects' ||
      tabParam === 'tasks' ||
      tabParam === 'clients' ||
      tabParam === 'invoices'
    ) {
      setActiveTab(tabParam);
    } else if (!tabParam) {
      setActiveTab('projects');
    }
  }, [tabParam]);

  useEffect(() => {
    apiFetch('/api/deals')
      .then((res) => {
        setStats(res.stats || { totalDeals: 0, totalCollected: 0, totalScopeRescued: 0 });
        setDeals(res.deals || []);
      })
      .catch((err: any) => {
        if (err instanceof ApiError && err.statusCode === 401) {
          onUnauthenticated();
        }
      })
      .finally(() => setLoading(false));
  }, [onUnauthenticated]);

  const totalWaitingTasks = useMemo(
    () => deals.reduce((acc, d) => acc + Number(d.waitingTasksCount || 0), 0),
    [deals],
  );

  const uniqueClientsCount = useMemo(
    () => new Set(deals.map((d) => String(d.clientName || '').trim())).size,
    [deals],
  );

  const handleSelectTab = (tab: DashboardTabId) => {
    setActiveTab(tab);
    router.replace(tab === 'projects' ? '/dashboard' : `/dashboard?tab=${tab}`);
  };

  const handleExportCsv = () => {
    setActionsOpen(false);
    const header = 'MaPhong,MaThanhToan,KhachHang,CongViec,PhienBanHD,TongTien,DaThu,ConThieu,TrangThai';
    const rows = deals.map((d) =>
      [
        d.roomCode,
        d.paymentCode,
        `"${String(d.clientName || '').replace(/"/g, '""')}"`,
        `"${String(d.title || '').replace(/"/g, '""')}"`,
        `v${d.agreementVersion || 1}.0`,
        d.totalAmount,
        d.paidAmount,
        d.remainingAmount,
        d.dealStatus,
      ].join(','),
    );
    const blob = new Blob([`\uFEFF${[header, ...rows].join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pactvault-jobs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: {
    id: DashboardTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'projects',
      label: 'Dự án & Tiến độ',
      icon: ClipboardList,
    },
    {
      id: 'tasks',
      label: 'Task chờ @bot',
      icon: Bot,
      badge: totalWaitingTasks > 0 ? totalWaitingTasks : undefined,
    },
    {
      id: 'clients',
      label: 'Khách hàng',
      icon: Users,
      badge: uniqueClientsCount > 0 ? uniqueClientsCount : undefined,
    },
    {
      id: 'invoices',
      label: 'Công nợ & Thanh toán',
      icon: Receipt,
    },
  ];

  const activeNavKey =
    activeTab === 'clients'
      ? 'clients'
      : activeTab === 'invoices'
        ? 'invoices'
        : activeTab === 'tasks' || tabParam === 'projects'
          ? 'projects'
          : 'overview';

  return (
    <WorkspaceShell title="Dự án & Công việc" activeNavKey={activeNavKey}>
      {/* Wayfront Signature Underline Sub-Navigation + "+ Tạo phòng mới" & "Thao tác v" */}
      <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:border-b sm:border-[#EAECF0] sm:pb-0 dark:sm:border-[#23273A]">
        <div className="-mx-4 flex items-center gap-5 overflow-x-auto border-b border-[#EAECF0] px-4 dark:border-[#23273A] sm:mx-0 sm:gap-6 sm:border-b-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap py-3 text-[13px] transition ${
                  active
                    ? 'font-semibold text-[#0F172A] after:absolute after:inset-x-0 after:-bottom-[1px] after:h-[2px] after:bg-[#2563EB] dark:text-[#F5F6FA]'
                    : 'font-medium text-[#64748B] hover:text-[#0F172A] dark:text-[#858BA0] dark:hover:text-[#F5F6FA]'
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-[#94A3B8] dark:text-[#64748B]'
                  }`}
                />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                      tab.id === 'tasks'
                        ? 'bg-[#FFFBEB] text-[#B45309] dark:bg-[#451A03]/60 dark:text-[#FBBF24]'
                        : 'bg-[#F1F5F9] text-[#475569] dark:bg-[#1E2436] dark:text-[#CBD5E1]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5 py-0.5 sm:py-0">
          <Link
            href="/dashboard/deals/new"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8DEE9] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] shadow-sm transition hover:border-[#2563EB] hover:text-[#2563EB] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#F5F6FA] dark:hover:border-[#3B82F6] dark:hover:text-[#60A5FA] sm:py-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo phòng mới</span>
          </Link>

          <div ref={actionsMenuRef} className="relative">
            <button
              type="button"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8DEE9] bg-white px-3 py-2 text-xs font-semibold text-[#334155] shadow-sm transition hover:bg-[#F8FAFC] dark:border-[#2A3045] dark:bg-[#151824] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30] sm:py-1.5"
            >
              <span>Thao tác</span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#64748B] transition-transform dark:text-[#858BA0] ${
                  actionsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {actionsOpen && (
              <div className="absolute left-0 z-30 mt-2 w-56 rounded-xl border border-[#E2E8F0] bg-white p-1.5 text-xs shadow-lg dark:border-[#23273A] dark:bg-[#151824] sm:left-auto sm:right-0">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[#334155] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
                >
                  <Download className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
                  <span>Xuất bảng công việc (.CSV)</span>
                </button>
                <Link
                  href="/dashboard/messages"
                  onClick={() => setActionsOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[#334155] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
                  <span>Mở hộp thư chat khách hàng</span>
                </Link>
                <Link
                  href="/dashboard/bank"
                  onClick={() => setActionsOpen(false)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-[#334155] hover:bg-[#F8FAFC] dark:text-[#CBD5E1] dark:hover:bg-[#1B1F30]"
                >
                  <Landmark className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
                  <span>Cấu hình QR & SePay nhận tiền</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Tab Body */}
      {activeTab === 'projects' && (
        <>
          <WayfrontActivityChart deals={deals} stats={stats} />
          <WayfrontDealsTable deals={deals} loading={loading} />
        </>
      )}

      {activeTab === 'tasks' && <WayfrontAllTasksSubView deals={deals} />}
      {activeTab === 'clients' && <WayfrontClientsSubView deals={deals} />}
      {activeTab === 'invoices' && <WayfrontInvoicesSubView deals={deals} />}
    </WorkspaceShell>
  );
}

export default function DashboardPage() {
  const [authState, setAuthState] = useState<'checking' | 'guest' | 'authed'>(
    'checking',
  );

  useEffect(() => {
    setAuthState(getAuthToken() ? 'authed' : 'guest');
  }, []);

  if (authState === 'checking') {
    return (
      <div className="py-24 text-center text-xs text-[#64748B]">
        Đang mở không gian PactVault...
      </div>
    );
  }

  if (authState === 'guest') {
    return <HoneyBookShowcaseLanding />;
  }

  return (
    <Suspense
      fallback={
        <div className="py-24 text-center text-xs text-[#64748B]">
          Đang mở bảng điều khiển công việc...
        </div>
      }
    >
      <WayfrontDashboardInner
        onUnauthenticated={() => {
          clearAuthSession();
          setAuthState('guest');
        }}
      />
    </Suspense>
  );
}
