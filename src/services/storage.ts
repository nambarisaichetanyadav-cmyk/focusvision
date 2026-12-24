import {
  DEFAULT_SARVAM_ENDPOINT,
  DEFAULT_SARVAM_MODEL,
  DEFAULT_SARVAM_STT_MODEL,
  STORAGE_KEYS,
} from '../constants';
import {
  BacklogTask,
  ChatMessage,
  DailyActivityRecord,
  DailyPlan,
  FocusSession,
  LanguageCode,
  SarvamConfig,
} from '../types';
import {
  getDateKey,
  minutesToHHMM,
  parseDurationMinutes,
  parseTimeToMinutes,
} from '../utils/timeline';

const DEFAULT_TIMER_KEY = 'focusvoice_default_timer_minutes';
const DAY_START_KEY = 'focusvoice_day_start_time';
const AVAILABLE_HOURS_KEY = 'focusvoice_available_hours';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function loadSarvamConfig(): SarvamConfig {
  return {
    apiKey: (safeGet(STORAGE_KEYS.API_KEY) || '').trim(),
    model: (safeGet(STORAGE_KEYS.MODEL) || DEFAULT_SARVAM_MODEL).trim() || DEFAULT_SARVAM_MODEL,
    endpoint:
      (safeGet(STORAGE_KEYS.ENDPOINT) || DEFAULT_SARVAM_ENDPOINT).trim() || DEFAULT_SARVAM_ENDPOINT,
    sttModel:
      (safeGet(STORAGE_KEYS.STT_MODEL) || DEFAULT_SARVAM_STT_MODEL).trim() ||
      DEFAULT_SARVAM_STT_MODEL,
  };
}

export function saveSarvamApiKey(apiKey: string): void {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    safeRemove(STORAGE_KEYS.API_KEY);
    return;
  }
  safeSet(STORAGE_KEYS.API_KEY, cleaned);
}

export function removeSarvamApiKey(): void {
  safeRemove(STORAGE_KEYS.API_KEY);
}

export function saveSarvamModel(model: string): void {
  safeSet(STORAGE_KEYS.MODEL, model.trim() || DEFAULT_SARVAM_MODEL);
}

export function saveSarvamEndpoint(endpoint: string): void {
  safeSet(STORAGE_KEYS.ENDPOINT, endpoint.trim() || DEFAULT_SARVAM_ENDPOINT);
}

export function saveSarvamSttModel(sttModel: string): void {
  safeSet(STORAGE_KEYS.STT_MODEL, sttModel.trim() || DEFAULT_SARVAM_STT_MODEL);
}

export function loadOutputLanguage(): LanguageCode {
  const raw = safeGet(STORAGE_KEYS.LANGUAGE);
  if (raw === 'te' || raw === 'hi' || raw === 'en') return raw;
  return 'en';
}

export function saveOutputLanguage(lang: LanguageCode): void {
  safeSet(STORAGE_KEYS.LANGUAGE, lang);
}

export function loadDefaultTimerMinutes(): number {
  const raw = Number.parseInt(safeGet(DEFAULT_TIMER_KEY) || '25', 10);
  if (!Number.isFinite(raw) || raw < 1 || raw > 180) return 25;
  return raw;
}

export function saveDefaultTimerMinutes(minutes: number): void {
  const clamped = Math.max(1, Math.min(180, Math.round(minutes) || 25));
  safeSet(DEFAULT_TIMER_KEY, String(clamped));
}

export function loadAvailableHours(): number {
  const raw = Number(safeGet(AVAILABLE_HOURS_KEY));
  if (!Number.isFinite(raw) || raw < 1 || raw > 16) return 4;
  return raw;
}

export function saveAvailableHours(hours: number): void {
  safeSet(AVAILABLE_HOURS_KEY, String(Math.max(1, Math.min(16, Math.round(hours) || 4))));
}

export function loadDayStartTime(): string {
  const raw = safeGet(DAY_START_KEY);
  if (raw && /^\d{2}:\d{2}$/.test(raw)) return raw;
  return '09:00';
}

export function saveDayStartTime(time: string): void {
  if (/^\d{2}:\d{2}$/.test(time)) {
    safeSet(DAY_START_KEY, time);
  }
}

export function loadThoughts(): string {
  return safeGet(STORAGE_KEYS.THOUGHTS) || '';
}

export function saveThoughts(thoughts: string): void {
  if (!thoughts) {
    safeRemove(STORAGE_KEYS.THOUGHTS);
    return;
  }
  safeSet(STORAGE_KEYS.THOUGHTS, thoughts);
}

