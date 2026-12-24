import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarSync,
  Check,
  Clock,
  Coffee,
  FlaskConical,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { DailyPlan, TimelineItem } from '../types';
import {
  detectTimelineOverlaps,
  formatMinutesLabel,
  formatTime12h,
  minutesToHHMM,
  parseTimeToMinutes,
} from '../utils/timeline';
import { TaskCheckbox } from './TaskCheckbox';

interface TimelineViewProps {
  plan: DailyPlan | null;
  isDemoMode: boolean;
  availableHours: number;
  dayStartTime: string;
  onChangeAvailableHours: (hours: number) => void;
  onChangeDayStartTime: (time: string) => void;
  onUpdateTimeline: (items: TimelineItem[], editedItem?: TimelineItem) => void;
  onAddSlot: (slot: { title: string; type: 'task' | 'break'; startTime: string; durationMinutes: number }) => void;
  onToggleTimelineComplete: (item: TimelineItem) => void;
  onAutoSchedule: () => void;
  onRescheduleUnfinished: () => void;
  onStartFocusForTask: (taskId?: string, title?: string) => void;
  onGoToToday: () => void;
  onTryDemo: () => void;
}

function getCurrentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

export function TimelineView({
  plan,
  isDemoMode,
  availableHours,
  dayStartTime,
  onChangeAvailableHours,
  onChangeDayStartTime,
  onUpdateTimeline,
  onAddSlot,
  onToggleTimelineComplete,
  onAutoSchedule,
  onRescheduleUnfinished,
  onStartFocusForTask,
  onGoToToday,
  onTryDemo,
}: TimelineViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newStart, setNewStart] = useState('12:00');
  const [newDuration, setNewDuration] = useState(30);
  const [newType, setNewType] = useState<'task' | 'break'>('break');
  const [showAddForm, setShowAddForm] = useState(false);
  const [nowMinutes, setNowMinutes] = useState<number>(() => getCurrentMinutes());

  useEffect(() => {
    const id = window.setInterval(() => setNowMinutes(getCurrentMinutes()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const items = plan?.timeline || [];
  const overlapResult = useMemo(() => detectTimelineOverlaps(items), [items]);
  const totalScheduledMinutes = useMemo(
    () => items.reduce((sum, item) => sum + item.durationMinutes, 0),
    [items]
  );

  // Determine where the live "now" marker sits relative to scheduled blocks
  const nowMarkerIndex = useMemo(() => {
    if (items.length === 0) return -1;
    const firstStart = parseTimeToMinutes(items[0].startTime);
    const last = items[items.length - 1];
    const lastEnd = parseTimeToMinutes(last.startTime) + last.durationMinutes;
    if (nowMinutes < firstStart || nowMinutes > lastEnd) return -1;
    for (let i = 0; i < items.length; i += 1) {
      const start = parseTimeToMinutes(items[i].startTime);
      const end = start + items[i].durationMinutes;
      if (nowMinutes >= start && nowMinutes <= end) return i;
      if (nowMinutes < start) return i;
    }
    return -1;
  }, [items, nowMinutes]);

  const handleFieldChange = (id: string, patch: Partial<TimelineItem>) => {
    let edited: TimelineItem | undefined;
    const next = items.map((item) => {
      if (item.id === id) {
        edited = { ...item, ...patch };
        return edited;
      }
      return item;
    });
    onUpdateTimeline(next, edited);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const copy = items.map((item) => ({ ...item }));
    const temp = copy[index];
    copy[index] = copy[target];
    copy[target] = temp;
    let cursor = parseTimeToMinutes(dayStartTime);
    const reflowed = copy.map((item) => {
      const updated = { ...item, startTime: minutesToHHMM(cursor) };
      cursor += Math.max(5, item.durationMinutes);
      return updated;
    });
    onUpdateTimeline(reflowed);
  };

  const handleDelete = (id: string) => {
    onUpdateTimeline(items.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const handleAddSlotSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = newTitle.trim() || (newType === 'break' ? 'Short break' : 'Focused work');
    onAddSlot({
      title: cleaned,
      type: newType,
      startTime: newStart,
      durationMinutes: Math.max(5, Math.min(240, Number(newDuration) || 20)),
    });
    setNewTitle('');
    setShowAddForm(false);
  };

  if (!plan) {
    return (
      <section className="fv-glass-panel animate-fv-fade-up rounded-3xl px-6 py-12 text-center">
        <Clock className="mx-auto h-8 w-8 text-sky-300/70" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold text-white">No daily timeline yet</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
          Organize your thoughts on the Today view first and FocusVoice will build a realistic
          time-blocked schedule from your actual tasks.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoToToday}
            className="h-10 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-5 text-sm font-semibold text-white hover:brightness-110"
          >
            Go to Today
          </button>
          <button
            type="button"
            onClick={onTryDemo}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 text-sm font-medium text-slate-200 hover:bg-white/[0.05]"
          >
            <FlaskConical className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>Try Demo Mode</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="animate-fv-fade-up space-y-6">
      <div className="fv-glass-panel rounded-3xl p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              {isDemoMode ? (
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>DEMO DATA</span>
                </span>
              ) : (
                <span className="text-sky-300">Connected to your real tasks</span>
              )}
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-slate-400 tabular-nums">
                {formatMinutesLabel(totalScheduledMinutes)} scheduled
              </span>
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
              Your daily timeline
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Changes to task titles, durations, and completion stay synced with Today.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRescheduleUnfinished}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-200 whitespace-nowrap hover:bg-white/[0.07] hover:text-white"
              title="Reflow incomplete tasks starting from the next 15-minute slot"
            >
              <CalendarSync className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reschedule unfinished</span>
            </button>
            <button
              type="button"
              onClick={onAutoSchedule}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 text-xs font-medium text-slate-200 whitespace-nowrap hover:bg-white/[0.07] hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rebuild from tasks</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-3.5 text-xs font-semibold text-white whitespace-nowrap hover:brightness-110"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add slot</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/[0.07] pt-4 text-xs">
          <label className="flex items-center gap-2 text-slate-400">
            <span>Start time</span>
            <input
              type="time"
              value={dayStartTime}
              onChange={(e) => onChangeDayStartTime(e.target.value)}
              className="h-8 rounded-lg border border-white/[0.1] bg-[#070B14] px-2 font-mono text-xs text-white focus:border-sky-400/60 focus:outline-none"
            />
          </label>

          <label className="flex items-center gap-2 text-slate-400">
            <span>Available hours</span>
            <select
              value={availableHours}
              onChange={(e) => onChangeAvailableHours(Number(e.target.value))}
              className="h-8 rounded-lg border border-white/[0.1] bg-[#070B14] px-2.5 font-mono text-xs text-white focus:border-sky-400/60 focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6, 8].map((hr) => (
                <option key={hr} value={hr}>
                  {hr} {hr === 1 ? 'hour' : 'hours'}
                </option>
              ))}
            </select>
          </label>

          <span className="ml-auto font-mono text-[11px] text-slate-500 tabular-nums">
            Now: {formatTime12h(minutesToHHMM(nowMinutes))}
          </span>
        </div>
      </div>

      {overlapResult.overlappingIds.size > 0 && (
        <div
          className="animate-fv-fade-up flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/[0.08] px-5 py-4 text-sm text-amber-100 sm:flex-row sm:items-center"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <p className="font-semibold">Schedule overlap detected</p>
              <ul className="mt-1 space-y-0.5 text-xs text-amber-200/90">
                {overlapResult.messages.map((msg) => (
                  <li key={msg}>{msg}</li>
                ))}
              </ul>
            </div>
          </div>
          <button
            type="button"
            onClick={onAutoSchedule}
            className="h-8 shrink-0 rounded-lg bg-amber-400/20 px-3 text-xs font-medium text-amber-100 hover:bg-amber-400/30"
          >
            Auto-space blocks
          </button>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddSlotSubmit}
          className="fv-glass-panel animate-fv-fade-up grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-12"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={newType === 'break' ? 'Coffee or stretch break' : 'Task title (syncs to Today)'}
            className="h-10 rounded-xl border border-white/[0.1] bg-[#070B14] px-3 text-sm text-white placeholder:text-slate-500 sm:col-span-5"
          />
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value as 'task' | 'break')}
            className="h-10 rounded-xl border border-white/[0.1] bg-[#070B14] px-2.5 text-sm text-white sm:col-span-2"
          >
            <option value="break">Break</option>
            <option value="task">Task</option>
          </select>
          <input
            type="time"
            value={newStart}
            onChange={(e) => setNewStart(e.target.value)}
            className="h-10 rounded-xl border border-white/[0.1] bg-[#070B14] px-2.5 font-mono text-xs text-white sm:col-span-2"
          />
          <input
            type="number"
            min={5}
            max={240}
            step={5}
            value={newDuration}
            onChange={(e) => setNewDuration(Number(e.target.value))}
            aria-label="Duration in minutes"
            className="h-10 rounded-xl border border-white/[0.1] bg-[#070B14] px-2.5 font-mono text-xs text-white sm:col-span-1"
          />
          <button
            type="submit"
            className="h-10 rounded-xl bg-gradient-to-r from-[#3B82F6] to-[#8B5CF6] px-4 text-xs font-semibold text-white sm:col-span-2"
          >
            Save slot
          </button>
        </form>
      )}

      {/* Vertical Connected Timeline */}
      {items.length === 0 ? (
        <div className="fv-glass-panel rounded-2xl px-6 py-10 text-center text-sm text-slate-400">
          No timeline blocks yet. Click <strong className="text-white">Rebuild from tasks</strong> or{' '}
          <strong className="text-white">Add slot</strong> to schedule your day.
        </div>
      ) : (
        <div className="relative pl-1 sm:pl-2">
          {/* Continuous vertical spine line */}
          <div
            className="pointer-events-none absolute top-5 bottom-5 left-[86px] hidden w-px bg-gradient-to-b from-sky-400/35 via-violet-400/25 to-white/[0.06] sm:block"
            aria-hidden="true"
          />

          <div className="space-y-3">
            {items.map((item, idx) => {
              const isOverlap = overlapResult.overlappingIds.has(item.id);
              const isBreak = item.type === 'break';
              const isEditing = editingId === item.id;
              const startMinutes = parseTimeToMinutes(item.startTime);
              const endMinutes = startMinutes + item.durationMinutes;
              const isCurrent = nowMarkerIndex === idx && nowMinutes >= startMinutes && nowMinutes <= endMinutes;
              const showNowBefore = nowMarkerIndex === idx && nowMinutes < startMinutes;

              return (
                <div key={item.id}>
                  {showNowBefore && (
                    <div className="mb-3 flex items-center gap-3 pl-0 sm:pl-20" aria-label="Current time">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.85)]" />
                      <span className="h-px flex-1 bg-gradient-to-r from-sky-400/80 to-transparent" />
                      <span className="font-mono text-[11px] font-medium text-sky-300 tabular-nums">
                        Now · {formatTime12h(minutesToHHMM(nowMinutes))}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch sm:gap-5">
                    {/* Time column + timeline node */}
                    <div className="flex shrink-0 items-center justify-between gap-2 sm:w-24 sm:flex-col sm:items-end sm:justify-center sm:pr-4">
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          isOverlap
                            ? 'font-semibold text-amber-200'
                            : isCurrent
                              ? 'font-semibold text-sky-300'
                              : 'text-slate-200'
                        }`}
                      >
                        {formatTime12h(item.startTime)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatTime12h(minutesToHHMM(endMinutes))}
                      </span>
                    </div>

                    {/* Timeline Node Dot on Desktop */}
                    <div className="relative hidden w-0 shrink-0 items-center justify-center sm:flex">
                      <span
                        className={`absolute -left-[22px] flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                          isOverlap
                            ? 'border-amber-300 bg-amber-500/25 text-amber-200'
                            : item.completed
                              ? 'border-emerald-300/80 bg-emerald-400 text-[#051510]'
                              : isCurrent
                                ? 'border-sky-300 bg-sky-400/30 shadow-[0_0_16px_rgba(56,189,248,0.65)]'
                                : isBreak
                                  ? 'border-sky-400/40 bg-[#0A111D] text-sky-300'
                                  : 'border-violet-400/50 bg-[#0D1322]'
                        }`}
                        aria-hidden="true"
                      >
                        {item.completed ? (
                          <Check className="h-3 w-3 stroke-[3]" />
                        ) : isBreak ? (
                          <Coffee className="h-2.5 w-2.5" />
                        ) : (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isCurrent ? 'bg-sky-200' : 'bg-violet-300'
                            }`}
                          />
                        )}
                      </span>
                    </div>

                    {/* Slot card */}
                    <div
                      className={`min-w-0 flex-1 rounded-2xl border px-4 py-3.5 transition-all duration-200 sm:px-5 ${
                        isOverlap
                          ? 'border-amber-400/45 bg-amber-500/[0.06]'
                          : isBreak
                            ? 'border-white/[0.05] bg-[#0B101A]/75'
                            : item.completed
                              ? 'border-emerald-400/20 bg-emerald-950/[0.18]'
                              : isCurrent
                                ? 'border-sky-400/40 bg-[#0F192B] shadow-[0_14px_34px_-18px_rgba(56,189,248,0.4)]'
                                : 'fv-glass-panel hover:border-white/[0.15]'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-start gap-3 sm:items-center">
                          {!isBreak ? (
                            <TaskCheckbox
                              checked={item.completed}
                              onChange={() => onToggleTimelineComplete(item)}
                              size="sm"
                              ariaLabel={`Mark "${item.title}" complete`}
                            />
                          ) : (
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-sky-300 sm:mt-0">
                              <Coffee className="h-4 w-4" aria-hidden="true" />
                            </span>
                          )}

                          <div className="min-w-0">
                            {isEditing ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={item.title}
                                  onChange={(e) => handleFieldChange(item.id, { title: e.target.value })}
                                  className="h-8 rounded-lg border border-white/[0.15] bg-[#070B14] px-2.5 text-sm text-white"
                                />
                                <input
                                  type="time"
                                  value={item.startTime}
                                  onChange={(e) =>
                                    handleFieldChange(item.id, { startTime: e.target.value })
                                  }
                                  className="h-8 rounded-lg border border-white/[0.15] bg-[#070B14] px-2 font-mono text-xs text-white"
                                />
                                <input
                                  type="number"
                                  min={5}
                                  max={240}
                                  step={5}
                                  value={item.durationMinutes}
                                  onChange={(e) =>
                                    handleFieldChange(item.id, {
                                      durationMinutes: Math.max(5, Number(e.target.value) || 15),
                                    })
                                  }
                                  className="h-8 w-16 rounded-lg border border-white/[0.15] bg-[#070B14] px-2 font-mono text-xs text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="h-8 rounded-lg bg-[#5B6CFA] px-3 text-xs font-medium text-white"
                                >
                                  Done
                                </button>
                              </div>
                            ) : (
                              <>
                                <p className="text-sm font-medium text-white">
                                  <span
                                    className={`fv-strike-title ${
                                      item.completed
                                        ? 'fv-strike-title-done'
                                        : isBreak
                                          ? 'text-slate-300'
                                          : 'text-white'
                                    }`}
                                  >
                                    {item.title}
                                  </span>
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  <span className="font-mono tabular-nums">{item.durationMinutes} min</span>
                                  <span className="mx-1.5" aria-hidden="true">
                                    ·
                                  </span>
                                  <span>
                                    {isBreak
                                      ? 'Break'
                                      : isCurrent
                                        ? 'Happening now'
                                        : item.taskId
                                          ? 'Synced task'
                                          : 'Focus block'}
                                  </span>
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-end gap-1.5">
                          {!isBreak && !item.completed && (
                            <button
                              type="button"
                              onClick={() => onStartFocusForTask(item.taskId, item.title)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-indigo-500/15 px-2.5 text-xs font-medium text-sky-200 hover:bg-indigo-500/25"
                            >
                              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                              <span>Focus</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setEditingId(isEditing ? null : item.id)}
                            className="h-8 rounded-lg px-2.5 text-xs text-slate-400 hover:bg-white/[0.06] hover:text-white"
                          >
                            {isEditing ? 'Close' : 'Edit'}
                          </button>

                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMove(idx, -1)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                            aria-label="Move slot earlier"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => handleMove(idx, 1)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white disabled:opacity-30"
                            aria-label="Move slot later"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-300"
                            aria-label="Remove slot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
