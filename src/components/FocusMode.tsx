import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Pause,
  Play,
  RotateCcw,
  Square,
  Target,
  X,
} from 'lucide-react';
import { DailyPlan, FocusSession, PriorityItem, TimerState } from '../types';

interface FocusModeProps {
  plan: DailyPlan | null;
  isDemoMode: boolean;
  defaultTimerMinutes: number;
  selectedTaskId: string | null;
  onSelectTaskId: (id: string | null) => void;
  focusSessions: FocusSession[];
  timer: TimerState;
  onStartTimer: (taskId: string | null, taskTitle: string, plannedMinutes: number) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onEndTimer: (markTaskDone: boolean) => void;
  onResetTimer: () => void;
  onToggleMarkDoneOnFinish: (checked: boolean) => void;
  onGoToToday: () => void;
  onTryDemo: () => void;
  fullscreenOpen: boolean;
  onOpenFullscreen: () => void;
  onCloseFullscreen: () => void;
}

const DURATION_PRESETS = [25, 45];

export function formatTimerSeconds(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function FocusMode({
  plan,
  isDemoMode,
  defaultTimerMinutes,
  selectedTaskId,
  onSelectTaskId,
  focusSessions,
  timer,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onEndTimer,
  onResetTimer,
  onToggleMarkDoneOnFinish,
  onGoToToday,
  onTryDemo,
  fullscreenOpen,
  onOpenFullscreen,
  onCloseFullscreen,
}: FocusModeProps) {
  const [durationMinutes, setDurationMinutes] = useState<number>(
    DURATION_PRESETS.includes(defaultTimerMinutes) ? defaultTimerMinutes : 25
  );
  const [customMinutes, setCustomMinutes] = useState<string>(String(defaultTimerMinutes || 15));
  const [useCustom, setUseCustom] = useState<boolean>(!DURATION_PRESETS.includes(defaultTimerMinutes));

  useEffect(() => {
    if (DURATION_PRESETS.includes(defaultTimerMinutes)) {
      setUseCustom(false);
      setDurationMinutes(defaultTimerMinutes);
    } else {
      setUseCustom(true);
      setCustomMinutes(String(defaultTimerMinutes));
    }
  }, [defaultTimerMinutes]);

  const availableTasks: PriorityItem[] = plan?.priorities || [];
  const activeTask =
    availableTasks.find((t) => t.id === (timer.status !== 'idle' ? timer.taskId : selectedTaskId)) ||
    availableTasks.find((t) => !t.completed) ||
    availableTasks[0] ||
    null;

  const effectivePlannedMinutes = useCustom
    ? Math.max(1, Math.min(180, parseInt(customMinutes, 10) || 15))
    : durationMinutes;

  const progress =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(1, (timer.totalSeconds - timer.remainingSeconds) / timer.totalSeconds))
      : 0;

  const radius = 124;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const isTimerActive = timer.status === 'running' || timer.status === 'paused';

  const fullscreenOverlay = fullscreenOpen ? (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#05080F] text-slate-100"
      role="dialog"
      aria-modal="true"
      aria-label="Focus Mode session"
    >
      {/* Subtle ambient radial glow behind focus ring */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            timer.status === 'completed'
              ? 'radial-gradient(circle at 50% 48%, rgba(52, 211, 153, 0.14), transparent 60%)'
              : timer.status === 'running'
                ? 'radial-gradient(circle at 50% 46%, rgba(56, 189, 248, 0.12), rgba(124, 92, 252, 0.11) 34%, transparent 66%)'
                : 'radial-gradient(circle at 50% 46%, rgba(99, 102, 241, 0.08), transparent 62%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-between border-b border-white/[0.06] px-6 py-4 backdrop-blur-sm">
        <div className="flex items-center gap-2.5 text-xs font-medium text-slate-400">
          <Target className="h-4 w-4 text-sky-300" aria-hidden="true" />
          <span>Focus Mode</span>
          {timer.isDemo && (
            <>
              <span className="text-slate-700" aria-hidden="true">
                ·
              </span>
              <span className="text-amber-300">DEMO DATA</span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            if (timer.status === 'completed') {
              onResetTimer();
            }
            onCloseFullscreen();
          }}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs text-slate-400 hover:bg-white/[0.06] hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>{isTimerActive ? 'Minimize (keeps running)' : 'Exit'}</span>
        </button>
      </div>

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        {timer.status === 'completed' ? (
          <div className="animate-fv-modal-in max-w-md space-y-5">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-emerald-500/15 text-emerald-300 shadow-[0_0_40px_-8px_rgba(52,211,153,0.45)]">
              <CheckCircle2 className="h-10 w-10 animate-fv-check-pop" aria-hidden="true" />
            </span>
            <h2 className="text-3xl font-semibold tracking-tight text-white">
              Focus session complete
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Saved session on{' '}
              <span className="font-medium text-white">&ldquo;{timer.taskTitle}&rdquo;</span>.
              {timer.markTaskDoneOnFinish && timer.taskId && ' Check your plan for updated progress.'}
            </p>
            {timer.isDemo && (
              <p className="text-xs text-amber-300/90">
                Demo session — isolated from your real Insights history.
              </p>
            )}
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  onResetTimer();
                  onCloseFullscreen();
                }}
                className="h-11 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-6 text-sm font-semibold text-white hover:brightness-110"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() =>
                  onStartTimer(
                    activeTask?.id || null,
                    activeTask?.title || 'Focused work session',
                    effectivePlannedMinutes
                  )
                }
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/[0.12] px-5 text-sm font-medium text-slate-200 hover:bg-white/[0.05]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Start another</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-xl space-y-7">
            <div>
              <p className="text-xs font-medium text-sky-300">
                {activeTask ? activeTask.category : 'Deep focus'}
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                {timer.taskTitle || activeTask?.title || 'Focused work session'}
              </h2>
              {activeTask?.first_step && (
                <p className="mx-auto mt-3 max-w-md rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-sm leading-relaxed text-slate-300">
                  <span className="font-semibold text-white">First 5 minutes: </span>
                  {activeTask.first_step}
                </p>
              )}
            </div>

            <div className="relative mx-auto flex h-72 w-72 items-center justify-center">
              <div
                className={`pointer-events-none absolute inset-6 rounded-full transition-opacity duration-500 ${
                  timer.status === 'running' ? 'opacity-45' : 'opacity-20'
                }`}
                style={{
                  background:
                    'radial-gradient(circle, rgba(56, 189, 248, 0.35), rgba(124, 92, 252, 0.28) 52%, transparent 74%)',
                  filter: 'blur(26px)',
                }}
                aria-hidden="true"
              />

              <svg className="h-72 w-72 -rotate-90" viewBox="0 0 280 280" aria-hidden="true">
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.07)"
                  strokeWidth="8"
                />
                <circle
                  cx="140"
                  cy="140"
                  r={radius}
                  fill="none"
                  stroke="url(#fv-focus-grad)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-linear"
                />
                <defs>
                  <linearGradient id="fv-focus-grad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="52%" stopColor="#7C5CFC" />
                    <stop offset="100%" stopColor="#E879F9" />
                  </linearGradient>
                </defs>
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-6xl font-semibold tracking-tight text-white tabular-nums">
                  {formatTimerSeconds(timer.remainingSeconds)}
                </span>
                <span className="mt-2.5 text-xs font-medium text-slate-400">
                  {timer.status === 'running' ? 'Stay with this one step' : 'Paused'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => (timer.status === 'running' ? onPauseTimer() : onResumeTimer())}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-7 text-sm font-semibold text-white shadow-[0_12px_30px_-10px_rgba(99,102,241,0.75)] hover:brightness-110"
              >
                {timer.status === 'running' ? (
                  <>
                    <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                )}
              </button>

              {timer.taskId && (
                <button
                  type="button"
                  onClick={() => onEndTimer(true)}
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-5 text-sm font-medium text-emerald-200 hover:bg-emerald-500/20"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Complete task</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onEndTimer(false)}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/[0.12] px-5 text-sm font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>End session</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-400">
              <input
                type="checkbox"
                checked={timer.markTaskDoneOnFinish}
                onChange={(e) => onToggleMarkDoneOnFinish(e.target.checked)}
                className="rounded border-white/20 bg-transparent text-[#6D7CFF]"
              />
              <span>Automatically mark task complete when the timer finishes</span>
            </label>
          </div>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <section className="animate-fv-fade-up space-y-6">
        <div className="fv-glass-panel rounded-3xl p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Distraction-free execution</span>
              </div>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">Focus Mode</h2>
              <p className="mt-1 text-sm text-slate-400">
                Timer continues accurately even when you switch between Today, Timeline, and Insights.
              </p>
            </div>
            {isDemoMode && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>DEMO DATA</span>
              </span>
            )}
          </div>

          {isTimerActive && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/[0.08] px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="font-mono text-lg font-semibold text-white tabular-nums">
                  {formatTimerSeconds(timer.remainingSeconds)}
                </span>
                <div className="text-xs">
                  <p className="font-medium text-white">{timer.taskTitle}</p>
                  <p className="text-sky-200/80">
                    {timer.status === 'running' ? 'Session running' : 'Session paused'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (timer.status === 'running' ? onPauseTimer() : onResumeTimer())}
                  className="h-9 rounded-lg bg-white/[0.1] px-3 text-xs font-medium text-white hover:bg-white/[0.18]"
                >
                  {timer.status === 'running' ? 'Pause' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={onOpenFullscreen}
                  className="h-9 rounded-lg bg-gradient-to-r from-[#3B82F6] to-[#7C5CFC] px-3.5 text-xs font-semibold text-white hover:brightness-110"
                >
                  Open fullscreen
                </button>
              </div>
            </div>
          )}

          {!plan ? (
            <div className="mt-6 rounded-2xl bg-[#070B14]/80 p-6 text-center">
              <p className="text-sm text-slate-300">
                Organize today&apos;s thoughts first to pick a priority, or start a standalone timer.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    onStartTimer(null, 'Focused work session', effectivePlannedMinutes);
                    onOpenFullscreen();
                  }}
                  className="h-10 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-5 text-sm font-semibold text-white"
                >
                  Start {effectivePlannedMinutes}m Timer
                </button>
                <button
                  type="button"
                  onClick={onGoToToday}
                  className="h-10 rounded-xl border border-white/[0.12] px-4 text-sm font-medium text-slate-200 hover:bg-white/[0.05]"
                >
                  Go to Today
                </button>
                <button
                  type="button"
                  onClick={onTryDemo}
                  className="h-10 rounded-xl border border-white/[0.12] px-4 text-sm font-medium text-amber-200 hover:bg-white/[0.05]"
                >
                  Try Demo Mode
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              <div>
                <label className="block text-xs font-medium text-slate-400">Choose a task</label>
                <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-3">
                  {availableTasks.map((task) => {
                    const selected = activeTask?.id === task.id;
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => onSelectTaskId(task.id)}
                        className={`rounded-2xl border p-4 text-left transition-all duration-150 ${
                          selected
                            ? 'border-sky-400/50 bg-[#0F192B] shadow-[0_10px_28px_-16px_rgba(56,189,248,0.4)]'
                            : 'border-white/[0.08] bg-[#070B14]/70 hover:border-white/[0.16]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span>{task.category}</span>
                          <span className="font-mono tabular-nums">{task.estimated_minutes}m</span>
                        </div>
                        <p className="mt-2 line-clamp-2 text-sm font-medium text-white">
                          {task.title}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400">Session length</label>
                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  {DURATION_PRESETS.map((mins) => {
                    const selected = !useCustom && durationMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => {
                          setUseCustom(false);
                          setDurationMinutes(mins);
                        }}
                        className={`h-10 rounded-xl px-4 font-mono text-sm font-medium tabular-nums transition-colors ${
                          selected
                            ? 'bg-white text-[#060910]'
                            : 'border border-white/[0.1] bg-[#070B14]/80 text-slate-300 hover:text-white'
                        }`}
                      >
                        {mins} min
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setUseCustom(true)}
                    className={`h-10 rounded-xl px-4 text-sm font-medium transition-colors ${
                      useCustom
                        ? 'bg-white text-[#060910]'
                        : 'border border-white/[0.1] bg-[#070B14]/80 text-slate-300 hover:text-white'
                    }`}
                  >
                    Custom
                  </button>

                  {useCustom && (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={customMinutes}
                        onChange={(e) => setCustomMinutes(e.target.value)}
                        aria-label="Custom session minutes"
                        className="h-10 w-20 rounded-xl border border-white/[0.12] bg-[#070B14] px-3 font-mono text-sm text-white tabular-nums"
                      />
                      <span className="text-xs text-slate-400">min</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] pt-5">
                <p className="text-xs text-slate-400">
                  Ready for{' '}
                  <span className="font-mono font-medium text-white tabular-nums">
                    {effectivePlannedMinutes} minutes
                  </span>{' '}
                  on <span className="text-slate-200">{activeTask?.title || 'your task'}</span>
                </p>

                <button
                  type="button"
                  onClick={() => {
                    onStartTimer(
                      activeTask?.id || null,
                      activeTask?.title || 'Focused work session',
                      effectivePlannedMinutes
                    );
                    onOpenFullscreen();
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-6 text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(99,102,241,0.7)] hover:brightness-110"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  <span>Start Focus</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Session history */}
        <div className="fv-glass-panel rounded-3xl p-6">
          <h3 className="text-sm font-semibold text-white">
            {isDemoMode ? 'Sample demo session history' : 'Saved focus session history'}
          </h3>
          {focusSessions.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">
              Completed focus sessions will appear here automatically.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.06]">
              {focusSessions.slice(0, 8).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-200">{s.taskTitle}</p>
                    <p className="text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{s.date}</span>
                      {s.endedEarly && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span>Ended early</span>
                        </>
                      )}
                      {s.completedTask && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-emerald-300">Task completed</span>
                        </>
                      )}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-slate-300 tabular-nums">
                    {s.durationMinutes} min
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {fullscreenOverlay}
    </>
  );
}
