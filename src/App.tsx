import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, FlaskConical, LogOut, Menu, Target } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FocusMode, formatTimerSeconds } from './components/FocusMode';
import { InsightsView } from './components/InsightsView';
import { LoadingState } from './components/LoadingState';
import { PriorityDashboard } from './components/PriorityDashboard';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { TaskModal } from './components/TaskModal';
import { ThoughtCapture } from './components/ThoughtCapture';
import { TimelineView } from './components/TimelineView';
import { ToastContainer, ToastMessage, ToastTone } from './components/ToastContainer';
import {
  createDemoChatHistory,
  createDemoCoachReply,
  createDemoInsightsData,
  createDemoPlan,
  getLanguageOption,
} from './constants';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import {
  askDayCoachWithSarvam,
  organizeThoughtsWithSarvam,
  SarvamApiError,
  transcribeAudioWithSarvam,
} from './services/sarvamService';
import {
  loadActivityLog,
  loadAvailableHours,
  loadBacklogTasks,
  loadChatMessages,
  loadDayStartTime,
  loadDefaultTimerMinutes,
  loadFocusSessions,
  loadOutputLanguage,
  loadPlan,
  loadSarvamConfig,
  loadThoughts,
  removeSarvamApiKey,
  resetAllApplicationData,
  saveActivityLog,
  saveAvailableHours,
  saveBacklogTasks,
  saveChatMessages,
  saveDayStartTime,
  saveDefaultTimerMinutes,
  saveFocusSessions,
  saveOutputLanguage,
  savePlan,
  saveSarvamApiKey,
  saveSarvamEndpoint,
  saveSarvamModel,
  saveSarvamSttModel,
  saveThoughts,
  upsertDailyActivity,
} from './services/storage';
import {
  AppError,
  AppView,
  BacklogTask,
  ChatMessage,
  DailyActivityRecord,
  DailyPlan,
  FocusSession,
  LanguageCode,
  NavSection,
  PriorityItem,
  PriorityLevel,
  SarvamConfig,
  SuggestedAction,
  TaskCategory,
  TimelineItem,
  TimerState,
} from './types';
import {
  attachScheduleToPriorities,
  buildTimelineFromTasks,
  getDateKey,
  getTomorrowKey,
  rescheduleUnfinishedTimeline,
  roundUpToNext15Min,
} from './utils/timeline';

const SECTION_TITLES: Record<NavSection, string> = {
  today: 'Today',
  timeline: 'Daily Timeline',
  focus: 'Focus Mode',
  insights: 'Productivity Insights',
};

const IDLE_TIMER: TimerState = {
  status: 'idle',
  taskId: null,
  taskTitle: '',
  plannedMinutes: 25,
  totalSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  endsAt: null,
  startedAt: null,
  markTaskDoneOnFinish: true,
  isDemo: false,
};

function categoryForPriority(priority: PriorityLevel, estimatedMinutes: number): TaskCategory {
  if (priority === 'High') return 'Must Do';
  if (estimatedMinutes <= 20) return 'Quick Win';
  return 'Can Wait';
}

