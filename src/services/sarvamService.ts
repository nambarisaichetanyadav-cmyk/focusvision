import {
  buildSystemPrompt,
  DEFAULT_SARVAM_ENDPOINT,
  DEFAULT_SARVAM_MODEL,
  DEFAULT_SARVAM_STT_ENDPOINT,
  DEFAULT_SARVAM_STT_MODEL,
  getLanguageOption,
} from '../constants';
import {
  AppError,
  ChatMessage,
  DailyPlan,
  LanguageCode,
  PriorityItem,
  PriorityLevel,
  SarvamConfig,
  SuggestedAction,
  TaskCategory,
  TimelineItem,
} from '../types';
import {
  attachScheduleToPriorities,
  buildTimelineFromTasks,
  getDateKey,
  parseDurationMinutes,
  parseTimeToMinutes,
} from '../utils/timeline';

export class SarvamApiError extends Error {
  public readonly appError: AppError;

  constructor(appError: AppError) {
    super(appError.message);
    this.name = 'SarvamApiError';
    this.appError = appError;
  }
}

function normalizePriorityLevel(value: unknown): PriorityLevel {
  if (typeof value !== 'string') return 'Medium';
  const lower = value.trim().toLowerCase();
  if (lower.startsWith('high') || lower.includes('urgent') || lower.includes('critical')) {
    return 'High';
  }
  if (lower.startsWith('low') || lower.includes('optional') || lower.includes('wait')) {
    return 'Low';
  }
  return 'Medium';
}

function normalizeCategory(
  value: unknown,
  priority: PriorityLevel,
  estimatedMinutes: number
): TaskCategory {
  if (typeof value === 'string') {
    const lower = value.trim().toLowerCase();
    if (lower.includes('must')) return 'Must Do';
    if (lower.includes('quick')) return 'Quick Win';
    if (lower.includes('wait') || lower.includes('later')) return 'Can Wait';
  }
  if (estimatedMinutes <= 20) return 'Quick Win';
  if (priority === 'High') return 'Must Do';
  return 'Can Wait';
}

