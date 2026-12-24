import { useMemo } from 'react';
import { BarChart3, Clock, Flame, FlaskConical, Target, Trophy } from 'lucide-react';
import { DailyActivityRecord, DailyPlan, FocusSession } from '../types';
import { addDaysKey, getDateKey } from '../utils/timeline';
import { AnimatedCounter } from './AnimatedCounter';
import { CircularProgress } from './CircularProgress';

interface InsightsViewProps {
  isDemoMode: boolean;
  onEnterDemo: () => void;
  onExitDemo: () => void;
  realSessions: FocusSession[];
  realActivity: DailyActivityRecord[];
  demoSessions: FocusSession[];
  demoActivity: DailyActivityRecord[];
  currentPlan: DailyPlan | null;
  onGoToToday: () => void;
}

export function InsightsView({
  isDemoMode,
  onEnterDemo,
  onExitDemo,
  realSessions,
  realActivity,
  demoSessions,
  demoActivity,
  currentPlan,
  onGoToToday,
}: InsightsViewProps) {
  const sessions = isDemoMode ? demoSessions : realSessions;
  const activity = isDemoMode ? demoActivity : realActivity;

  const stats = useMemo(() => {
    const todayKey = getDateKey();
    const activityMap = new Map<string, DailyActivityRecord>();
    activity.forEach((rec) => activityMap.set(rec.date, rec));

    const totalCompletedTasks = activity.reduce((sum, r) => sum + r.completedTasks, 0);
    const pendingTasks = currentPlan
      ? currentPlan.priorities.filter((p) => !p.completed).length
      : 0;
    const totalFocusMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

    const todayRecord = activityMap.get(todayKey);
    const todayPct = currentPlan
      ? currentPlan.priorities.length > 0
        ? Math.round(
            (currentPlan.priorities.filter((p) => p.completed).length /
              currentPlan.priorities.length) *
              100
          )
        : 0
      : todayRecord && todayRecord.totalTasks > 0
        ? Math.round((todayRecord.completedTasks / todayRecord.totalTasks) * 100)
        : 0;

    let streak = 0;
    for (let i = 0; i < 60; i += 1) {
      const key = addDaysKey(todayKey, -i);
      const rec = activityMap.get(key);
      const hasActivity = Boolean(rec && (rec.completedTasks > 0 || rec.focusMinutes > 0));
      if (hasActivity) streak += 1;
      else if (i === 0) continue;
      else break;
    }

    const weekly = [];
    for (let i = 6; i >= 0; i -= 1) {
      const key = addDaysKey(todayKey, -i);
      const [y, m, d] = key.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const rec = activityMap.get(key);
      weekly.push({
        key,
        label: dt.toLocaleDateString(undefined, { weekday: 'short' }),
        tasks: rec?.completedTasks || 0,
        minutes: rec?.focusMinutes || 0,
      });
    }

    const weekdayTotals = new Map<string, number>();
    activity.forEach((rec) => {
      const [y, m, d] = rec.date.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      const dayName = dt.toLocaleDateString(undefined, { weekday: 'long' });
      const score = rec.completedTasks * 20 + rec.focusMinutes;
      weekdayTotals.set(dayName, (weekdayTotals.get(dayName) || 0) + score);
    });

    let bestDay = '—';
    let bestScore = 0;
    weekdayTotals.forEach((score, dayName) => {
      if (score > bestScore) {
        bestScore = score;
        bestDay = dayName;
      }
    });

    const heatmap = [];
    for (let i = 27; i >= 0; i -= 1) {
      const key = addDaysKey(todayKey, -i);
      const rec = activityMap.get(key);
      const score = (rec?.completedTasks || 0) * 15 + (rec?.focusMinutes || 0);
      const level = score === 0 ? 0 : score < 30 ? 1 : score < 60 ? 2 : score < 95 ? 3 : 4;
      heatmap.push({
        key,
        completed: rec?.completedTasks || 0,
        minutes: rec?.focusMinutes || 0,
        level,
      });
    }

    const recentSessionBars = sessions.slice(0, 7).reverse();
    const maxSessionMinutes = Math.max(25, ...recentSessionBars.map((s) => s.durationMinutes));
    const maxWeeklyScore = Math.max(1, ...weekly.map((d) => Math.max(d.minutes, d.tasks * 25)));
    const avgSessionMinutes =
      sessions.length > 0 ? Math.round(totalFocusMinutes / sessions.length) : 0;

    return {
      totalCompletedTasks,
      pendingTasks,
      totalFocusMinutes,
      todayPct,
      streak,
      bestDay,
      weekly,
      heatmap,
      recentSessionBars,
      maxSessionMinutes,
      maxWeeklyScore,
      avgSessionMinutes,
    };
  }, [activity, sessions, currentPlan]);

  const HEATMAP_COLORS = [
    'bg-white/[0.05]',
    'bg-sky-400/25',
    'bg-indigo-500/45',
    'bg-violet-500/70',
    'bg-fuchsia-400/85',
  ];

  const hasAnyRealData =
    realSessions.length > 0 ||
    realActivity.some((r) => r.completedTasks > 0 || r.focusMinutes > 0) ||
    Boolean(currentPlan && currentPlan.priorities.length > 0);

  return (
    <section className="animate-fv-fade-up space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Productivity insights
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {isDemoMode
              ? 'Previewing isolated sample analytics. Switch back anytime for your real history.'
              : 'Live metrics computed directly from your saved tasks and focus sessions.'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-white/[0.05] p-1">
          <button
            type="button"
            onClick={onExitDemo}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              !isDemoMode ? 'bg-[#1B2438] text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            My Activity
          </button>
          <button
            type="button"
            onClick={onEnterDemo}
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              isDemoMode ? 'bg-amber-500/20 text-amber-200' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FlaskConical className="h-3 w-3" aria-hidden="true" />
            <span>Demo Data</span>
          </button>
        </div>
      </div>

      {isDemoMode && (
        <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.07] px-4 py-3 text-xs text-amber-200">
          <FlaskConical className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            <strong>DEMO DATA</strong> — Sample analytics are isolated from your personal activity
            history.
          </span>
        </div>
      )}

      {!isDemoMode && !hasAnyRealData ? (
        <div className="fv-glass-panel rounded-3xl px-6 py-12 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-sky-300/70" aria-hidden="true" />
          <h3 className="mt-4 text-lg font-semibold text-white">No real activity logged yet</h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            Organize your day, complete a task, or finish a Focus Mode session to populate your live
            insights.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onGoToToday}
              className="h-10 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-5 text-sm font-semibold text-white"
            >
              Go to Today
            </button>
            <button
              type="button"
              onClick={onEnterDemo}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 text-sm font-medium text-slate-200 hover:bg-white/[0.05]"
            >
              <FlaskConical className="h-4 w-4 text-amber-300" aria-hidden="true" />
              <span>View Demo Mode</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Strip with Animated Counters */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="fv-glass-panel rounded-2xl p-5">
              <p className="text-xs text-slate-400">Completed</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-emerald-300 tabular-nums">
                <AnimatedCounter value={stats.totalCompletedTasks} />
              </p>
            </div>
            <div className="fv-glass-panel rounded-2xl p-5">
              <p className="text-xs text-slate-400">Pending</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                <AnimatedCounter value={stats.pendingTasks} />
              </p>
            </div>
            <div className="fv-glass-panel rounded-2xl p-5">
              <p className="text-xs text-slate-400">Focus minutes</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-sky-300 tabular-nums">
                <AnimatedCounter value={stats.totalFocusMinutes} />
              </p>
            </div>
            <div className="fv-glass-panel rounded-2xl p-5">
              <p className="text-xs text-slate-400">Avg session</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                <AnimatedCounter value={stats.avgSessionMinutes} suffix="m" />
              </p>
            </div>
            <div className="fv-glass-panel rounded-2xl p-5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Flame className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>Streak</span>
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold text-white tabular-nums">
                <AnimatedCounter value={stats.streak} suffix="d" />
              </p>
            </div>
          </div>

          {/* Weekly Bars + Circular Completion Gauge */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="fv-glass-panel rounded-3xl p-6 lg:col-span-8">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Weekly completion &amp; focus</h3>
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  <span>Best: {stats.bestDay}</span>
                </span>
              </div>

              <div className="mt-6 flex h-44 items-end gap-3">
                {stats.weekly.map((day) => {
                  const score = Math.max(day.minutes, day.tasks * 25);
                  const heightPct =
                    score > 0 ? Math.max(12, Math.round((score / stats.maxWeeklyScore) * 100)) : 5;
                  return (
                    <div key={day.key} className="flex flex-1 flex-col items-center gap-2">
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {day.minutes > 0 ? `${day.minutes}m` : day.tasks > 0 ? `${day.tasks}t` : '—'}
                      </span>
                      <div className="flex h-28 w-full items-end rounded-xl bg-white/[0.03] p-1">
                        <div
                          className={`w-full rounded-lg transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                            score > 0
                              ? 'bg-gradient-to-t from-[#3B82F6] via-[#6366F1] to-[#38BDF8]'
                              : 'bg-white/[0.06]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                          title={`${day.label}: ${day.tasks} tasks · ${day.minutes} focus min`}
                        />
                      </div>
                      <span className="text-xs text-slate-400">{day.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="fv-glass-panel flex flex-col items-center justify-center rounded-3xl p-6 text-center lg:col-span-4">
              <p className="text-xs font-medium text-slate-400">Today&apos;s completion rate</p>
              <div className="mt-4">
                <CircularProgress
                  value={stats.todayPct}
                  size={128}
                  strokeWidth={10}
                  tone={stats.todayPct === 100 ? 'emerald' : 'accent'}
                  label={`${stats.todayPct}%`}
                  sublabel="today"
                />
              </div>
              <p className="mt-4 max-w-[200px] text-xs leading-relaxed text-slate-400">
                {stats.todayPct === 100
                  ? 'Every task on today’s list is complete.'
                  : `${stats.pendingTasks} priority task(s) remaining today.`}
              </p>
            </div>
          </div>

          {/* 28-Day Heatmap + Focus Duration Chart */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="fv-glass-panel rounded-3xl p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Activity calendar (28 days)</h3>
                <span className="text-xs text-slate-500">Less → More</span>
              </div>

              <div className="mt-5 grid grid-cols-7 gap-2">
                {stats.heatmap.map((cell) => (
                  <div
                    key={cell.key}
                    className={`aspect-square rounded-md ${HEATMAP_COLORS[cell.level]} transition-transform duration-150 hover:scale-110`}
                    title={`${cell.key}: ${cell.completed} tasks · ${cell.minutes} focus min`}
                  />
                ))}
              </div>

              <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                <Target className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Every completed task or focus session updates this calendar live.</span>
              </div>
            </div>

            <div className="fv-glass-panel rounded-3xl p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Recent focus duration</h3>
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  <Clock className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
                  <span>{sessions.length} total</span>
                </span>
              </div>

              {stats.recentSessionBars.length === 0 ? (
                <p className="mt-6 text-sm text-slate-400">
                  Start a Focus Mode session to visualize your deep-work duration trend.
                </p>
              ) : (
                <div className="mt-5 space-y-3">
                  {stats.recentSessionBars.map((session) => {
                    const widthPct = Math.max(
                      10,
                      Math.round((session.durationMinutes / stats.maxSessionMinutes) * 100)
                    );
                    return (
                      <div key={session.id} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-300">{session.taskTitle}</span>
                          <span className="shrink-0 font-mono text-slate-400 tabular-nums">
                            {session.durationMinutes} min
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.05]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              session.completedTask
                                ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                                : 'bg-gradient-to-r from-violet-500 to-sky-400'
                            }`}
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="fv-glass-panel rounded-3xl p-6">
            <h3 className="text-sm font-semibold text-white">Focus session history</h3>
            {sessions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-400">
                No completed focus sessions recorded yet.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-white/[0.06]">
                {sessions.slice(0, 10).map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-slate-200">{session.taskTitle}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        <span className="font-mono tabular-nums">{session.date}</span>
                        {session.endedEarly && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span>Ended early</span>
                          </>
                        )}
                        {session.completedTask && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-emerald-300">Completed task</span>
                          </>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-slate-300 tabular-nums">
                      {session.durationMinutes} min
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
