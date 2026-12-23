import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  CalendarClock,
  MessageSquareText,
  Bell,
  ShieldCheck,
  ReceiptText,
  FolderOpen,
  BarChart3,
  Settings,
  Menu,
  X,
  Activity,
  CheckCheck,
  Trash2,
  Info,
} from 'lucide-react';
import { useHealthcare } from '../context/HealthcareContext';
import { NavRoute } from '../types/healthcare';
import { formatRelativeTime } from '../utils/formatters';

interface NavItem {
  id: NavRoute;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'patients', label: 'Patient Registration', icon: UserPlus },
  { id: 'appointments', label: 'Appointments', icon: CalendarClock },
  { id: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
  { id: 'reminders', label: 'Reminders', icon: Bell },
  { id: 'insurance', label: 'Insurance', icon: ShieldCheck },
  { id: 'billing', label: 'Billing', icon: ReceiptText },
  { id: 'documents', label: 'Documents', icon: FolderOpen },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    store,
    activeRoute,
    setActiveRoute,
    toasts,
    dismissToast,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    updateSettings,
  } = useHealthcare();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const unreadCount = store.notifications.filter((n) => !n.read).length;
  const activeItem = NAV_ITEMS.find((n) => n.id === activeRoute) || NAV_ITEMS[0];

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    if (notifOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [notifOpen]);

  const handleNav = (id: NavRoute) => {
    setActiveRoute(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex w-[256px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0B63CE] text-white">
              <Activity className="h-4 w-4" strokeWidth={2.2} />
            </div>
            <span className="font-display text-[17px] font-bold tracking-tight text-slate-900">
              MediAdmin AI
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeRoute === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-[#EFF6FF] text-[#0B63CE]'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-[18px] w-[18px] shrink-0 ${
                        isActive ? 'text-[#0B63CE]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-slate-200 px-4 py-4">
          <p className="text-xs font-medium text-slate-700 truncate">
            {store.settings.clinicName}
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
            Demonstration mode with fictional sample data. Not for medical diagnosis.
          </p>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">Workspace</span>
              <span className="hidden text-slate-300 sm:inline" aria-hidden="true">/</span>
              <h1 className="truncate font-display text-[17px] font-semibold text-slate-900 sm:text-base">
                {activeItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* In-App Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0B63CE] px-1 font-mono text-[10px] font-semibold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 bg-white shadow-xl z-50 animate-panel">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#0B63CE] hover:underline whitespace-nowrap"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark read
                        </button>
                      )}
                      {store.notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={clearNotifications}
                          aria-label="Clear notifications"
                          className="text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {store.notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        You are all caught up.
                      </div>
                    ) : (
                      store.notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            if (n.route) {
                              setActiveRoute(n.route);
                              setNotifOpen(false);
                            }
                          }}
                          className={`w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                            !n.read ? 'bg-[#F8FBFF]' : 'bg-white'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`text-xs ${
                                !n.read ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'
                              }`}
                            >
                              {n.title}
                            </span>
                            <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                              {formatRelativeTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {activeRoute !== 'appointments' && (
              <button
                type="button"
                onClick={() => setActiveRoute('appointments')}
                className="rounded-lg bg-[#0B63CE] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#084FA6] transition-colors whitespace-nowrap shrink-0"
              >
                Book Appointment
              </button>
            )}
          </div>
        </header>

        {/* Dismissible Demo Notice */}
        {!store.settings.demoBannerDismissed && (
          <div className="no-print border-b border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-3 text-xs text-[#084FA6]">
              <div className="flex items-center gap-2 min-w-0">
                <Info className="h-3.5 w-3.5 shrink-0" />
                <p className="truncate sm:whitespace-normal">
                  Demo Mode active — all patient records are fictional samples stored locally in your browser. This system is strictly for administrative workflow automation, not medical diagnosis.
                </p>
              </div>
              <button
                type="button"
                onClick={() => updateSettings({ demoBannerDismissed: true })}
                className="shrink-0 font-medium hover:underline whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Main View Area */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div key={activeRoute} className="animate-panel">
            {children}
          </div>
        </main>

        {/* Subtle Footer */}
        <footer className="no-print border-t border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1380px] flex-col gap-1 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>{store.settings.clinicName} · Administrative Demo</span>
            <span>Fictional data only · Human confirmation required for critical actions</span>
          </div>
        </footer>
      </div>

      {/* Toast Notifications */}
      <div className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-lg animate-panel"
            role="status"
          >
            <span
              className={`font-medium ${
                t.tone === 'error'
                  ? 'text-red-700'
                  : t.tone === 'warning'
                    ? 'text-amber-700'
                    : t.tone === 'info'
                      ? 'text-[#0B63CE]'
                      : 'text-emerald-700'
              }`}
            >
              {t.text}
            </span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