function extractJsonText(rawContent: string): string {
  let cleaned = rawContent.trim();
  cleaned = cleaned.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

function normalizeTimeHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const h = Math.max(0, Math.min(23, parseInt(match24[1], 10)));
    const m = Math.max(0, Math.min(59, parseInt(match24[2], 10)));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (match12) {
    let h = parseInt(match12[1], 10) % 12;
    if (match12[3].toLowerCase() === 'pm') h += 12;
    const m = Math.max(0, Math.min(59, parseInt(match12[2], 10)));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return fallback;
}

export interface OrganizeOptions {
  availableHours: number;
  dayStartTime: string;
  inputLanguage: LanguageCode;
  outputLanguage: LanguageCode;
}

function validateAndNormalizePlan(
  parsed: unknown,
  originalThoughts: string,
  modelUsed: string,
  options: OrganizeOptions
): DailyPlan {
  if (!parsed || typeof parsed !== 'object') {
    throw new SarvamApiError({
      code: 'MALFORMED_RESPONSE',
      title: 'Could not read the AI response',
      message:
        'Sarvam AI returned an unexpected format instead of a structured plan. Try organizing again or switch models in Settings.',
      actionLabel: 'Try again',
      actionType: 'retry',
    });
  }

  const candidate = parsed as Record<string, unknown>;
  const rawSummary =
    typeof candidate.daily_summary === 'string' ? candidate.daily_summary.trim() : '';
  const rawWarning =
    typeof candidate.workload_warning === 'string' ? candidate.workload_warning.trim() : '';
  const rawPriorities = Array.isArray(candidate.priorities) ? candidate.priorities : null;

  if (!rawPriorities || rawPriorities.length === 0) {
    throw new SarvamApiError({
      code: 'MALFORMED_RESPONSE',
      title: 'No clear tasks were found',
      message:
        'Try adding a bit more detail about what you need to finish today so FocusVoice can pick out concrete priorities.',
      actionLabel: 'Try Demo Mode',
      actionType: 'try_demo',
    });
  }

  const today = getDateKey();
  const nowIso = new Date().toISOString();
  const validPriorities: PriorityItem[] = rawPriorities
    .slice(0, 3)
    .map((item, idx): PriorityItem | null => {
      if (!item || typeof item !== 'object') return null;
      const entry = item as Record<string, unknown>;
      const title = typeof entry.title === 'string' ? entry.title.trim() : '';
      const reason = typeof entry.reason === 'string' ? entry.reason.trim() : '';
      const rawMinutes = entry.estimated_minutes;
      const estimatedTimeRaw =
        typeof entry.estimated_time === 'string' ? entry.estimated_time.trim() : '';
      const estimatedMinutes = parseDurationMinutes(
        typeof rawMinutes === 'number' ? rawMinutes : estimatedTimeRaw || 30
      );
      const priority = normalizePriorityLevel(entry.priority);
      const category = normalizeCategory(entry.category, priority, estimatedMinutes);
      const firstStep = typeof entry.first_step === 'string' ? entry.first_step.trim() : '';
      const dependencyNote =
        typeof entry.dependency_note === 'string' ? entry.dependency_note.trim() : '';

      if (!title || !firstStep) return null;

      return {
        id: `sarvam-${Date.now()}-${idx}`,
        title,
        reason: reason || 'Focus on this step to move your day forward.',
        priority,
        category,
        estimated_time: estimatedTimeRaw || `${estimatedMinutes} minutes`,
        estimated_minutes: estimatedMinutes,
        first_step: firstStep,
        dependency_note: dependencyNote || undefined,
        completed: false,
        createdAt: nowIso,
        scheduledDate: today,
      };
    })
    .filter((item): item is PriorityItem => item !== null);

  if (validPriorities.length === 0) {
    throw new SarvamApiError({
      code: 'MALFORMED_RESPONSE',
      title: 'Incomplete priority plan returned',
      message:
        'The response was missing task titles or starting steps. Please try again in a moment.',
      actionLabel: 'Try again',
      actionType: 'retry',
    });
  }

  // Normalize AI timeline or build a clean schedule from priorities
  let timeline: TimelineItem[] = [];
  if (Array.isArray(candidate.timeline) && candidate.timeline.length > 0) {
    timeline = candidate.timeline
      .map((slot, idx): TimelineItem | null => {
        if (!slot || typeof slot !== 'object') return null;
        const entry = slot as Record<string, unknown>;
        const title = typeof entry.title === 'string' ? entry.title.trim() : '';
        if (!title) return null;
        const type: 'task' | 'break' =
          typeof entry.type === 'string' && entry.type.toLowerCase().includes('break')
            ? 'break'
            : 'task';
        const matchedTask =
          type === 'task'
            ? validPriorities.find(
                (p) =>
                  p.title.toLowerCase() === title.toLowerCase() ||
                  p.title.toLowerCase().includes(title.toLowerCase()) ||
                  title.toLowerCase().includes(p.title.toLowerCase())
              )
            : undefined;
        return {
          id: `tl-${Date.now()}-${idx}`,
          taskId: matchedTask?.id,
          title,
          type,
          startTime: normalizeTimeHHMM(entry.startTime, options.dayStartTime),
          durationMinutes: parseDurationMinutes(
            typeof entry.durationMinutes === 'number'
              ? entry.durationMinutes
              : matchedTask?.estimated_minutes || (type === 'break' ? 15 : 30)
          ),
          completed: false,
        };
      })
      .filter((item): item is TimelineItem => item !== null)
      .sort((a, b) => parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime));
  }

  if (timeline.length === 0) {
    const breakLabel =
      options.outputLanguage === 'te'
        ? 'చిన్న విరామం'
        : options.outputLanguage === 'hi'
          ? 'छोटा ब्रेक'
          : 'Short recharge break';
    timeline = buildTimelineFromTasks(validPriorities, options.dayStartTime, breakLabel);
  }

  const syncedPriorities = attachScheduleToPriorities(validPriorities, timeline);

  return {
    id: `plan-${Date.now()}`,
    date: today,
    daily_summary:
      rawSummary ||
      `Here are the top ${syncedPriorities.length} ${syncedPriorities.length === 1 ? 'priority' : 'priorities'} pulled from your thoughts for today.`,
    workload_warning: rawWarning || undefined,
    availableHours: options.availableHours,
    dayStartTime: options.dayStartTime,
    inputLanguage: options.inputLanguage,
    outputLanguage: options.outputLanguage,
    priorities: syncedPriorities,
    timeline,
    source: 'sarvam',
    modelUsed,
    generatedAt: nowIso,
    originalThoughts,
  };
}

