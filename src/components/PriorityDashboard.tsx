import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coffee,
  FlaskConical,
  Mic,
  PenLine,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Target,
  X,
} from 'lucide-react';
import {
  BacklogTask,
  ChatMessage,
  DailyPlan,
  LanguageCode,
  PriorityItem,
  PriorityLevel,
  SuggestedAction,
} from '../types';
import {
  computeWorkloadStatus,
  detectTimelineOverlaps,
  formatMinutesLabel,
  formatShortDate,
  formatTime12h,
} from '../utils/timeline';
import { AIOrb } from './AIOrb';
import { AnimatedCounter } from './AnimatedCounter';
import { CircularProgress } from './CircularProgress';
import { PriorityCard } from './PriorityCard';
import { TalkToDayPanel } from './TalkToDayPanel';

interface PriorityDashboardProps {
  plan: DailyPlan;
  isDemoMode: boolean;
  backlogTasks: BacklogTask[];
  chatMessages: ChatMessage[];
  outputLanguage: LanguageCode;
  isConnected: boolean;
  isChatSending: boolean;
  chatError: string | null;
  onToggleComplete: (id: string) => void;
  onChangePriority: (id: string, priority: PriorityLevel) => void;
  onStartFocus: (id: string) => void;
  onAddTask: () => void;
  onEditTask: (item: PriorityItem) => void;
  onMoveToTomorrow: (item: PriorityItem) => void;
  onRestoreBacklogTask: (item: BacklogTask) => void;
  onDeleteBacklogTask: (item: BacklogTask) => void;
  onRequestDeleteTask: (item: PriorityItem) => void;
  onMoveTaskOrder: (index: number, direction: -1 | 1) => void;
  onRescheduleUnfinished: () => void;
  onRegenerate: () => void;
  onEditThoughts: () => void;
  onRequestNewDay: () => void;
  onOpenTimeline: () => void;
  onOpenInsights: () => void;
  onOpenFocus: () => void;
  onOpenSettings: () => void;
  onSendChatQuestion: (question: string) => void;
  onApplySuggestedAction: (messageId: string, action: SuggestedAction) => void;
  onRejectSuggestedAction: (messageId: string) => void;
  onClearChat: () => void;
  isProcessing: boolean;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function PriorityDashboard({
  plan,
  isDemoMode,
  backlogTasks,
  chatMessages,
  outputLanguage,
  isConnected,
  isChatSending,
  chatError,
  onToggleComplete,
  onChangePriority,
  onStartFocus,
  onAddTask,
  onEditTask,
  onMoveToTomorrow,
  onRestoreBacklogTask,
  onDeleteBacklogTask,
  onRequestDeleteTask,
  onMoveTaskOrder,
  onRescheduleUnfinished,
  onRegenerate,
  onEditThoughts,
  onRequestNewDay,
  onOpenTimeline,
  onOpenInsights,
  onOpenFocus,
  onOpenSettings,
  onSendChatQuestion,
  onApplySuggestedAction,
  onRejectSuggestedAction,
  onClearChat,
  isProcessing,
}: PriorityDashboardProps) {
  const [showOriginalThoughts, setShowOriginalThoughts] = useState(false);
  const [dismissedWarningKey, setDismissedWarningKey] = useState<string | null>(null);
  const [taskFilter, setTaskFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const totalCount = plan.priorities.length;
  const completedCount = plan.priorities.filter((item) => item.completed).length;
  const pendingCount = totalCount - completedCount;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const allCompleted = totalCount > 0 && completedCount === totalCount;

  const workload = computeWorkloadStatus(plan.priorities, plan.availableHours);
  const totalEstimatedMinutes = plan.priorities.reduce(
    (sum, p) => sum + (p.estimated_minutes || 0),
    0
  );
  const overlaps = detectTimelineOverlaps(plan.timeline);

  const nextTask = plan.priorities.find((p) => !p.completed) || plan.priorities[0] || null;
  const timelinePreview = plan.timeline.slice(0, 4);

  const deferCandidate =
    plan.priorities.find((p) => !p.completed && p.category === 'Can Wait') ||
    plan.priorities.find((p) => !p.completed && p.priority === 'Low') ||
    null;

  const warningKey = `${plan.id}-${pendingCount}-${plan.availableHours}-${overlaps.overlappingIds.size}`;
  const showWorkloadRecommendation =
    (workload.isOverloaded || overlaps.overlappingIds.size > 0 || Boolean(plan.workload_warning)) &&
    !allCompleted &&
    dismissedWarningKey !== warningKey;

  const visiblePriorities =
    taskFilter === 'pending'
      ? plan.priorities.filter((p) => !p.completed)
      : taskFilter === 'completed'
        ? plan.priorities.filter((p) => p.completed)
        : plan.priorities;

  return (
    <section className="animate-fv-fade-up space-y-6">
      {/* Greeting Hero Card with AI Orb & Daily Completion Ring */}
      <div className="fv-glass-panel overflow-hidden rounded-3xl p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4 sm:gap-5">
            <AIOrb
              state={isChatSending ? 'processing' : allCompleted ? 'responding' : 'idle'}
              size="md"
              className="hidden sm:inline-flex"
            />
            <div className="min-w-0 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
                {isDemoMode ? (
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>DEMO DATA</span>
                  </span>
                ) : (
                  <span className="text-sky-300">Sarvam AI active</span>
                )}
                {!isDemoMode && plan.modelUsed && (
                  <>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-slate-400">{plan.modelUsed}</span>
                  </>
                )}
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-slate-400 tabular-nums">
                  {formatMinutesLabel(totalEstimatedMinutes)} planned · {formatMinutesLabel(workload.totalMinutes)} left
                </span>
              </div>

              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
                {getGreeting()} —{' '}
                <span className="bg-gradient-to-r from-white via-sky-100 to-violet-200 bg-clip-text text-transparent">
                  {allCompleted
                    ? 'everything is complete.'
                    : pendingCount === 1
                      ? 'one focus task left.'
                      : `${pendingCount} priorities ahead.`}
                </span>
              </h2>

              <p className="mt-2 text-[14px] leading-relaxed text-slate-300/95">
                {plan.daily_summary}
              </p>

              {isDemoMode && (
                <p className="mt-2.5 text-xs text-slate-400">
                  Demo Mode is isolated from your real workspace.{' '}
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="font-medium text-amber-300 underline decoration-amber-300/40 underline-offset-4 hover:text-amber-200"
                  >
                    Connect your Sarvam API key
                  </button>{' '}
                  for live planning.
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-5 border-t border-white/[0.06] pt-4 lg:border-t-0 lg:pt-0">
            <CircularProgress
              value={completionPct}
              size={92}
              strokeWidth={8}
              tone={allCompleted ? 'emerald' : 'accent'}
              label={`${completionPct}%`}
              sublabel="done"
            />
            <div className="space-y-1.5 text-xs">
              <p className="font-medium text-white">Daily progress</p>
              <p className="font-mono text-slate-400 tabular-nums">
                {completedCount} of {totalCount} complete
              </p>
              <button
                type="button"
                onClick={onEditThoughts}
                className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-sky-300 hover:text-sky-200"
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Voice capture</span>
              </button>
            </div>
          </div>
        </div>

        {/* Action bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAddTask}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-white whitespace-nowrap transition-all hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add task</span>
            </button>
            <button
              type="button"
              onClick={onEditThoughts}
              disabled={isProcessing}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-200 whitespace-nowrap hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
            >
              <PenLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Edit thoughts</span>
            </button>
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isProcessing}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-200 whitespace-nowrap hover:bg-white/[0.07] hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${isProcessing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Regenerate</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRequestNewDay}
            disabled={isProcessing}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium text-slate-400 whitespace-nowrap hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>New day</span>
          </button>
        </div>
      </div>

      {/* Live Clickable Statistics Row */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setTaskFilter('all')}
          className={`rounded-2xl border p-4 text-left transition-all duration-150 hover:-translate-y-0.5 ${
            taskFilter === 'all'
              ? 'border-sky-400/40 bg-[#101A2C]'
              : 'border-white/[0.07] bg-[#0D121E]/90 hover:border-white/[0.15]'
          }`}
        >
          <p className="text-xs text-slate-400">Total tasks</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
            <AnimatedCounter value={totalCount} />
          </p>
        </button>

        <button
          type="button"
          onClick={() => setTaskFilter('completed')}
          className={`rounded-2xl border p-4 text-left transition-all duration-150 hover:-translate-y-0.5 ${
            taskFilter === 'completed'
              ? 'border-emerald-400/40 bg-[#0D1B18]'
              : 'border-white/[0.07] bg-[#0D121E]/90 hover:border-white/[0.15]'
          }`}
        >
          <p className="text-xs text-slate-400">Completed</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-300 tabular-nums">
            <AnimatedCounter value={completedCount} />
          </p>
        </button>

        <button
          type="button"
          onClick={() => (pendingCount > 0 ? onOpenFocus() : setTaskFilter('pending'))}
          className={`rounded-2xl border p-4 text-left transition-all duration-150 hover:-translate-y-0.5 ${
            taskFilter === 'pending'
              ? 'border-amber-400/40 bg-[#1B170F]'
              : 'border-white/[0.07] bg-[#0D121E]/90 hover:border-white/[0.15]'
          }`}
          title="Click to jump to Focus Mode"
        >
          <p className="text-xs text-slate-400">Pending</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
            <AnimatedCounter value={pendingCount} />
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenInsights}
          className="rounded-2xl border border-white/[0.07] bg-[#0D121E]/90 p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-violet-400/35"
          title="View Productivity Insights"
        >
          <p className="text-xs text-slate-400">Completion</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
            <AnimatedCounter value={completionPct} suffix="%" />
          </p>
        </button>
      </div>

      {/* Workload Analyzer Recommendation */}
      {showWorkloadRecommendation && (
        <div
          className="animate-fv-fade-up flex flex-col justify-between gap-4 rounded-2xl border border-amber-400/25 bg-amber-500/[0.07] px-5 py-4 sm:flex-row sm:items-center"
          role="status"
        >
          <div className="flex items-start gap-3 text-sm text-amber-100">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <p className="font-semibold">Workload check</p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-100/90">
                {overlaps.overlappingIds.size > 0
                  ? `You have overlapping slots in your timeline (${overlaps.messages[0]}).`
                  : plan.workload_warning ||
                    `Remaining workload (${formatMinutesLabel(workload.totalMinutes)}) exceeds your ${plan.availableHours}-hour window by ${formatMinutesLabel(workload.overflowMinutes)}.`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {overlaps.overlappingIds.size > 0 ? (
              <button
                type="button"
                onClick={onRescheduleUnfinished}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-400/20 px-3 text-xs font-medium text-amber-100 hover:bg-amber-400/30"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Auto-fix schedule</span>
              </button>
            ) : (
              deferCandidate && (
                <button
                  type="button"
                  onClick={() => onMoveToTomorrow(deferCandidate)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-400/20 px-3 text-xs font-medium text-amber-100 hover:bg-amber-400/30"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Move &ldquo;{deferCandidate.title.slice(0, 22)}&rdquo; to tomorrow</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => setDismissedWarningKey(warningKey)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 text-xs text-slate-300 hover:bg-white/[0.1]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dismiss</span>
            </button>
          </div>
        </div>
      )}

      {/* Priority Cards Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2.5">
          <h3 className="text-base font-semibold tracking-tight text-white">
            Today&apos;s priorities
          </h3>
          {allCompleted && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All done</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] p-0.5 text-xs">
          {(['all', 'pending', 'completed'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTaskFilter(mode)}
              className={`rounded-md px-2.5 py-1 capitalize transition-colors ${
                taskFilter === mode
                  ? 'bg-[#1B2438] font-medium text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Priority Cards Grid */}
      {visiblePriorities.length === 0 ? (
        <div className="fv-glass-panel rounded-2xl px-6 py-10 text-center">
          <p className="text-sm text-slate-300">
            {taskFilter === 'all'
              ? 'No tasks scheduled for today.'
              : `No ${taskFilter} tasks right now.`}
          </p>
          {taskFilter === 'all' ? (
            <button
              type="button"
              onClick={onAddTask}
              className="mt-4 h-9 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-4 text-xs font-semibold text-white"
            >
              Add a task
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTaskFilter('all')}
              className="mt-4 h-9 rounded-xl bg-white/[0.08] px-4 text-xs font-medium text-white"
            >
              Show all tasks
            </button>
          )}
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-5 ${
            visiblePriorities.length === 1
              ? 'lg:grid-cols-1'
              : visiblePriorities.length === 2
                ? 'lg:grid-cols-2'
                : 'lg:grid-cols-3'
          }`}
        >
          {visiblePriorities.map((item) => {
            const realIndex = plan.priorities.findIndex((p) => p.id === item.id);
            return (
              <PriorityCard
                key={item.id}
                item={item}
                index={realIndex}
                totalCount={totalCount}
                onToggleComplete={onToggleComplete}
                onChangePriority={onChangePriority}
                onStartFocus={onStartFocus}
                onEdit={onEditTask}
                onMoveToTomorrow={onMoveToTomorrow}
                onRequestDelete={onRequestDeleteTask}
                onMoveOrder={onMoveTaskOrder}
              />
            );
          })}
        </div>
      )}

      {/* Timeline Preview + Focus Session Shortcut */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="fv-glass-panel rounded-2xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-white">Today&apos;s timeline preview</h3>
            </div>
            <button
              type="button"
              onClick={onOpenTimeline}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:text-sky-200"
            >
              <span>Full timeline</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {timelinePreview.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              No blocks scheduled yet. Open Timeline to build your schedule.
            </p>
          ) : (
            <div className="mt-4 space-y-2">
              {timelinePreview.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="w-16 shrink-0 font-mono text-slate-400 tabular-nums">
                      {formatTime12h(slot.startTime)}
                    </span>
                    {slot.type === 'break' ? (
                      <Coffee className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                    ) : slot.completed ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <span
                        className="h-2 w-2 shrink-0 rounded-full bg-violet-400"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`truncate font-medium ${
                        slot.completed
                          ? 'text-slate-500 line-through'
                          : slot.type === 'break'
                            ? 'text-slate-400'
                            : 'text-slate-100'
                      }`}
                    >
                      {slot.title}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums">
                    {slot.durationMinutes}m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="fv-glass-panel relative flex flex-col justify-between overflow-hidden rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div
            className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full opacity-35"
            style={{
              background: 'radial-gradient(circle, rgba(99, 102, 241, 0.7), transparent 70%)',
              filter: 'blur(24px)',
            }}
            aria-hidden="true"
          />
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-xs font-medium text-violet-300">
              <Target className="h-4 w-4" aria-hidden="true" />
              <span>Focus session shortcut</span>
            </div>
            <h3 className="mt-2.5 text-lg font-semibold leading-snug text-white">
              {nextTask ? nextTask.title : 'Ready for deep focus'}
            </h3>
            {nextTask && (
              <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                {nextTask.first_step}
              </p>
            )}
          </div>

          <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => (nextTask ? onStartFocus(nextTask.id) : onOpenFocus())}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-4 text-xs font-semibold text-white whitespace-nowrap shadow-[0_10px_26px_-10px_rgba(99,102,241,0.68)] transition-all hover:brightness-110"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>Start Focus</span>
            </button>
            <button
              type="button"
              onClick={onOpenFocus}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-300 whitespace-nowrap hover:bg-white/[0.08] hover:text-white"
            >
              Options
            </button>
          </div>
        </div>
      </div>

      {/* Talk to Your Day AI Coach */}
      <TalkToDayPanel
        plan={plan}
        messages={chatMessages}
        outputLanguage={outputLanguage}
        isDemoMode={isDemoMode}
        isConnected={isConnected}
        isSending={isChatSending}
        error={chatError}
        onSendQuestion={onSendChatQuestion}
        onApplySuggestedAction={onApplySuggestedAction}
        onRejectSuggestedAction={onRejectSuggestedAction}
        onClearChat={onClearChat}
        onOpenSettings={onOpenSettings}
      />

      {/* Backlog */}
      {backlogTasks.length > 0 && (
        <div className="rounded-2xl border border-white/[0.07] bg-[#0B101A] p-5">
          <h3 className="text-sm font-semibold text-slate-200">
            Moved to another day ({backlogTasks.length})
          </h3>
          <div className="mt-3 divide-y divide-white/[0.06]">
            {backlogTasks.map((task) => (
              <div
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-300">{task.title}</p>
                  <p className="text-xs text-slate-500">
                    Scheduled for {formatShortDate(task.scheduledDate)} · {task.estimated_minutes} min
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRestoreBacklogTask(task)}
                    className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-xs text-slate-200 hover:bg-white/[0.1]"
                  >
                    Move back
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBacklogTask(task)}
                    className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Original Thoughts */}
      <div className="border-t border-white/[0.07] pt-4">
        <button
          type="button"
          onClick={() => setShowOriginalThoughts((prev) => !prev)}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-slate-200"
          aria-expanded={showOriginalThoughts}
        >
          {showOriginalThoughts ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{showOriginalThoughts ? 'Hide' : 'View'} original captured thoughts</span>
        </button>

        {showOriginalThoughts && (
          <div className="animate-fv-fade-up mt-3 rounded-xl bg-[#0A0E18] px-5 py-4 text-sm leading-relaxed text-slate-400 whitespace-pre-wrap">
            {plan.originalThoughts}
          </div>
        )}
      </div>
    </section>
  );
}
