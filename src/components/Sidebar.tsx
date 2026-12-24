import {
  BarChart3,
  CalendarClock,
  FlaskConical,
  Globe2,
  LogOut,
  Plug,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../constants';
import { LanguageCode, NavSection, TimerState } from '../types';
import { formatTimerSeconds } from './FocusMode';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  isConnected: boolean;
  isDemoMode: boolean;
  onExitDemoMode: () => void;
  outputLanguage: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onOpenSettings: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingTaskCount: number;
  timer: TimerState;
  onOpenFocusFullscreen: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  Icon: typeof Sparkles;
}> = [
  { id: 'today', label: 'Today', Icon: Sparkles },
  { id: 'timeline', label: 'Timeline', Icon: CalendarClock },
  { id: 'focus', label: 'Focus Mode', Icon: Target },
  { id: 'insights', label: 'Insights', Icon: BarChart3 },
];

export function Sidebar({
  activeSection,
  onSelectSection,
  isConnected,
  isDemoMode,
  onExitDemoMode,
  outputLanguage,
  onChangeLanguage,
  onOpenSettings,
  mobileOpen,
  onCloseMobile,
  pendingTaskCount,
  timer,
  onOpenFocusFullscreen,
}: SidebarProps) {
  const statusLabel = isDemoMode
    ? 'Demo mode active'
    : isConnected
      ? 'AI connected'
      : 'Not connected';

  const statusColor = isDemoMode
    ? 'text-amber-300'
    : isConnected
      ? 'text-emerald-300'
      : 'text-slate-400';

  const StatusIcon = isDemoMode ? FlaskConical : isConnected ? ShieldCheck : Plug;
  const isTimerActive = timer.status === 'running' || timer.status === 'paused';

  const content = (
    <div className="flex h-full flex-col justify-between bg-[#080C15]/95 px-4 py-5 backdrop-blur-xl">
      <div>
        <div className="flex items-center justify-between gap-2 px-2">
          <button
            type="button"
            onClick={() => {
              onSelectSection('today');
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#38BDF8] via-[#6366F1] to-[#A855F7] text-white shadow-[0_6px_18px_-6px_rgba(99,102,241,0.75)]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z" />
                <path d="M6 11a6 6 0 0 0 12 0" />
                <line x1="12" x2="12" y1="17" y2="21" />
              </svg>
            </span>
            <span className="font-display text-[16px] font-semibold tracking-tight text-white whitespace-nowrap">
              FocusVoice
            </span>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="mt-8 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectSection(id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-10 w-full items-center justify-between gap-2 rounded-xl px-3 text-sm font-medium whitespace-nowrap transition-all duration-150 ${
                  isActive
                    ? 'bg-gradient-to-r from-[#3B82F6]/20 via-[#6366F1]/18 to-transparent text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${isActive ? 'text-sky-300' : 'text-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {id === 'today' && pendingTaskCount > 0 && (
                  <span className="font-mono text-[11px] text-sky-300/90 tabular-nums">
                    {pendingTaskCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Live persistent timer indicator */}
        {isTimerActive && (
          <button
            type="button"
            onClick={() => {
              onOpenFocusFullscreen();
              onCloseMobile();
            }}
            className="mt-5 flex w-full items-center justify-between rounded-xl border border-sky-400/25 bg-sky-500/[0.08] px-3 py-2.5 text-left transition-colors hover:bg-sky-500/[0.14]"
          >
            <div className="min-w-0 pr-2">
              <p className="truncate text-[11px] font-medium text-sky-200">
                {timer.status === 'running' ? 'Focus active' : 'Focus paused'}
              </p>
              <p className="truncate text-xs text-slate-300">{timer.taskTitle}</p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-white tabular-nums">
              {formatTimerSeconds(timer.remainingSeconds)}
            </span>
          </button>
        )}
      </div>

      <div className="space-y-4 border-t border-white/[0.07] pt-4">
        <div className="px-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Globe2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Language</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg bg-white/[0.04] p-1">
            {LANGUAGE_OPTIONS.map((opt) => {
              const selected = opt.code === outputLanguage;
              return (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLanguage(opt.code)}
                  className={`rounded-md px-1.5 py-1.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-[#1D2539] text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title={`Switch language to ${opt.label}`}
                >
                  {opt.code === 'en' ? 'EN' : opt.nativeLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 px-1">
          {isDemoMode && (
            <button
              type="button"
              onClick={() => {
                onExitDemoMode();
                onCloseMobile();
              }}
              className="flex h-8 w-full items-center gap-2 rounded-lg bg-amber-500/10 px-2.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/20"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Exit Demo Mode</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition-opacity hover:opacity-85 ${statusColor}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{statusLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="flex h-9 w-full items-center gap-2 rounded-xl border border-white/[0.09] bg-[#131926] px-3 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors hover:border-white/[0.18] hover:bg-[#192032] hover:text-white"
          >
            <Settings className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-white/[0.07] lg:block">
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="animate-fv-fade-up relative z-10 h-full w-64 max-w-[82vw] border-r border-white/[0.1]">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
