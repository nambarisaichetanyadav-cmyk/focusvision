export type PriorityLevel = 'High' | 'Medium' | 'Low';

export type TaskCategory = 'Must Do' | 'Quick Win' | 'Can Wait';

export type PlanSource = 'sarvam' | 'demo';

export type LanguageCode = 'en' | 'te' | 'hi';

export type NavSection = 'today' | 'timeline' | 'focus' | 'insights';

export interface PriorityItem {
  id: string;
  title: string;
  reason: string;
  priority: PriorityLevel;
  category: TaskCategory;
  estimated_time: string;
  estimated_minutes: number;
  first_step: string;
  dependency_note?: string;
  completed: boolean;
  completedAt?: string;
  createdAt: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledStart?: string; // HH:MM (24h)
  scheduledEnd?: string; // HH:MM (24h)
  isCustom?: boolean;
}

export interface TimelineItem {
  id: string;
  taskId?: string;
  title: string;
  type: 'task' | 'break';
  startTime: string; // HH:MM (24h)
  durationMinutes: number;
  completed: boolean;
}

export interface DailyPlan {
  id: string;
  date: string; // YYYY-MM-DD
  daily_summary: string;
  workload_warning?: string;
  availableHours: number;
  dayStartTime: string; // HH:MM
  inputLanguage: LanguageCode;
  outputLanguage: LanguageCode;
  priorities: PriorityItem[];
  timeline: TimelineItem[];
  source: PlanSource;
  modelUsed?: string;
  generatedAt: string;
  originalThoughts: string;
}

export interface FocusSession {
  id: string;
  taskId?: string;
  taskTitle: string;
  plannedMinutes: number;
  durationMinutes: number;
  startedAt: string;
  completedAt: string;
  date: string; // YYYY-MM-DD
  completedTask: boolean;
  endedEarly?: boolean;
  source: PlanSource;
}

export interface DailyActivityRecord {
  date: string; // YYYY-MM-DD
  completedTasks: number;
  totalTasks: number;
  focusMinutes: number;
}

export interface SuggestedAction {
  id: string;
  type: 'move_to_tomorrow' | 'change_priority' | 'reschedule_unfinished';
  label: string;
  description: string;
  taskId?: string;
  newPriority?: PriorityLevel;
  status: 'pending' | 'applied' | 'rejected';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  isDemo?: boolean;
  suggestedAction?: SuggestedAction;
}

export interface SarvamConfig {
  apiKey: string;
  model: string;
  endpoint: string;
  sttModel: string;
}

export interface BacklogTask extends PriorityItem {
  movedFromDate: string;
}

export interface TimerState {
  status: 'idle' | 'running' | 'paused' | 'completed';
  taskId: string | null;
  taskTitle: string;
  plannedMinutes: number;
  totalSeconds: number;
  remainingSeconds: number;
  endsAt: number | null; // epoch ms when running
  startedAt: string | null;
  markTaskDoneOnFinish: boolean;
  isDemo: boolean;
}

export type AppView = 'capture' | 'results';

export type ErrorCode =
  | 'MISSING_KEY'
  | 'INVALID_KEY'
  | 'RATE_LIMIT'
  | 'NETWORK_ERROR'
  | 'EMPTY_INPUT'
  | 'MALFORMED_RESPONSE'
  | 'MODEL_ERROR'
  | 'TIMEOUT'
  | 'SERVER_ERROR';

export interface AppError {
  code: ErrorCode;
  title: string;
  message: string;
  actionLabel?: string;
  actionType?: 'open_settings' | 'try_demo' | 'retry';
}