export default function App() {
  // Persisted user preferences & credentials
  const [config, setConfig] = useState<SarvamConfig>(() => loadSarvamConfig());
  const [outputLanguage, setOutputLanguage] = useState<LanguageCode>(() => loadOutputLanguage());
  const [defaultTimerMinutes, setDefaultTimerMinutes] = useState<number>(() =>
    loadDefaultTimerMinutes()
  );
  const [availableHours, setAvailableHours] = useState<number>(() => loadAvailableHours());
  const [dayStartTime, setDayStartTime] = useState<string>(() => loadDayStartTime());
  const [thoughts, setThoughts] = useState<string>(() => loadThoughts());

  // REAL persisted workspace state (never polluted by Demo Mode!)
  const [realPlan, setRealPlan] = useState<DailyPlan | null>(() => loadPlan());
  const [realChat, setRealChat] = useState<ChatMessage[]>(() => loadChatMessages());
  const [realBacklog, setRealBacklog] = useState<BacklogTask[]>(() => loadBacklogTasks());
  const [realSessions, setRealSessions] = useState<FocusSession[]>(() => loadFocusSessions());
  const [realActivity, setRealActivity] = useState<DailyActivityRecord[]>(() => loadActivityLog());

  // ISOLATED Demo Mode state (in-memory only!)
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoPlan, setDemoPlan] = useState<DailyPlan | null>(null);
  const [demoChat, setDemoChat] = useState<ChatMessage[]>([]);
  const [demoBacklog, setDemoBacklog] = useState<BacklogTask[]>([]);
  const initialDemoInsights = useMemo(() => createDemoInsightsData(), []);
  const [demoSessions, setDemoSessions] = useState<FocusSession[]>(initialDemoInsights.sessions);
  const [demoActivity, setDemoActivity] = useState<DailyActivityRecord[]>(
    initialDemoInsights.activity
  );

  // Navigation & UI state
  const [activeSection, setActiveSection] = useState<NavSection>('today');
  const [todayView, setTodayView] = useState<AppView>(() => (loadPlan() ? 'results' : 'capture'));
  const [isProcessing, setIsProcessing] = useState(false);
  const [isChatSending, setIsChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [focusFullscreenOpen, setFocusFullscreenOpen] = useState(false);
  const [selectedFocusTaskId, setSelectedFocusTaskId] = useState<string | null>(null);

  const [taskModalState, setTaskModalState] = useState<{
    isOpen: boolean;
    mode: 'add' | 'edit';
    task: PriorityItem | null;
  }>({ isOpen: false, mode: 'add', task: null });

  const [confirmState, setConfirmState] = useState<{
    type: 'clear-thoughts' | 'new-day' | 'delete-task' | 'reset-all';
    task?: PriorityItem;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
  }, []);

  // Lifted wall-clock Focus Mode Timer (persists across route/tab navigation!)
  const [timer, setTimer] = useState<TimerState>({
    ...IDLE_TIMER,
    plannedMinutes: loadDefaultTimerMinutes(),
    totalSeconds: loadDefaultTimerMinutes() * 60,
    remainingSeconds: loadDefaultTimerMinutes() * 60,
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const processingRef = useRef(false);
  const timerRef = useRef<TimerState>(timer);
  useEffect(() => {
    timerRef.current = timer;
  }, [timer]);

  // Derived active workspace selectors
  const activePlan = isDemoMode ? demoPlan : realPlan;
  const activeChat = isDemoMode ? demoChat : realChat;
  const activeBacklog = isDemoMode ? demoBacklog : realBacklog;
  const activeSessions = isDemoMode ? demoSessions : realSessions;

  const setActivePlan = useCallback(
    (updater: (prev: DailyPlan | null) => DailyPlan | null) => {
      if (isDemoMode) setDemoPlan(updater);
      else setRealPlan(updater);
    },
    [isDemoMode]
  );

  const setActiveChat = useCallback(
    (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      if (isDemoMode) setDemoChat(updater);
      else setRealChat(updater);
    },
    [isDemoMode]
  );

  const setActiveBacklog = useCallback(
    (updater: (prev: BacklogTask[]) => BacklogTask[]) => {
      if (isDemoMode) setDemoBacklog(updater);
      else setRealBacklog(updater);
    },
    [isDemoMode]
  );

  const isConnected = config.apiKey.trim().length > 0;
  const langOption = getLanguageOption(outputLanguage);

  const formattedDate = useMemo(() => {
    return new Intl.DateTimeFormat(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  }, []);

  // Persist REAL state only (never demo!)
  useEffect(() => saveThoughts(thoughts), [thoughts]);
  useEffect(() => saveOutputLanguage(outputLanguage), [outputLanguage]);
  useEffect(() => saveDefaultTimerMinutes(defaultTimerMinutes), [defaultTimerMinutes]);
  useEffect(() => saveAvailableHours(availableHours), [availableHours]);
  useEffect(() => saveDayStartTime(dayStartTime), [dayStartTime]);
  useEffect(() => savePlan(realPlan), [realPlan]);
  useEffect(() => saveChatMessages(realChat), [realChat]);
  useEffect(() => saveBacklogTasks(realBacklog), [realBacklog]);
  useEffect(() => saveFocusSessions(realSessions), [realSessions]);
  useEffect(() => saveActivityLog(realActivity), [realActivity]);

  const syncActivityForPlan = useCallback(
    (nextPlan: DailyPlan, forDemo: boolean) => {
      const completedTasks = nextPlan.priorities.filter((p) => p.completed).length;
      const totalTasks = nextPlan.priorities.length;
      const updater = (prev: DailyActivityRecord[]) =>
        upsertDailyActivity(prev, nextPlan.date || getDateKey(), {
          completedTasks,
          totalTasks,
        });
      if (forDemo) setDemoActivity(updater);
      else setRealActivity(updater);
    },
    []
  );

  const appendCapturedText = useCallback((chunk: string) => {
    setError(null);
    setThoughts((prev) => {
      const trimmedPrev = prev.trimEnd();
      if (!trimmedPrev) return chunk;
      const needsSpace = !/\s$/.test(prev);
      return `${prev}${needsSpace ? ' ' : ''}${chunk}`;
    });
  }, []);

  const speech = useSpeechRecognition({
    lang: langOption.bcp47,
    onFinalTranscript: appendCapturedText,
  });

  const audioRecorder = useAudioRecorder();

  const handleToggleSarvamVoice = useCallback(async () => {
    if (audioRecorder.isRecording) {
      const transcript = await audioRecorder.stopAndTranscribe((blob) =>
        transcribeAudioWithSarvam(blob, config, outputLanguage)
      );
      if (transcript) appendCapturedText(transcript);
    } else {
      if (speech.isRecording || speech.isStarting) speech.stopRecording();
      await audioRecorder.start();
    }
  }, [appendCapturedText, audioRecorder, config, outputLanguage, speech]);

  // Complete a focus session (called either by natural countdown finish or manual end/complete)
  const finalizeFocusSession = useCallback(
    (snapshot: TimerState, markTaskDone: boolean, endedEarly: boolean) => {
      const elapsedSeconds = Math.max(0, snapshot.totalSeconds - snapshot.remainingSeconds);
      const elapsedMinutes = endedEarly
        ? Math.max(1, Math.round(elapsedSeconds / 60))
        : snapshot.plannedMinutes;
      const shouldLog = !endedEarly || elapsedSeconds >= 30;
      const todayKey = getDateKey();

      if (shouldLog) {
        const session: FocusSession = {
          id: `fs-${Date.now()}`,
          taskId: snapshot.taskId || undefined,
          taskTitle: snapshot.taskTitle || 'Focused work session',
          plannedMinutes: snapshot.plannedMinutes,
          durationMinutes: elapsedMinutes,
          startedAt: snapshot.startedAt || new Date().toISOString(),
          completedAt: new Date().toISOString(),
          date: todayKey,
          completedTask: markTaskDone && Boolean(snapshot.taskId),
          endedEarly,
          source: snapshot.isDemo ? 'demo' : 'sarvam',
        };

        if (snapshot.isDemo) {
          setDemoSessions((prev) => [session, ...prev]);
          setDemoActivity((prev) => {
            const cur = prev.find((r) => r.date === todayKey);
            return upsertDailyActivity(prev, todayKey, {
              focusMinutes: (cur?.focusMinutes || 0) + elapsedMinutes,
            });
          });
        } else {
          setRealSessions((prev) => [session, ...prev]);
          setRealActivity((prev) => {
            const cur = prev.find((r) => r.date === todayKey);
            return upsertDailyActivity(prev, todayKey, {
              focusMinutes: (cur?.focusMinutes || 0) + elapsedMinutes,
            });
          });
        }
      }

      if (markTaskDone && snapshot.taskId) {
        const taskId = snapshot.taskId;
        const planUpdater = (prev: DailyPlan | null): DailyPlan | null => {
          if (!prev) return prev;
          const nextPriorities = prev.priorities.map((p) =>
            p.id === taskId ? { ...p, completed: true, completedAt: new Date().toISOString() } : p
          );
          const nextTimeline = prev.timeline.map((s) =>
            s.taskId === taskId ? { ...s, completed: true } : s
          );
          const nextPlan: DailyPlan = { ...prev, priorities: nextPriorities, timeline: nextTimeline };
          syncActivityForPlan(nextPlan, snapshot.isDemo);
          return nextPlan;
        };
        if (snapshot.isDemo) setDemoPlan(planUpdater);
        else setRealPlan(planUpdater);
      }
    },
    [syncActivityForPlan]
  );

  // Wall-clock tick for the lifted Focus Mode timer
  useEffect(() => {
    if (timer.status !== 'running' || !timer.endsAt) return;
    const endsAt = timer.endsAt;
    const interval = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      if (remaining <= 0) {
        const finishedSnapshot: TimerState = {
          ...timerRef.current,
          remainingSeconds: 0,
          endsAt: null,
          status: 'completed',
        };
        setTimer(finishedSnapshot);
        finalizeFocusSession(finishedSnapshot, finishedSnapshot.markTaskDoneOnFinish, false);
      } else {
        setTimer((prev) =>
          prev.status === 'running' && prev.remainingSeconds !== remaining
            ? { ...prev, remainingSeconds: remaining }
            : prev
        );
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [timer.status, timer.endsAt, finalizeFocusSession]);

  const handleStartTimer = useCallback(
    (taskId: string | null, taskTitle: string, plannedMinutes: number) => {
      const totalSeconds = Math.max(1, Math.round(plannedMinutes)) * 60;
      setTimer({
        status: 'running',
        taskId,
        taskTitle,
        plannedMinutes: Math.max(1, Math.round(plannedMinutes)),
        totalSeconds,
        remainingSeconds: totalSeconds,
        endsAt: Date.now() + totalSeconds * 1000,
        startedAt: new Date().toISOString(),
        markTaskDoneOnFinish: timer.markTaskDoneOnFinish,
        isDemo: isDemoMode,
      });
    },
    [isDemoMode, timer.markTaskDoneOnFinish]
  );

  const handlePauseTimer = useCallback(() => {
    setTimer((prev) => {
      if (prev.status !== 'running') return prev;
      const remaining = prev.endsAt
        ? Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000))
        : prev.remainingSeconds;
      return {
        ...prev,
        status: 'paused',
        remainingSeconds: remaining,
        endsAt: null,
      };
    });
  }, []);

  const handleResumeTimer = useCallback(() => {
    setTimer((prev) => {
      if (prev.status !== 'paused' || prev.remainingSeconds <= 0) return prev;
      return {
        ...prev,
        status: 'running',
        endsAt: Date.now() + prev.remainingSeconds * 1000,
      };
    });
  }, []);

  const handleEndTimer = useCallback(
    (markTaskDone: boolean) => {
      const remaining =
        timer.status === 'running' && timer.endsAt
          ? Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000))
          : timer.remainingSeconds;
      const snapshot: TimerState = {
        ...timer,
        remainingSeconds: remaining,
        endsAt: null,
        status: 'completed',
      };
      finalizeFocusSession(snapshot, markTaskDone, true);
      if (markTaskDone || snapshot.totalSeconds - remaining >= 30) {
        setTimer(snapshot);
      } else {
        setTimer({
          ...IDLE_TIMER,
          plannedMinutes: defaultTimerMinutes,
          totalSeconds: defaultTimerMinutes * 60,
          remainingSeconds: defaultTimerMinutes * 60,
        });
        setFocusFullscreenOpen(false);
      }
    },
    [defaultTimerMinutes, finalizeFocusSession, timer]
  );

  const handleResetTimer = useCallback(() => {
    setTimer({
      ...IDLE_TIMER,
      plannedMinutes: defaultTimerMinutes,
      totalSeconds: defaultTimerMinutes * 60,
      remainingSeconds: defaultTimerMinutes * 60,
    });
  }, [defaultTimerMinutes]);

  // Enter / Exit isolated Demo Mode (zero impact on real saved data!)
  const handleEnterDemoMode = useCallback(() => {
    if (speech.isRecording || speech.isStarting) speech.stopRecording();
    if (audioRecorder.isRecording) audioRecorder.cancel();
    setError(null);
    setChatError(null);
    const nextDemoPlan = createDemoPlan(thoughts, outputLanguage, availableHours, dayStartTime);
    setDemoPlan(nextDemoPlan);
    setDemoChat(createDemoChatHistory(nextDemoPlan));
    setDemoBacklog([]);
    setIsDemoMode(true);
    setTodayView('results');
    showToast('Demo Mode active — isolated from your real data.', 'info');
  }, [audioRecorder, availableHours, dayStartTime, outputLanguage, showToast, speech, thoughts]);

  const handleExitDemoMode = useCallback(() => {
    setIsDemoMode(false);
    setError(null);
    setChatError(null);
    setTodayView(realPlan ? 'results' : 'capture');
    showToast('Returned to your workspace.', 'info');
  }, [realPlan, showToast]);

  // Real Sarvam AI organization (strictly never writes fake data on error!)
  const handleOrganize = useCallback(
    async (sourceThoughts?: string) => {
      if (processingRef.current) return;
      const textToOrganize = (sourceThoughts ?? thoughts).trim();
      if (speech.isRecording || speech.isStarting) speech.stopRecording();
      if (audioRecorder.isRecording) audioRecorder.cancel();
      setError(null);

      if (!textToOrganize) {
        setError({
          code: 'EMPTY_INPUT',
          title: 'Share a thought first',
          message: 'Type or speak what is on your mind so FocusVoice can organize your day.',
        });
        setActiveSection('today');
        setTodayView('capture');
        return;
      }

      if (!config.apiKey.trim()) {
        setError({
          code: 'MISSING_KEY',
          title: "Your AI workspace isn't connected yet.",
          message:
            'Add your Sarvam API key in Settings to unlock live prioritization, or try Demo Mode separately.',
          actionLabel: 'Connect Sarvam AI',
          actionType: 'open_settings',
        });
        setActiveSection('today');
        setTodayView('capture');
        return;
      }

      processingRef.current = true;
      setIsProcessing(true);
      setIsDemoMode(false);
      setActiveSection('today');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const nextPlan = await organizeThoughtsWithSarvam(
          textToOrganize,
          config,
          {
            availableHours,
            dayStartTime,
            inputLanguage: outputLanguage,
            outputLanguage,
          },
          controller.signal
        );
        setRealPlan(nextPlan);
        setRealChat([]);
        setChatError(null);
        setTodayView('results');
        syncActivityForPlan(nextPlan, false);
      } catch (err) {
        if (err instanceof SarvamApiError) setError(err.appError);
        else {
          setError({
            code: 'SERVER_ERROR',
            title: 'Something went wrong',
            message: 'FocusVoice could not organize your thoughts right now. Please try again.',
            actionLabel: 'Try Demo Mode',
            actionType: 'try_demo',
          });
        }
        setTodayView('capture');
      } finally {
        processingRef.current = false;
        abortControllerRef.current = null;
        setIsProcessing(false);
      }
    },
    [
      audioRecorder,
      availableHours,
      config,
      dayStartTime,
      outputLanguage,
      speech,
      syncActivityForPlan,
      thoughts,
    ]
  );

  const handleRegenerate = useCallback(() => {
    if (!activePlan) return;
    if (isDemoMode) {
      handleEnterDemoMode();
      return;
    }
    handleOrganize(activePlan.originalThoughts || thoughts);
  }, [activePlan, handleEnterDemoMode, handleOrganize, isDemoMode, thoughts]);

  // Task operations synced strictly to Timeline & Analytics via taskId
  const handleToggleComplete = useCallback(
    (id: string) => {
      const currentItem = activePlan?.priorities.find((p) => p.id === id);
      const becameDone = currentItem ? !currentItem.completed : false;
      setActivePlan((prev) => {
        if (!prev) return prev;
        const nextPriorities = prev.priorities.map((item) =>
          item.id === id
            ? {
                ...item,
                completed: !item.completed,
                completedAt: !item.completed ? new Date().toISOString() : undefined,
              }
            : item
        );
        const toggled = nextPriorities.find((p) => p.id === id);
        const nextTimeline = prev.timeline.map((slot) =>
          slot.taskId === id && toggled ? { ...slot, completed: toggled.completed } : slot
        );
        const nextPlan: DailyPlan = { ...prev, priorities: nextPriorities, timeline: nextTimeline };
        syncActivityForPlan(nextPlan, isDemoMode);
        return nextPlan;
      });
      if (currentItem) {
        showToast(
          becameDone
            ? `Completed "${currentItem.title.slice(0, 32)}"`
            : 'Marked task incomplete.',
          becameDone ? 'success' : 'info'
        );
      }
    },
    [activePlan, isDemoMode, setActivePlan, showToast, syncActivityForPlan]
  );

  const handleChangePriority = useCallback(
    (id: string, priority: PriorityLevel) => {
      setActivePlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          priorities: prev.priorities.map((item) =>
            item.id === id
              ? {
                  ...item,
                  priority,
                  category: categoryForPriority(priority, item.estimated_minutes),
                }
              : item
          ),
        };
      });
    },
    [setActivePlan]
  );

  const handleToggleTimelineComplete = useCallback(
    (item: TimelineItem) => {
      if (item.taskId) {
        handleToggleComplete(item.taskId);
        return;
      }
      setActivePlan((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          timeline: prev.timeline.map((slot) =>
            slot.id === item.id ? { ...slot, completed: !slot.completed } : slot
          ),
        };
      });
    },
    [handleToggleComplete, setActivePlan]
  );

  // Bidirectional Timeline edit sync back onto matching PriorityItem!
  const handleUpdateTimeline = useCallback(
    (items: TimelineItem[], editedItem?: TimelineItem) => {
      setActivePlan((prev) => {
        if (!prev) return prev;
        let nextPriorities = prev.priorities;
        if (editedItem && editedItem.taskId) {
          nextPriorities = nextPriorities.map((p) =>
            p.id === editedItem.taskId
              ? {
                  ...p,
                  title: editedItem.title,
                  estimated_minutes: editedItem.durationMinutes,
                  estimated_time: `${editedItem.durationMinutes} minutes`,
                }
              : p
          );
        }
        return {
          ...prev,
          timeline: items,
          priorities: attachScheduleToPriorities(nextPriorities, items),
        };
      });
    },
    [setActivePlan]
  );

  const handleAddTimelineSlot = useCallback(
    (slotDraft: { title: string; type: 'task' | 'break'; startTime: string; durationMinutes: number }) => {
      setActivePlan((prev) => {
        if (!prev) return prev;
        let nextPriorities = prev.priorities;
        let taskId: string | undefined;

        if (slotDraft.type === 'task') {
          taskId = `tl-task-${Date.now()}`;
          const newTask: PriorityItem = {
            id: taskId,
            title: slotDraft.title,
            reason: 'Added directly on your daily timeline.',
            priority: 'Medium',
            category: slotDraft.durationMinutes <= 20 ? 'Quick Win' : 'Must Do',
            estimated_minutes: slotDraft.durationMinutes,
            estimated_time: `${slotDraft.durationMinutes} minutes`,
            first_step: `Start "${slotDraft.title}" for 5 minutes.`,
            completed: false,
            createdAt: new Date().toISOString(),
            scheduledDate: getDateKey(),
            isCustom: true,
          };
          nextPriorities = [...nextPriorities, newTask];
        }

        const newSlot: TimelineItem = {
          id: `tl-${Date.now()}`,
          taskId,
          title: slotDraft.title,
          type: slotDraft.type,
          startTime: slotDraft.startTime,
          durationMinutes: slotDraft.durationMinutes,
          completed: false,
        };

        const nextTimeline = [...prev.timeline, newSlot].sort((a, b) =>
          a.startTime.localeCompare(b.startTime)
        );
        const nextPlan: DailyPlan = {
          ...prev,
          priorities: attachScheduleToPriorities(nextPriorities, nextTimeline),
          timeline: nextTimeline,
        };
        if (slotDraft.type === 'task') syncActivityForPlan(nextPlan, isDemoMode);
        return nextPlan;
      });
    },
    [isDemoMode, setActivePlan, syncActivityForPlan]
  );

  const handleAutoSchedule = useCallback(() => {
    setActivePlan((prev) => {
      if (!prev) return prev;
      const breakLabel =
        outputLanguage === 'te'
          ? 'చిన్న విరామం'
          : outputLanguage === 'hi'
            ? 'छोटा ब्रेक'
            : 'Short recharge break';
      const nextTimeline = buildTimelineFromTasks(prev.priorities, dayStartTime, breakLabel);
      return {
        ...prev,
        availableHours,
        dayStartTime,
        timeline: nextTimeline,
        priorities: attachScheduleToPriorities(prev.priorities, nextTimeline),
      };
    });
    showToast('Timeline rebuilt from your tasks.', 'success');
  }, [availableHours, dayStartTime, outputLanguage, setActivePlan, showToast]);

  const handleRescheduleUnfinished = useCallback(() => {
    setActivePlan((prev) => {
      if (!prev) return prev;
      const breakLabel =
        outputLanguage === 'te'
          ? 'చిన్న విరామం'
          : outputLanguage === 'hi'
            ? 'छोटा ब्रेक'
            : 'Short recharge break';
      const nextStart = roundUpToNext15Min(new Date());
      const nextTimeline = rescheduleUnfinishedTimeline(
        prev.priorities,
        prev.timeline,
        nextStart,
        breakLabel
      );
      return {
        ...prev,
        timeline: nextTimeline,
        priorities: attachScheduleToPriorities(prev.priorities, nextTimeline),
      };
    });
    showToast('Rescheduled remaining tasks from the next 15-min slot.', 'info');
  }, [outputLanguage, setActivePlan, showToast]);

  const handleChangeAvailableHours = useCallback(
    (hours: number) => {
      setAvailableHours(hours);
      setActivePlan((prev) => (prev ? { ...prev, availableHours: hours } : prev));
    },
    [setActivePlan]
  );

  const handleChangeDayStartTime = useCallback(
    (time: string) => {
      setDayStartTime(time);
      setActivePlan((prev) => (prev ? { ...prev, dayStartTime: time } : prev));
    },
    [setActivePlan]
  );

  // Task Modal Save (Add / Edit)
  const handleSaveTaskModal = useCallback(
    (draft: {
      title: string;
      reason: string;
      priority: PriorityLevel;
      category: TaskCategory;
      estimated_minutes: number;
      first_step: string;
      scheduledDate: string;
    }) => {
      const today = getDateKey();
      const isFuture = draft.scheduledDate > today;

      if (taskModalState.mode === 'edit' && taskModalState.task) {
        const targetId = taskModalState.task.id;
        const updatedTask: PriorityItem = {
          ...taskModalState.task,
          ...draft,
          estimated_time: `${draft.estimated_minutes} minutes`,
        };
        if (isFuture) {
          setActiveBacklog((b) => [
            {
              ...updatedTask,
              movedFromDate: activePlan?.date || today,
              scheduledStart: undefined,
              scheduledEnd: undefined,
            },
            ...b.filter((x) => x.id !== targetId),
          ]);
          setActivePlan((prev) => {
            if (!prev) return prev;
            const nextPriorities = prev.priorities.filter((p) => p.id !== targetId);
            const nextTimeline = prev.timeline.filter((s) => s.taskId !== targetId);
            const nextPlan: DailyPlan = { ...prev, priorities: nextPriorities, timeline: nextTimeline };
            syncActivityForPlan(nextPlan, isDemoMode);
            return nextPlan;
          });
        } else {
          setActivePlan((prev) => {
            if (!prev) return prev;
            const nextPriorities = prev.priorities.map((p) => (p.id === targetId ? updatedTask : p));
            const nextTimeline = prev.timeline.map((s) =>
              s.taskId === targetId
                ? { ...s, title: updatedTask.title, durationMinutes: updatedTask.estimated_minutes }
                : s
            );
            return {
              ...prev,
              priorities: attachScheduleToPriorities(nextPriorities, nextTimeline),
              timeline: nextTimeline,
            };
          });
        }
      } else {
        const newTask: PriorityItem = {
          id: `custom-${Date.now()}`,
          title: draft.title,
          reason: draft.reason,
          priority: draft.priority,
          category: draft.category,
          estimated_time: `${draft.estimated_minutes} minutes`,
          estimated_minutes: draft.estimated_minutes,
          first_step: draft.first_step,
          completed: false,
          createdAt: new Date().toISOString(),
          scheduledDate: draft.scheduledDate,
          isCustom: true,
        };
        if (isFuture) {
          setActiveBacklog((b) => [{ ...newTask, movedFromDate: today }, ...b]);
        } else {
          setActivePlan((prev) => {
            if (!prev) return prev;
            const nextPriorities = [...prev.priorities, newTask];
            const nextTimeline = buildTimelineFromTasks(nextPriorities, prev.dayStartTime);
            const nextPlan: DailyPlan = {
              ...prev,
              priorities: attachScheduleToPriorities(nextPriorities, nextTimeline),
              timeline: nextTimeline,
            };
            syncActivityForPlan(nextPlan, isDemoMode);
            return nextPlan;
          });
        }
      }
      setTaskModalState({ isOpen: false, mode: 'add', task: null });
    },
    [activePlan?.date, isDemoMode, setActiveBacklog, setActivePlan, syncActivityForPlan, taskModalState]
  );

  const handleMoveToTomorrow = useCallback(
    (item: PriorityItem) => {
      const tomorrow = getTomorrowKey();
      setActiveBacklog((prev) => [
        { ...item, scheduledDate: tomorrow, movedFromDate: getDateKey(), scheduledStart: undefined, scheduledEnd: undefined },
        ...prev.filter((b) => b.id !== item.id),
      ]);
      setActivePlan((prev) => {
        if (!prev) return prev;
        const nextPriorities = prev.priorities.filter((p) => p.id !== item.id);
        const nextTimeline = prev.timeline.filter((s) => s.taskId !== item.id);
        const nextPlan: DailyPlan = {
          ...prev,
          priorities: nextPriorities,
          timeline: nextTimeline,
        };
        syncActivityForPlan(nextPlan, isDemoMode);
        return nextPlan;
      });
      showToast(`Moved "${item.title.slice(0, 28)}" to tomorrow.`, 'info');
    },
    [isDemoMode, setActiveBacklog, setActivePlan, showToast, syncActivityForPlan]
  );

  const handleRestoreBacklogTask = useCallback(
    (task: BacklogTask) => {
      setActiveBacklog((prev) => prev.filter((b) => b.id !== task.id));
      const { movedFromDate: _moved, ...restored } = task;
      const todayTask: PriorityItem = { ...restored, scheduledDate: getDateKey() };
      setActivePlan((prev) => {
        if (!prev) return prev;
        const nextPriorities = [...prev.priorities, todayTask];
        const nextTimeline = buildTimelineFromTasks(nextPriorities, prev.dayStartTime);
        const nextPlan: DailyPlan = {
          ...prev,
          priorities: attachScheduleToPriorities(nextPriorities, nextTimeline),
          timeline: nextTimeline,
        };
        syncActivityForPlan(nextPlan, isDemoMode);
        return nextPlan;
      });
    },
    [isDemoMode, setActiveBacklog, setActivePlan, syncActivityForPlan]
  );

  const handleMoveTaskOrder = useCallback(
    (index: number, direction: -1 | 1) => {
      setActivePlan((prev) => {
        if (!prev) return prev;
        const target = index + direction;
        if (target < 0 || target >= prev.priorities.length) return prev;
        const next = [...prev.priorities];
        const temp = next[index];
        next[index] = next[target];
        next[target] = temp;
        return { ...prev, priorities: next };
      });
    },
    [setActivePlan]
  );

  // Talk to Your Day AI Coach (no silent fake fallback in real mode!)
  const handleSendChatQuestion = useCallback(
    async (question: string) => {
      if (!activePlan || isChatSending) return;
      setChatError(null);

      if (!isDemoMode && !config.apiKey.trim()) {
        setChatError('Add your Sarvam API key in Settings to chat live about your real plan.');
        return;
      }

      const userMsg: ChatMessage = {
        id: `chat-u-${Date.now()}`,
        role: 'user',
        content: question,
        createdAt: new Date().toISOString(),
        isDemo: isDemoMode,
      };
      setActiveChat((prev) => [...prev, userMsg]);
      setIsChatSending(true);

      try {
        if (isDemoMode) {
          await new Promise((resolve) => window.setTimeout(resolve, 350));
          const demoReply = createDemoCoachReply(question, activePlan);
          setActiveChat((prev) => [
            ...prev,
            {
              id: `chat-a-${Date.now()}`,
              role: 'assistant',
              content: demoReply.content,
              suggestedAction: demoReply.suggestedAction,
              createdAt: new Date().toISOString(),
              isDemo: true,
            },
          ]);
        } else {
          const reply = await askDayCoachWithSarvam(
            question,
            activePlan,
            activeChat,
            config,
            outputLanguage
          );
          setActiveChat((prev) => [
            ...prev,
            {
              id: `chat-a-${Date.now()}`,
              role: 'assistant',
              content: reply.content,
              suggestedAction: reply.suggestedAction,
              createdAt: new Date().toISOString(),
              isDemo: false,
            },
          ]);
        }
      } catch (err) {
        setChatError(
          err instanceof SarvamApiError
            ? err.appError.message
            : 'Could not reach Sarvam AI for this follow-up question.'
        );
      } finally {
        setIsChatSending(false);
      }
    },
    [activeChat, activePlan, config, isChatSending, isDemoMode, outputLanguage, setActiveChat]
  );

  // Apply / Reject validated AI Chat suggested actions
  const handleApplySuggestedAction = useCallback(
    (messageId: string, action: SuggestedAction) => {
      if (!activePlan) return;
      if (action.type === 'move_to_tomorrow' && action.taskId) {
        const target = activePlan.priorities.find((p) => p.id === action.taskId);
        if (target) handleMoveToTomorrow(target);
      } else if (action.type === 'change_priority' && action.taskId && action.newPriority) {
        handleChangePriority(action.taskId, action.newPriority);
      } else if (action.type === 'reschedule_unfinished') {
        handleRescheduleUnfinished();
      }

      setActiveChat((prev) =>
        prev.map((m) =>
          m.id === messageId && m.suggestedAction
            ? { ...m, suggestedAction: { ...m.suggestedAction, status: 'applied' } }
            : m
        )
      );
    },
    [activePlan, handleChangePriority, handleMoveToTomorrow, handleRescheduleUnfinished, setActiveChat]
  );

  const handleRejectSuggestedAction = useCallback(
    (messageId: string) => {
      setActiveChat((prev) =>
        prev.map((m) =>
          m.id === messageId && m.suggestedAction
            ? { ...m, suggestedAction: { ...m.suggestedAction, status: 'rejected' } }
            : m
        )
      );
    },
    [setActiveChat]
  );

  const handleOpenFocusForTask = useCallback((taskId?: string) => {
    setSelectedFocusTaskId(taskId || null);
    setActiveSection('focus');
    setFocusFullscreenOpen(true);
  }, []);

  const handleSaveSettings = useCallback(
    (nextConfig: SarvamConfig, nextLanguage: LanguageCode, nextTimerMinutes: number) => {
      saveSarvamApiKey(nextConfig.apiKey);
      saveSarvamModel(nextConfig.model);
      saveSarvamEndpoint(nextConfig.endpoint);
      saveSarvamSttModel(nextConfig.sttModel);
      setConfig(nextConfig);
      setOutputLanguage(nextLanguage);
      setDefaultTimerMinutes(nextTimerMinutes);
      if (timer.status === 'idle') {
        setTimer({
          ...IDLE_TIMER,
          plannedMinutes: nextTimerMinutes,
          totalSeconds: nextTimerMinutes * 60,
          remainingSeconds: nextTimerMinutes * 60,
        });
      }
      setError((prev) =>
        prev?.code === 'MISSING_KEY' || prev?.code === 'INVALID_KEY' ? null : prev
      );
      showToast('Settings saved locally.', 'success');
    },
    [showToast, timer.status]
  );

  const handleRemoveKey = useCallback(() => {
    removeSarvamApiKey();
    setConfig((prev) => ({ ...prev, apiKey: '' }));
    showToast('Saved API key removed.', 'warning');
  }, [showToast]);

  const handleConfirmAction = useCallback(() => {
    if (!confirmState) return;
    if (confirmState.type === 'clear-thoughts') {
      if (speech.isRecording || speech.isStarting) speech.stopRecording();
      if (audioRecorder.isRecording) audioRecorder.cancel();
      setThoughts('');
      setError(null);
    } else if (confirmState.type === 'new-day') {
      if (speech.isRecording || speech.isStarting) speech.stopRecording();
      if (audioRecorder.isRecording) audioRecorder.cancel();
      if (isDemoMode) {
        setDemoPlan(null);
        setDemoChat([]);
        setIsDemoMode(false);
      } else {
        setRealPlan(null);
        setRealChat([]);
        setThoughts('');
      }
      setError(null);
      setTodayView('capture');
      setActiveSection('today');
    } else if (confirmState.type === 'delete-task' && confirmState.task) {
      const id = confirmState.task.id;
      setActivePlan((prev) => {
        if (!prev) return prev;
        const nextPlan: DailyPlan = {
          ...prev,
          priorities: prev.priorities.filter((p) => p.id !== id),
          timeline: prev.timeline.filter((s) => s.taskId !== id),
        };
        syncActivityForPlan(nextPlan, isDemoMode);
        return nextPlan;
      });
    } else if (confirmState.type === 'reset-all') {
      if (speech.isRecording || speech.isStarting) speech.stopRecording();
      if (audioRecorder.isRecording) audioRecorder.cancel();
      resetAllApplicationData();
      setRealPlan(null);
      setRealChat([]);
      setRealBacklog([]);
      setRealSessions([]);
      setRealActivity([]);
      setThoughts('');
      setAvailableHours(4);
      setDayStartTime('09:00');
      setDefaultTimerMinutes(25);
      setIsDemoMode(false);
      setTimer({ ...IDLE_TIMER });
      setFocusFullscreenOpen(false);
      setIsSettingsOpen(false);
      setTodayView('capture');
      setActiveSection('today');
    }
    setConfirmState(null);
  }, [audioRecorder, confirmState, isDemoMode, setActivePlan, speech, syncActivityForPlan]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key === ',') {
        event.preventDefault();
        setIsSettingsOpen(true);
      } else if (
        mod &&
        event.key === 'Enter' &&
        activeSection === 'today' &&
        todayView === 'capture' &&
        !isSettingsOpen &&
        !confirmState &&
        !taskModalState.isOpen
      ) {
        if (thoughts.trim() && !processingRef.current) {
          event.preventDefault();
          handleOrganize();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSection, confirmState, handleOrganize, isSettingsOpen, taskModalState.isOpen, thoughts, todayView]);

  const pendingTaskCount = activePlan?.priorities.filter((p) => !p.completed).length || 0;
  const isTimerActive = timer.status === 'running' || timer.status === 'paused';

  return (
    <div className="fv-ambient-bg flex min-h-screen bg-[#060910] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          if (sec === 'today' && activePlan) setTodayView('results');
        }}
        isConnected={isConnected}
        isDemoMode={isDemoMode}
        onExitDemoMode={handleExitDemoMode}
        outputLanguage={outputLanguage}
        onChangeLanguage={setOutputLanguage}
        onOpenSettings={() => setIsSettingsOpen(true)}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        pendingTaskCount={pendingTaskCount}
        timer={timer}
        onOpenFocusFullscreen={() => {
          setActiveSection('focus');
          setFocusFullscreenOpen(true);
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-white/[0.06] bg-[#060910]/80 px-5 backdrop-blur-xl sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/[0.06] hover:text-white lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="font-display text-sm font-semibold text-white whitespace-nowrap">
                {SECTION_TITLES[activeSection]}
              </span>
              <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden items-center gap-1.5 font-mono text-xs text-slate-400 tabular-nums sm:inline-flex">
                <Calendar className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                {formattedDate}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {isDemoMode && (
              <button
                type="button"
                onClick={handleExitDemoMode}
                className="hidden items-center gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 sm:inline-flex"
              >
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>DEMO DATA</span>
                <LogOut className="ml-1 h-3 w-3 opacity-80" aria-hidden="true" />
              </button>
            )}

            {isTimerActive ? (
              <button
                type="button"
                onClick={() => {
                  setActiveSection('focus');
                  setFocusFullscreenOpen(true);
                }}
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#5B6CFA] px-3.5 font-mono text-xs font-semibold text-white tabular-nums whitespace-nowrap hover:brightness-110"
              >
                <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formatTimerSeconds(timer.remainingSeconds)}</span>
              </button>
            ) : (
              activePlan && (
                <button
                  type="button"
                  onClick={() => {
                    const firstOpen = activePlan.priorities.find((p) => !p.completed);
                    handleOpenFocusForTask(firstOpen?.id);
                  }}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-3.5 text-xs font-semibold text-white whitespace-nowrap shadow-[0_8px_22px_-8px_rgba(99,102,241,0.65)] hover:brightness-110"
              >
                <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Start Focus</span>
              </button>
              )
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-8 pb-16 sm:px-8 sm:pt-10">
          {activeSection === 'today' && (
            <>
              <div className="mb-8">
                <h1 className="max-w-3xl text-[clamp(1.75rem,3.6vw,2.6rem)] leading-[1.15] font-semibold tracking-tight text-white">
                  {todayView === 'capture'
                    ? "Your mind is full. Let's make today simpler."
                    : "Don't just organize your thoughts. Turn them into action."}
                </h1>
                <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-slate-400">
                  {todayView === 'capture'
                    ? "Speak freely or dump everything on your mind. We'll turn the chaos into clarity."
                    : 'All tasks, timeline blocks, focus sessions, and insights stay synced automatically.'}
                </p>
              </div>

              {isProcessing ? (
                <LoadingState onCancel={() => abortControllerRef.current?.abort()} />
              ) : todayView === 'results' && activePlan ? (
                <PriorityDashboard
                  plan={activePlan}
                  isDemoMode={isDemoMode}
                  backlogTasks={activeBacklog}
                  chatMessages={activeChat}
                  outputLanguage={outputLanguage}
                  isConnected={isConnected}
                  isChatSending={isChatSending}
                  chatError={chatError}
                  onToggleComplete={handleToggleComplete}
                  onChangePriority={handleChangePriority}
                  onStartFocus={(id) => handleOpenFocusForTask(id)}
                  onAddTask={() => setTaskModalState({ isOpen: true, mode: 'add', task: null })}
                  onEditTask={(task) => setTaskModalState({ isOpen: true, mode: 'edit', task })}
                  onMoveToTomorrow={handleMoveToTomorrow}
                  onRestoreBacklogTask={handleRestoreBacklogTask}
                  onDeleteBacklogTask={(task) =>
                    setActiveBacklog((prev) => prev.filter((b) => b.id !== task.id))
                  }
                  onRequestDeleteTask={(task) => setConfirmState({ type: 'delete-task', task })}
                  onMoveTaskOrder={handleMoveTaskOrder}
                  onRescheduleUnfinished={handleRescheduleUnfinished}
                  onRegenerate={handleRegenerate}
                  onEditThoughts={() => {
                    if (activePlan && !thoughts.trim()) setThoughts(activePlan.originalThoughts);
                    setError(null);
                    setTodayView('capture');
                  }}
                  onRequestNewDay={() => setConfirmState({ type: 'new-day' })}
                  onOpenTimeline={() => setActiveSection('timeline')}
                  onOpenInsights={() => setActiveSection('insights')}
                  onOpenFocus={() => setActiveSection('focus')}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  onSendChatQuestion={handleSendChatQuestion}
                  onApplySuggestedAction={handleApplySuggestedAction}
                  onRejectSuggestedAction={handleRejectSuggestedAction}
                  onClearChat={() => setActiveChat(() => [])}
                  isProcessing={isProcessing}
                />
              ) : (
                <ThoughtCapture
                  thoughts={thoughts}
                  onThoughtsChange={setThoughts}
                  outputLanguage={outputLanguage}
                  onChangeLanguage={setOutputLanguage}
                  availableHours={availableHours}
                  onChangeAvailableHours={handleChangeAvailableHours}
                  dayStartTime={dayStartTime}
                  onChangeDayStartTime={handleChangeDayStartTime}
                  onOrganize={() => handleOrganize()}
                  onTryDemo={handleEnterDemoMode}
                  onOpenSettings={() => setIsSettingsOpen(true)}
                  onRequestClear={() => setConfirmState({ type: 'clear-thoughts' })}
                  isProcessing={isProcessing}
                  isConnected={isConnected}
                  speech={speech}
                  audioRecorder={audioRecorder}
                  onToggleSarvamVoice={handleToggleSarvamVoice}
                  error={error}
                  onDismissError={() => setError(null)}
                  onErrorAction={(actionType) => {
                    if (actionType === 'open_settings') setIsSettingsOpen(true);
                    else if (actionType === 'try_demo') handleEnterDemoMode();
                    else if (actionType === 'retry') handleOrganize();
                  }}
                  hasExistingPlan={Boolean(activePlan)}
                  onViewExistingPlan={() => setTodayView('results')}
                />
              )}
            </>
          )}

          {activeSection === 'timeline' && (
            <TimelineView
              plan={activePlan}
              isDemoMode={isDemoMode}
              availableHours={availableHours}
              dayStartTime={dayStartTime}
              onChangeAvailableHours={handleChangeAvailableHours}
              onChangeDayStartTime={handleChangeDayStartTime}
              onUpdateTimeline={handleUpdateTimeline}
              onAddSlot={handleAddTimelineSlot}
              onToggleTimelineComplete={handleToggleTimelineComplete}
              onAutoSchedule={handleAutoSchedule}
              onRescheduleUnfinished={handleRescheduleUnfinished}
              onStartFocusForTask={(taskId) => handleOpenFocusForTask(taskId)}
              onGoToToday={() => setActiveSection('today')}
              onTryDemo={handleEnterDemoMode}
            />
          )}

          {activeSection === 'focus' && (
            <FocusMode
              plan={activePlan}
              isDemoMode={isDemoMode}
              defaultTimerMinutes={defaultTimerMinutes}
              selectedTaskId={selectedFocusTaskId}
              onSelectTaskId={setSelectedFocusTaskId}
              focusSessions={activeSessions}
              timer={timer}
              onStartTimer={handleStartTimer}
              onPauseTimer={handlePauseTimer}
              onResumeTimer={handleResumeTimer}
              onEndTimer={handleEndTimer}
              onResetTimer={handleResetTimer}
              onToggleMarkDoneOnFinish={(checked) =>
                setTimer((prev) => ({ ...prev, markTaskDoneOnFinish: checked }))
              }
              onGoToToday={() => setActiveSection('today')}
              onTryDemo={handleEnterDemoMode}
              fullscreenOpen={focusFullscreenOpen}
              onOpenFullscreen={() => setFocusFullscreenOpen(true)}
              onCloseFullscreen={() => setFocusFullscreenOpen(false)}
            />
          )}

          {activeSection === 'insights' && (
            <InsightsView
              isDemoMode={isDemoMode}
              onEnterDemo={handleEnterDemoMode}
              onExitDemo={handleExitDemoMode}
              realSessions={realSessions}
              realActivity={realActivity}
              demoSessions={demoSessions}
              demoActivity={demoActivity}
              currentPlan={activePlan}
              onGoToToday={() => setActiveSection('today')}
            />
          )}
        </main>

        <footer className="border-t border-white/[0.06] py-5">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-2 px-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-8">
            <span>FocusVoice · Don&apos;t just organize your thoughts. Turn them into action.</span>
            <div className="flex items-center gap-3">
              <span>Sarvam Year-End Hackathon</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                className="text-slate-400 hover:text-white"
              >
                Settings
              </button>
            </div>
          </div>
        </footer>
      </div>

      <SettingsModal
        isOpen={isSettingsOpen}
        config={config}
        outputLanguage={outputLanguage}
        defaultTimerMinutes={defaultTimerMinutes}
        onSave={handleSaveSettings}
        onRemoveKey={handleRemoveKey}
        onRequestResetData={() => {
          setIsSettingsOpen(false);
          setConfirmState({ type: 'reset-all' });
        }}
        onClose={() => setIsSettingsOpen(false)}
      />

      <TaskModal
        isOpen={taskModalState.isOpen}
        mode={taskModalState.mode}
        initialTask={taskModalState.task}
        onSave={handleSaveTaskModal}
        onClose={() => setTaskModalState({ isOpen: false, mode: 'add', task: null })}
      />

      <ConfirmDialog
        isOpen={confirmState !== null}
        title={
          confirmState?.type === 'reset-all'
            ? 'Reset all application data?'
            : confirmState?.type === 'new-day'
              ? 'Start a new day?'
              : confirmState?.type === 'delete-task'
                ? 'Delete this task?'
                : 'Clear your thoughts?'
        }
        description={
          confirmState?.type === 'reset-all'
            ? 'This permanently clears all saved tasks, timeline entries, chat history, focus sessions, and activity insights from this browser. Your API key will stay saved unless you remove it separately.'
            : confirmState?.type === 'new-day'
              ? isDemoMode
                ? 'Exit the sample demo plan and return to your workspace?'
                : 'This removes your current daily plan, chat history, and draft thoughts so you can start fresh. Your saved Insights history stays safe.'
              : confirmState?.type === 'delete-task'
                ? `Remove "${confirmState.task?.title || 'this task'}" from today's priorities and timeline?`
                : 'This removes all text inside the thought capture box. You cannot undo this.'
        }
        confirmLabel={
          confirmState?.type === 'reset-all'
            ? 'Reset everything'
            : confirmState?.type === 'new-day'
              ? 'Start fresh'
              : confirmState?.type === 'delete-task'
                ? 'Delete task'
                : 'Clear all'
        }
        destructive
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