export function loadPlan(): DailyPlan | null {
  const raw = safeGet(STORAGE_KEYS.PLAN);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DailyPlan>;
    if (!parsed || parsed.source === 'demo') return null; // Never load demo data as real plan!
    if (
      typeof parsed.daily_summary === 'string' &&
      Array.isArray(parsed.priorities)
    ) {
      const today = getDateKey();
      const timeline = Array.isArray(parsed.timeline) ? parsed.timeline : [];
      const priorities = parsed.priorities
        .filter((p) => p && typeof p.title === 'string' && p.title.trim().length > 0)
        .map((p, idx) => {
          const id = p.id || `task-${Date.now()}-${idx}`;
          const mins =
            typeof p.estimated_minutes === 'number' && p.estimated_minutes > 0
              ? p.estimated_minutes
              : parseDurationMinutes(p.estimated_time);
          const matchedSlot = timeline.find((s) => s.taskId === id);
          const scheduledStart = matchedSlot?.startTime || p.scheduledStart;
          const scheduledEnd = scheduledStart
            ? minutesToHHMM(parseTimeToMinutes(scheduledStart) + (matchedSlot?.durationMinutes || mins))
            : p.scheduledEnd;

          return {
            ...p,
            id,
            title: p.title.trim(),
            reason: typeof p.reason === 'string' ? p.reason : '',
            priority:
              p.priority === 'High' || p.priority === 'Low' || p.priority === 'Medium'
                ? p.priority
                : 'Medium',
            category:
              p.category === 'Must Do' || p.category === 'Quick Win' || p.category === 'Can Wait'
                ? p.category
                : p.priority === 'High'
                  ? 'Must Do'
                  : p.priority === 'Low'
                    ? 'Can Wait'
                    : 'Quick Win',
            estimated_minutes: mins,
            estimated_time: p.estimated_time || `${mins} minutes`,
            first_step: p.first_step || `Start "${p.title.trim()}" for 5 minutes.`,
            completed: Boolean(p.completed),
            createdAt: p.createdAt || parsed.generatedAt || new Date().toISOString(),
            scheduledDate: p.scheduledDate || today,
            scheduledStart,
            scheduledEnd,
          };
        });

      return {
        id: parsed.id || `plan-${Date.now()}`,
        date: parsed.date || today,
        daily_summary: parsed.daily_summary,
        workload_warning: parsed.workload_warning || '',
        availableHours: typeof parsed.availableHours === 'number' ? parsed.availableHours : 4,
        dayStartTime: parsed.dayStartTime || '09:00',
        inputLanguage: parsed.inputLanguage || 'en',
        outputLanguage: parsed.outputLanguage || 'en',
        priorities,
        timeline: timeline.filter((s) => s && typeof s.title === 'string'),
        source: 'sarvam',
        modelUsed: parsed.modelUsed,
        generatedAt: parsed.generatedAt || new Date().toISOString(),
        originalThoughts: parsed.originalThoughts || '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function savePlan(plan: DailyPlan | null): void {
  // Never overwrite real plan with demo data
  if (plan?.source === 'demo') return;
  if (!plan) {
    safeRemove(STORAGE_KEYS.PLAN);
    return;
  }
  safeSet(STORAGE_KEYS.PLAN, JSON.stringify(plan));
}

export function loadChatMessages(): ChatMessage[] {
  const raw = safeGet(STORAGE_KEYS.CHAT);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((m) => m && !m.isDemo) : [];
  } catch {
    return [];
  }
}

export function saveChatMessages(messages: ChatMessage[]): void {
  const realOnly = messages.filter((m) => !m.isDemo);
  if (!realOnly.length) {
    safeRemove(STORAGE_KEYS.CHAT);
    return;
  }
  safeSet(STORAGE_KEYS.CHAT, JSON.stringify(realOnly.slice(-50)));
}

export function loadFocusSessions(): FocusSession[] {
  const raw = safeGet(STORAGE_KEYS.FOCUS_SESSIONS);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => s && s.source !== 'demo') : [];
  } catch {
    return [];
  }
}

export function saveFocusSessions(sessions: FocusSession[]): void {
  const realOnly = sessions.filter((s) => s.source !== 'demo');
  safeSet(STORAGE_KEYS.FOCUS_SESSIONS, JSON.stringify(realOnly.slice(0, 200)));
}

export function loadActivityLog(): DailyActivityRecord[] {
  const raw = safeGet(STORAGE_KEYS.ACTIVITY_LOG);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveActivityLog(records: DailyActivityRecord[]): void {
  safeSet(STORAGE_KEYS.ACTIVITY_LOG, JSON.stringify(records.slice(-120)));
}

export function upsertDailyActivity(
  existing: DailyActivityRecord[],
  date: string,
  patch: Partial<Omit<DailyActivityRecord, 'date'>>
): DailyActivityRecord[] {
  const idx = existing.findIndex((r) => r.date === date);
  const current: DailyActivityRecord =
    idx >= 0 ? existing[idx] : { date, completedTasks: 0, totalTasks: 0, focusMinutes: 0 };
  const updated: DailyActivityRecord = { ...current, ...patch };
  const next = [...existing];
  if (idx >= 0) next[idx] = updated;
  else next.push(updated);
  return next.sort((a, b) => a.date.localeCompare(b.date));
}

export function loadBacklogTasks(): BacklogTask[] {
  const raw = safeGet(STORAGE_KEYS.BACKLOG);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBacklogTasks(tasks: BacklogTask[]): void {
  if (!tasks.length) {
    safeRemove(STORAGE_KEYS.BACKLOG);
    return;
  }
  safeSet(STORAGE_KEYS.BACKLOG, JSON.stringify(tasks));
}

export function resetAllApplicationData(): void {
  [
    STORAGE_KEYS.THOUGHTS,
    STORAGE_KEYS.PLAN,
    STORAGE_KEYS.CHAT,
    STORAGE_KEYS.FOCUS_SESSIONS,
    STORAGE_KEYS.ACTIVITY_LOG,
    STORAGE_KEYS.BACKLOG,
    DEFAULT_TIMER_KEY,
    DAY_START_KEY,
    AVAILABLE_HOURS_KEY,
  ].forEach(safeRemove);
}

export function maskApiKey(key: string): string {
  const cleaned = key.trim();
  if (!cleaned) return '';
  if (cleaned.length <= 8) return '••••••••';
  return `${cleaned.slice(0, 4)}••••••••${cleaned.slice(-4)}`;
}