function buildErrorForStatus(status: number, bodyText: string): SarvamApiError {
  const lower = bodyText.toLowerCase();

  if (status === 401 || status === 403) {
    return new SarvamApiError({
      code: 'INVALID_KEY',
      title: 'Your Sarvam API key was rejected',
      message:
        'Please verify your key in Settings and make sure it has access to Chat Completions. You can also explore with Demo Mode.',
      actionLabel: 'Open Settings',
      actionType: 'open_settings',
    });
  }

  if (status === 429) {
    return new SarvamApiError({
      code: 'RATE_LIMIT',
      title: 'Rate limit reached',
      message:
        'Too many requests were sent to Sarvam AI in a short window. Wait a few seconds and try again.',
      actionLabel: 'Try again',
      actionType: 'retry',
    });
  }

  if (status === 400 || status === 404 || status === 422) {
    const looksLikeModelIssue = lower.includes('model') || status === 404;
    return new SarvamApiError({
      code: 'MODEL_ERROR',
      title: looksLikeModelIssue
        ? 'Model not supported on this endpoint'
        : 'Request rejected by Sarvam AI',
      message: looksLikeModelIssue
        ? 'Check the model ID in Settings (for example, sarvam-105b or sarvam-105b-conversations) and verify your endpoint URL.'
        : 'Sarvam AI could not process this request format. Try switching models in Settings or retrying.',
      actionLabel: 'Open Settings',
      actionType: 'open_settings',
    });
  }

  return new SarvamApiError({
    code: 'SERVER_ERROR',
    title: 'Sarvam AI is temporarily unavailable',
    message:
      'The service returned an unexpected error. Please try again in a moment, or switch to Demo Mode while you wait.',
    actionLabel: 'Try Demo Mode',
    actionType: 'try_demo',
  });
}

function validateEndpointUrl(endpoint: string): string {
  const cleaned = endpoint.trim() || DEFAULT_SARVAM_ENDPOINT;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('Unsupported protocol');
    }
    return parsed.toString();
  } catch {
    throw new SarvamApiError({
      code: 'MODEL_ERROR',
      title: 'Invalid API endpoint URL',
      message:
        'Please check the endpoint URL in Settings. The default is https://api.sarvam.ai/v1/chat/completions.',
      actionLabel: 'Open Settings',
      actionType: 'open_settings',
    });
  }
}

