'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FolderPlus,
  Gift,
  Inbox,
  Landmark,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import SidebarQuotaCard from './SidebarQuotaCard';
import WorkspaceTopActions from './WorkspaceTopActions';
import SidebarChatThreadsSection, {
  SidebarChatThread,
} from './SidebarChatThreadsSection';
import { apiFetch } from '@/lib/http';
import {
  clearAuthSession,
  getCachedUser,
  logoutCurrentSession,
  SESSION_CHANGED_EVENT,
  updateCachedUser,
} from '@/lib/session';
import { useUserAccountRealtime } from '@/lib/use-realtime';
import { UserProfile } from '@/lib/types';

interface WorkspaceShellProps {
  children: React.ReactNode;
  title: string;
  breadcrumb?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  fullBleed?: boolean;
  activeNavKey?: 'overview' | 'projects' | 'clients' | 'invoices';
  chatThreads?: SidebarChatThread[];
  selectedDealId?: string;
  onSelectChatDeal?: (dealId: string) => void;
  onProfileRefreshed?: (user: UserProfile) => void;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  hasChevron?: boolean;
  badgeDot?: boolean;
  external?: boolean;
}

export default function WorkspaceShell({
  children,
  title,
  breadcrumb,
  actions,
  fullBleed = false,
  activeNavKey,
  chatThreads,
  selectedDealId,
  onSelectChatDeal,
  onProfileRefreshed,
}: WorkspaceShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isMessagesRoute = Boolean(pathname?.startsWith('/dashboard/messages'));
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [messagesExpanded, setMessagesExpanded] = useState(isMessagesRoute);
  const [fallbackThreads, setFallbackThreads] = useState<SidebarChatThread[]>([]);
  const [loadingThreads, setLoadingThreads] = useState(false);

  const loadSidebarThreads = useCallback(async () => {
    if (chatThreads) return;
    setLoadingThreads(true);
    try {
      const res = await apiFetch<{ deals?: SidebarChatThread[] }>('/api/deals');
      setFallbackThreads(res.deals || []);
    } catch {
      // handled
    } finally {
      setLoadingThreads(false);
    }
  }, [chatThreads]);

  useEffect(() => {
    if (isMessagesRoute) setMessagesExpanded(true);
  }, [isMessagesRoute]);

  useEffect(() => {
    if (messagesExpanded && !chatThreads && fallbackThreads.length === 0) {
      loadSidebarThreads();
    }
  }, [chatThreads, fallbackThreads.length, loadSidebarThreads, messagesExpanded]);

  const effectiveThreads = chatThreads ?? fallbackThreads;

  const refreshProfile = useCallback(async () => {
    try {
      const profile = await apiFetch<UserProfile>('/api/users/me');
      setUser(profile);
      updateCachedUser(profile);
      onProfileRefreshed?.(profile);
    } catch {
      clearAuthSession();
      router.replace('/login');
    }
  }, [onProfileRefreshed, router]);

  useEffect(() => {
    let active = true;
    setCheckingAuth(true);
    refreshProfile().finally(() => {
      if (active) setCheckingAuth(false);
    });
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  useEffect(() => {
    const syncCached = () => {
      const cached = getCachedUser();
      if (cached) setUser(cached);
    };
    window.addEventListener(SESSION_CHANGED_EVENT, syncCached);
    return () => window.removeEventListener(SESSION_CHANGED_EVENT, syncCached);
  }, []);

  useUserAccountRealtime(user?.id, () => {
    refreshProfile();
  });

  if (checkingAuth || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-sm text-[#64748B] dark:bg-[#0B0C10] dark:text-[#858BA0]">
        Đang xác thực phiên bảo mật với máy chủ PactVault...
      </div>
    );
  }

  const isDealDetail =
    pathname?.startsWith('/dashboard/deals/') &&
    pathname !== '/dashboard/deals/new';

  const navSections: { heading: string; items: NavItem[] }[] = [
    {
      heading: 'HOẠT ĐỘNG',
      items: [
        {
          label: 'Dự án & Công việc',
          href: '/dashboard',
          icon: ClipboardList,
          active:
            Boolean(isDealDetail) ||
            (pathname === '/dashboard' &&
              (!activeNavKey ||
                activeNavKey === 'overview' ||
                activeNavKey === 'projects')),
        },
        {
          label: 'Tin nhắn & @bot',
          href: '/dashboard/messages',
          icon: Inbox,
          active: Boolean(pathname?.startsWith('/dashboard/messages')),
        },
        {
          label: 'Khách hàng',
          href: '/dashboard?tab=clients',
          icon: Users,
          active: pathname === '/dashboard' && activeNavKey === 'clients',
          hasChevron: true,
        },
      ],
    },
    {
      heading: 'TÀI CHÍNH',
      items: [
        {
          label: 'Công nợ & Thanh toán',
          href: '/dashboard?tab=invoices',
          icon: Receipt,
          active: pathname === '/dashboard' && activeNavKey === 'invoices',
        },
        {
          label: 'Gói cước & Hạn mức',
          href: '/dashboard/billing',
          icon: CreditCard,
          active: pathname === '/dashboard/billing',
        },
        {
          label: 'Giới thiệu & Hoa hồng',
          href: '/dashboard/referrals',
          icon: Gift,
          active: pathname === '/dashboard/referrals',
        },
      ],
    },
    {
      heading: 'THIẾT LẬP',
      items: [
        {
          label: 'Tạo phòng mới',
          href: '/dashboard/deals/new',
          icon: FolderPlus,
          active: pathname === '/dashboard/deals/new',
          hasChevron: true,
        },
        {
          label: 'Tài khoản & Mã QR',
          href: '/dashboard/bank',
          icon: Landmark,
          active: pathname === '/dashboard/bank',
          badgeDot: Boolean(user && !user.isBankConfigured),
        },
        {
          label: 'Cổng khách nhập mã',
          href: '/room',
          icon: Settings,
          active: false,
          external: true,
        },
      ],
    },
    ...(user?.role === 'ADMIN'
      ? [
          {
            heading: 'QUẢN TRỊ HỆ THỐNG',
            items: [
              {
                label: 'Trung tâm Admin',
                href: '/admin',
                icon: Shield,
                active: Boolean(pathname?.startsWith('/admin')),
              },
            ],
          },
        ]
      : []),
  ];

  const needsBankNotice = Boolean(user && !user.isBankConfigured);

  return (
    <div className="flex min-h-screen bg-white text-[#0F172A] dark:bg-[#0B0C10] dark:text-[#F5F6FA]">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#0F172A]/25 backdrop-blur-[1px] dark:bg-black/60 lg:hidden"
        />
      )}

      {/* Soft Cool-Slate Sidebar (236px) — persistent on lg (1024px+), slide-over drawer on Mobile/Tablet */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[236px] shrink-0 flex-col border-r border-[#E6EAF0] bg-[#F7F9FC] transition-transform duration-200 dark:border-[#23273A] dark:bg-[#11131B] lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/dashboard" className="min-w-0">
            <BrandLogo size="sm" subtitle={user?.brandName || null} />
          </Link>
          <button
            type="button"
            aria-label="Đóng menu điều hướng"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#E2E8F0]/60 dark:text-[#858BA0] dark:hover:bg-[#1B1F30] lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3.5 py-2">
          {navSections.map((sec) => (
            <div key={sec.heading}>
              <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#8492A6] dark:text-[#64748B]">
                {sec.heading}
              </p>
              <div className="space-y-0.5">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  if (item.href === '/dashboard/messages') {
                    return (
                      <div key={item.label}>
                        <button
                          type="button"
                          onClick={() => {
                            setMessagesExpanded((v) => !v);
                            if (!isMessagesRoute) {
                              router.push('/dashboard/messages');
                            }
                          }}
                          className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition ${
                            item.active
                              ? 'bg-white font-semibold text-[#0F172A] shadow-2xs ring-1 ring-[#E2E8F0] dark:bg-[#1B1F30] dark:text-[#F5F6FA] dark:ring-[#2E344E]'
                              : 'font-medium text-[#475569] hover:bg-white/70 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#161925] dark:hover:text-[#F5F6FA]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 transition ${
                                item.active
                                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                                  : 'text-[#64748B] group-hover:text-[#0F172A] dark:text-[#858BA0] dark:group-hover:text-[#F5F6FA]'
                              }`}
                            />
                            <span>{item.label}</span>
                          </span>
                          {messagesExpanded ? (
                            <ChevronDown className="h-3.5 w-3.5 text-[#64748B] dark:text-[#858BA0]" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8] dark:text-[#64748B]" />
                          )}
                        </button>

                        {messagesExpanded && (
                          <SidebarChatThreadsSection
                            threads={effectiveThreads}
                            selectedDealId={selectedDealId}
                            loading={loadingThreads}
                            onSelectThread={(id) => {
                              setSidebarOpen(false);
                              if (onSelectChatDeal) {
                                onSelectChatDeal(id);
                              } else {
                                router.push(`/dashboard/messages?dealId=${id}`);
                              }
                            }}
                          />
                        )}
                      </div>
                    );
                  }
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      target={item.external ? '_blank' : undefined}
                      onClick={() => setSidebarOpen(false)}
                      className={`group flex items-center justify-between rounded-lg px-2.5 py-2 text-[13px] transition ${
                        item.active
                          ? 'bg-white font-semibold text-[#0F172A] shadow-2xs ring-1 ring-[#E2E8F0] dark:bg-[#1B1F30] dark:text-[#F5F6FA] dark:ring-[#2E344E]'
                          : 'font-medium text-[#475569] hover:bg-white/70 hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#161925] dark:hover:text-[#F5F6FA]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon
                          className={`h-4 w-4 transition ${
                            item.active
                              ? 'text-[#2563EB] dark:text-[#60A5FA]'
                              : 'text-[#64748B] group-hover:text-[#0F172A] dark:text-[#858BA0] dark:group-hover:text-[#F5F6FA]'
                          }`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.badgeDot ? (
                        <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                      ) : item.external ? (
                        <ExternalLink className="h-3 w-3 text-[#94A3B8] dark:text-[#64748B]" />
                      ) : item.hasChevron ? (
                        <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8] dark:text-[#64748B]" />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="px-3.5 pb-3">
          <SidebarQuotaCard user={user} />
        </div>

        <div className="flex items-center justify-between border-t border-[#E6EAF0] px-4 py-3 text-[11px] text-[#8492A6] dark:border-[#23273A] dark:text-[#64748B]">
          <span className="truncate">
            Powered by <strong className="font-semibold text-[#475569] dark:text-[#94A3B8]">PactVault</strong>
          </span>
          <button
            type="button"
            onClick={async () => {
              await logoutCurrentSession();
              router.replace('/login');
            }}
            title="Đăng xuất tài khoản"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-[#64748B] transition hover:bg-[#FEE2E2]/70 hover:text-[#B91C1C] dark:text-[#858BA0] dark:hover:bg-[#1B1F30] dark:hover:text-[#F87171]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#0B0C10]">
        <header className="sticky top-0 z-30 flex min-h-[58px] items-center justify-between gap-3 bg-white/95 px-4 py-2.5 backdrop-blur dark:bg-[#0B0C10]/95 sm:h-16 sm:px-8 sm:py-0">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 rounded-lg border border-[#E2E8F0] p-1.5 text-[#475569] hover:bg-[#F8FAFC] dark:border-[#23273A] dark:text-[#94A3B8] dark:hover:bg-[#151824] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              {breadcrumb && (
                <p className="truncate text-[11px] font-medium text-[#64748B] dark:text-[#858BA0] sm:text-[11.5px]">
                  {breadcrumb}
                </p>
              )}
              <h1 className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-tight text-[#0F172A] dark:text-[#F5F6FA] sm:line-clamp-none sm:truncate sm:text-[20px]">
                {title}
              </h1>
            </div>
          </div>

          <WorkspaceTopActions user={user} actions={actions} />
        </header>

        {fullBleed ? (
          <main className="flex flex-1 flex-col border-t border-[#EAECF0] bg-white dark:border-[#23273A] dark:bg-[#0B0C10]">
            {children}
          </main>
        ) : (
          <main className="flex-1 px-4 pb-10 pt-2 sm:px-8">
            <div className="mx-auto max-w-6xl">{children}</div>
          </main>
        )}
      </div>
    </div>
  );
}
