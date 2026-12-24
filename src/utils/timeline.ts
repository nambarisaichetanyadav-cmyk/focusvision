import { PriorityItem, TimelineItem } from '../types';

export function getDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getDateKey(dt);
}

export function getTomorrowKey(): string {
  return addDaysKey(getDateKey(), 1);
}

export function formatShortDate(dateKey: string): string {
  const today = getDateKey();
  if (dateKey === today) return 'Today';
  if (dateKey === addDaysKey(today, 1)) return 'Tomorrow';
  if (dateKey === addDaysKey(today, -1)) return 'Yesterday';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function parseTimeToMinutes(timeHHMM: string): number {
  const [hStr, mStr] = (timeHHMM || '09:00').split(':');
  const h = Number.parseInt(hStr || '9', 10);
  const m = Number.parseInt(mStr || '0', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 540;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

export function minutesToHHMM(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTime12h(timeHHMM: string): string {
  const total = parseTimeToMinutes(timeHHMM);
  const h24 = Math.floor(total / 60);
  const mins = total % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${period}`;
}

export function parseDurationMinutes(raw: string | number | undefined): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return Math.max(5, Math.min(480, Math.round(raw)));
  }
  if (typeof raw !== 'string') return 30;
  const lower = raw.toLowerCase();
  const hrMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)/);
  const minMatch = lower.match(/(\d+)\s*(?:m|min|mins|minute|minutes)/);
  let total = 0;
  if (hrMatch) total += Math.round(parseFloat(hrMatch[1]) * 60);
  if (minMatch) total += parseInt(minMatch[1], 10);
  if (total === 0) {
    const bare = lower.match(/(\d+)/);
    if (bare) total = parseInt(bare[1], 10);
  }
  return total > 0 ? Math.max(5, Math.min(480, total)) : 30;
}

export function formatMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

export function buildTimelineFromTasks(
  priorities: PriorityItem[],
  dayStartTime: string = '09:00',
  breakLabel: string = 'Short recharge break'
): TimelineItem[] {
  const items: TimelineItem[] = [];
  let cursor = parseTimeToMinutes(dayStartTime);

  const active = priorities.filter((p) => p.scheduledDate === getDateKey() || !p.scheduledDate);
  const sourceList = active.length > 0 ? active : priorities;

  sourceList.forEach((task, idx) => {
    const duration = Math.max(10, task.estimated_minutes || parseDurationMinutes(task.estimated_time));
    items.push({
      id: `tl-${task.id}-${idx}`,
      taskId: task.id,
      title: task.title,
      type: 'task',
      startTime: minutesToHHMM(cursor),
      durationMinutes: duration,
      completed: task.completed,
    });
    cursor += duration;

    // Insert a realistic break after each task except the last
    if (idx < sourceList.length - 1) {
      const breakDuration = duration >= 45 ? 15 : 10;
      items.push({
        id: `tl-break-${idx}-${Date.now()}`,
        title: breakLabel,
        type: 'break',
        startTime: minutesToHHMM(cursor),
        durationMinutes: breakDuration,
        completed: false,
      });
      cursor += breakDuration;
    }
  });

  return items;
}

export interface TimelineOverlapResult {
  overlappingIds: Set<string>;
  messages: string[];
}

export function detectTimelineOverlaps(items: TimelineItem[]): TimelineOverlapResult {
  const overlappingIds = new Set<string>();
  const messages: string[] = [];
  const sorted = [...items].sort(
    (a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime)
  );

  for (let i = 0; i < sorted.length; i += 1) {
    const a = sorted[i];
    const aStart = parseTimeToMinutes(a.startTime);
    const aEnd = aStart + Math.max(1, a.durationMinutes);

    for (let j = i + 1; j < sorted.length; j += 1) {
      const b = sorted[j];
      const bStart = parseTimeToMinutes(b.startTime);
      if (bStart < aEnd) {
        overlappingIds.add(a.id);
        overlappingIds.add(b.id);
        if (messages.length < 3) {
          messages.push(
            `"${a.title}" (${formatTime12h(a.startTime)}) overlaps with "${b.title}" (${formatTime12h(b.startTime)})`
          );
        }
      }
    }
  }

  return { overlappingIds, messages };
}

export function attachScheduleToPriorities(
  priorities: PriorityItem[],
  timeline: TimelineItem[]
): PriorityItem[] {
  return priorities.map((task) => {
    const slot = timeline.find((item) => item.taskId === task.id && item.type === 'task');
    if (!slot) {
      return {
        ...task,
        scheduledStart: undefined,
        scheduledEnd: undefined,
      };
    }
    const endHHMM = minutesToHHMM(parseTimeToMinutes(slot.startTime) + Math.max(5, slot.durationMinutes));
    return {
      ...task,
      scheduledStart: slot.startTime,
      scheduledEnd: endHHMM,
    };
  });
}

export function roundUpToNext15Min(date: Date = new Date()): string {
  const total = date.getHours() * 60 + date.getMinutes();
  const rounded = Math.ceil(total / 15) * 15;
  return minutesToHHMM(rounded);
}

export function rescheduleUnfinishedTimeline(
  priorities: PriorityItem[],
  existingTimeline: TimelineItem[],
  startTimeHHMM: string,
  breakLabel: string = 'Short recharge break'
): TimelineItem[] {
  const completedSlots = existingTimeline.filter((slot) => slot.type === 'task' && slot.completed);
  const unfinishedTasks = priorities.filter((task) => !task.completed);
  const rescheduled: TimelineItem[] = [...completedSlots];
  let cursor = parseTimeToMinutes(startTimeHHMM);

  unfinishedTasks.forEach((task, idx) => {
    const duration = Math.max(10, task.estimated_minutes || parseDurationMinutes(task.estimated_time));
    rescheduled.push({
      id: `tl-${task.id}`,
      taskId: task.id,
      title: task.title,
      type: 'task',
      startTime: minutesToHHMM(cursor),
      durationMinutes: duration,
      completed: false,
    });
    cursor += duration;
    if (idx < unfinishedTasks.length - 1) {
      const breakDuration = duration >= 45 ? 15 : 10;
      rescheduled.push({
        id: `tl-break-rs-${idx}-${Date.now()}`,
        title: breakLabel,
        type: 'break',
        startTime: minutesToHHMM(cursor),
        durationMinutes: breakDuration,
        completed: false,
      });
      cursor += breakDuration;
    }
  });

  return rescheduled.sort(
    (a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime)
  );
}

export function computeWorkloadStatus(
  priorities: PriorityItem[],
  availableHours: number
): { totalMinutes: number; availableMinutes: number; isOverloaded: boolean; overflowMinutes: number } {
  const totalMinutes = priorities
    .filter((p) => !p.completed)
    .reduce((sum, p) => sum + (p.estimated_minutes || parseDurationMinutes(p.estimated_time)), 0);
  const availableMinutes = Math.max(30, Math.round(availableHours * 60));
  const overflowMinutes = Math.max(0, totalMinutes - availableMinutes);
  return {
    totalMinutes,
    availableMinutes,
    isOverloaded: totalMinutes > availableMinutes,
    overflowMinutes,
  };
}