export async function organizeThoughtsWithSarvam(
  thoughts: string,
  config: SarvamConfig,
  options: OrganizeOptions,
  externalSignal?: AbortSignal
): Promise<DailyPlan> {
  const trimmedThoughts = thoughts.trim();
  if (!trimmedThoughts) {
    throw new SarvamApiError({
      code: 'EMPTY_INPUT',
      title: 'Share a thought first',
      message: 'Type or speak what is on your mind so FocusVoice can organize your day.',
    });
  }

  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new SarvamApiError({
      code: 'MISSING_KEY',
      title: "Your AI workspace isn't connected yet.",
      message: 'Add your Sarvam API key in Settings to unlock intelligent task prioritization.',
      actionLabel: 'Connect Sarvam AI',
      actionType: 'open_settings',
    });
  }

  const endpoint = validateEndpointUrl(config.endpoint);
  const model = config.model.trim() || DEFAULT_SARVAM_MODEL;
  const systemPrompt = buildSystemPrompt(
    options.outputLanguage,
    options.availableHours,
    options.dayStartTime
  );

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort('timeout'), 45000);
  const handleExternalAbort = () => controller.abort('cancelled');
  externalSignal?.addEventListener('abort', handleExternalAbort);

  const makeRequest = async (includeResponseFormat: boolean) => {
    const payload: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Available focus time today: ${options.availableHours} hours starting around ${options.dayStartTime}.\n\nHere are my unorganized thoughts:\n${trimmedThoughts}`,
        },
      ],
      temperature: 0.4,
      max_tokens: 2400,
    };

    if (includeResponseFormat) {
      payload.response_format = { type: 'json_object' };
    }

    return fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  };

  try {
    let response = await makeRequest(true);
    if (response.status === 400) {
      const errorText = await response.clone().text().catch(() => '');
      if (errorText.toLowerCase().includes('response_format')) {
        response = await makeRequest(false);
      } else {
        throw buildErrorForStatus(response.status, errorText);
      }
    }

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw buildErrorForStatus(response.status, errorText);
    }

    const data = (await response.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    } | null;

    const rawContent = data?.choices?.[0]?.message?.content;
    if (!rawContent || typeof rawContent !== 'string') {
      throw new SarvamApiError({
        code: 'MALFORMED_RESPONSE',
        title: 'Empty response from Sarvam AI',
        message:
          'The model finished without returning a priority plan. Please try again or pick another model in Settings.',
        actionLabel: 'Try again',
        actionType: 'retry',
      });
    }

    const jsonText = extractJsonText(rawContent);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      throw new SarvamApiError({
        code: 'MALFORMED_RESPONSE',
        title: 'Could not parse the generated plan',
        message:
          'Sarvam AI returned text that was not valid JSON. Try organizing again — or switch to sarvam-105b in Settings.',
        actionLabel: 'Try again',
        actionType: 'retry',
      });
    }

    return validateAndNormalizePlan(parsedJson, trimmedThoughts, model, options);
  } catch (err) {
    if (err instanceof SarvamApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (controller.signal.reason === 'timeout') {
        throw new SarvamApiError({
          code: 'TIMEOUT',
          title: 'The request took too long',
          message:
            'Sarvam AI did not respond within 45 seconds. Try again or switch to sarvam-105b-conversations in Settings.',
          actionLabel: 'Try again',
          actionType: 'retry',
        });
      }
      throw new SarvamApiError({
        code: 'NETWORK_ERROR',
        title: 'Request cancelled',
        message: 'The organization request was cancelled before it finished.',
      });
    }

    throw new SarvamApiError({
      code: 'NETWORK_ERROR',
      title: 'Could not reach Sarvam AI from the browser',
      message:
        'Check your internet connection and verify the endpoint. Direct browser requests can also be blocked by CORS policy — in production, route requests through a backend proxy. You can explore FocusVoice right now in Demo Mode.',
      actionLabel: 'Try Demo Mode',
      actionType: 'try_demo',
    });
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', handleExternalAbort);
  }
}

export async function askDayCoachWithSarvam(
  question: string,
  plan: DailyPlan,
  history: ChatMessage[],
  config: SarvamConfig,
  outputLanguage: LanguageCode
): Promise<{ content: string; suggestedAction?: SuggestedAction }> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new SarvamApiError({
      code: 'MISSING_KEY',
      title: 'Connect Sarvam AI to chat live',
      message: 'Add your Sarvam API key in Settings to ask live follow-up questions.',
      actionLabel: 'Open Settings',
      actionType: 'open_settings',
    });
  }

  const endpoint = validateEndpointUrl(config.endpoint);
  const model = config.model.trim() || DEFAULT_SARVAM_MODEL;
  const langName =
    outputLanguage === 'te' ? 'Telugu' : outputLanguage === 'hi' ? 'Hindi' : 'English';

  const planContext = JSON.stringify({
    daily_summary: plan.daily_summary,
    available_hours: plan.availableHours,
    day_start_time: plan.dayStartTime,
    priorities: plan.priorities.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      priority: p.priority,
      estimated_minutes: p.estimated_minutes,
      completed: p.completed,
      first_step: p.first_step,
      reason: p.reason,
      dependency_note: p.dependency_note,
    })),
    timeline: plan.timeline.map((t) => ({
      taskId: t.taskId,
      title: t.title,
      type: t.type,
      startTime: t.startTime,
      durationMinutes: t.durationMinutes,
      completed: t.completed,
    })),
  });

  const recentHistory = history.slice(-6).map((msg) => ({
    role: msg.role,
    content: msg.content,
  }));

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: 'system',
            content: `You are FocusVoice, a calm, practical personal productivity coach. Answer concisely (2-4 sentences) grounded strictly in today's plan below. Never invent deadlines. Respond with human-facing text in ${langName}.

If the user clearly wants to adjust their plan (defer a task, change priority, or reschedule unfinished tasks), optionally include a "suggested_action" object. Return JSON ONLY:
{
  "reply": "Your helpful answer in ${langName}",
  "suggested_action": null
}
Allowed suggested_action shapes:
- {"type":"move_to_tomorrow","taskId":"<existing id>","label":"short label","description":"short reason"}
- {"type":"change_priority","taskId":"<existing id>","newPriority":"High|Medium|Low","label":"short label","description":"short reason"}
- {"type":"reschedule_unfinished","label":"short label","description":"short reason"}

Current Plan Context:
${planContext}`,
          },
          ...recentHistory,
          { role: 'user', content: question },
        ],
        temperature: 0.4,
        max_tokens: 700,
      }),
    });
  } catch {
    throw new SarvamApiError({
      code: 'NETWORK_ERROR',
      title: 'Could not reach Sarvam AI',
      message:
        'Check your connection or endpoint URL. Direct browser requests can also be blocked by CORS policy.',
      actionLabel: 'Open Settings',
      actionType: 'open_settings',
    });
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw buildErrorForStatus(response.status, errorText);
  }

  const data = (await response.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: string | null } }>;
  } | null;

  const raw = data?.choices?.[0]?.message?.content?.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!raw) {
    throw new SarvamApiError({
      code: 'MALFORMED_RESPONSE',
      title: 'Empty reply received',
      message: 'Please ask your question again.',
    });
  }

  // Parse structured JSON if returned; otherwise display clean plain-text reply
  try {
    const parsed = JSON.parse(extractJsonText(raw)) as {
      reply?: unknown;
      suggested_action?: Record<string, unknown> | null;
    };
    const replyText = typeof parsed.reply === 'string' && parsed.reply.trim() ? parsed.reply.trim() : raw;
    let suggestedAction: SuggestedAction | undefined;
    const rawAction = parsed.suggested_action;
    if (rawAction && typeof rawAction === 'object') {
      const type = rawAction.type;
      const label = typeof rawAction.label === 'string' ? rawAction.label.trim() : '';
      const description = typeof rawAction.description === 'string' ? rawAction.description.trim() : '';
      const taskId = typeof rawAction.taskId === 'string' ? rawAction.taskId : undefined;
      const hasValidTask = !taskId || plan.priorities.some((p) => p.id === taskId);

      if (type === 'move_to_tomorrow' && taskId && hasValidTask && label) {
        suggestedAction = {
          id: `act-${Date.now()}`,
          type,
          taskId,
          label,
          description: description || 'Moves this task out of today without deleting it.',
          status: 'pending',
        };
      } else if (
        type === 'change_priority' &&
        taskId &&
        hasValidTask &&
        (rawAction.newPriority === 'High' ||
          rawAction.newPriority === 'Medium' ||
          rawAction.newPriority === 'Low') &&
        label
      ) {
        suggestedAction = {
          id: `act-${Date.now()}`,
          type,
          taskId,
          newPriority: rawAction.newPriority,
          label,
          description: description || `Sets priority to ${rawAction.newPriority}.`,
          status: 'pending',
        };
      } else if (type === 'reschedule_unfinished' && label) {
        suggestedAction = {
          id: `act-${Date.now()}`,
          type,
          label,
          description: description || 'Reflows unfinished tasks from now with breaks.',
          status: 'pending',
        };
      }
    }
    return { content: replyText, suggestedAction };
  } catch {
    return { content: raw };
  }
}

export async function transcribeAudioWithSarvam(
  audioBlob: Blob,
  config: SarvamConfig,
  language: LanguageCode
): Promise<string> {
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error('Add your Sarvam API key in Settings to use Sarvam Speech-to-Text.');
  }

  const langOption = getLanguageOption(language);
  const ext = audioBlob.type.includes('mp4')
    ? 'mp4'
    : audioBlob.type.includes('ogg')
      ? 'ogg'
      : audioBlob.type.includes('wav')
        ? 'wav'
        : 'webm';

  const formData = new FormData();
  formData.append('file', audioBlob, `recording.${ext}`);
  formData.append('model', config.sttModel?.trim() || DEFAULT_SARVAM_STT_MODEL);
  formData.append('language_code', langOption.bcp47);

  let response: Response;
  try {
    response = await fetch(DEFAULT_SARVAM_STT_ENDPOINT, {
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
      },
      body: formData,
    });
  } catch {
    throw new Error(
      'Could not reach Sarvam Speech-to-Text directly from the browser (network or CORS restriction). You can still use Browser Voice or type directly.'
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Your Sarvam API key was rejected by Speech-to-Text. Verify it in Settings.');
    }
    throw new Error(
      'Sarvam Speech-to-Text could not transcribe this audio. Try Browser Voice or type directly.'
    );
  }

  const data = (await response.json().catch(() => null)) as { transcript?: string } | null;
  const transcript = data?.transcript?.trim();
  if (!transcript) {
    throw new Error('No speech was detected in the recording. Please try speaking again.');
  }
  return transcript;
}
