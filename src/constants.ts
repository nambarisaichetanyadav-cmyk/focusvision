import {
  ChatMessage,
  DailyActivityRecord,
  DailyPlan,
  FocusSession,
  LanguageCode,
  PriorityItem,
  SuggestedAction,
} from './types';
import {
  addDaysKey,
  attachScheduleToPriorities,
  buildTimelineFromTasks,
  getDateKey,
} from './utils/timeline';

export const STORAGE_KEYS = {
  API_KEY: 'focusvoice_sarvam_api_key',
  MODEL: 'focusvoice_sarvam_model',
  ENDPOINT: 'focusvoice_sarvam_endpoint',
  STT_MODEL: 'focusvoice_sarvam_stt_model',
  LANGUAGE: 'focusvoice_output_language',
  THOUGHTS: 'focusvoice_thoughts',
  PLAN: 'focusvoice_plan',
  CHAT: 'focusvoice_day_chat',
  FOCUS_SESSIONS: 'focusvoice_focus_sessions',
  ACTIVITY_LOG: 'focusvoice_activity_log',
  BACKLOG: 'focusvoice_backlog_tasks',
} as const;

export const DEFAULT_SARVAM_ENDPOINT = 'https://api.sarvam.ai/v1/chat/completions';
export const DEFAULT_SARVAM_STT_ENDPOINT = 'https://api.sarvam.ai/speech-to-text';
export const DEFAULT_SARVAM_MODEL = 'sarvam-105b';
export const DEFAULT_SARVAM_STT_MODEL = 'saaras:v4';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
  bcp47: string;
  placeholder: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    bcp47: 'en-IN',
    placeholder:
      'Example: "I need to finish the hackathon demo slides before tonight, reply to Priya about the Figma link, fix the invalid API key message, buy groceries, and take a short walk..."',
  },
  {
    code: 'te',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    bcp47: 'te-IN',
    placeholder:
      'ఉదాహరణ: "ఈరోజు ప్రాజెక్ట్ ప్రెజెంటేషన్ పూర్తి చేయాలి, ప్రియకు మెసేజ్ పంపాలి, బిల్లులు కట్టాలి, ఇంకా సాయంత్రం నడవడానికి వెళ్లాలి..."',
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    bcp47: 'hi-IN',
    placeholder:
      'उदाहरण: "आज रात से पहले प्रेजेंटेशन स्लाइड्स पूरी करनी हैं, प्रिया को फिग्मा लिंक भेजना है, ग्रॉसरी लानी है और थोड़ी देर वॉक पर जाना है..."',
  },
];

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGE_OPTIONS.find((item) => item.code === code) || LANGUAGE_OPTIONS[0];
}

export interface ModelPreset {
  id: string;
  label: string;
  description: string;
}

export const SARVAM_MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'sarvam-105b',
    label: 'sarvam-105b',
    description: 'Flagship reasoning model — best for prioritization, scheduling, and Hindi/Telugu fluency.',
  },
  {
    id: 'sarvam-105b-conversations',
    label: 'sarvam-105b-conversations',
    description: 'Low-latency conversational variant — faster turnaround for chat and quick planning.',
  },
];

export const MAX_THOUGHT_CHARS = 4000;

export const LOADING_MESSAGES = [
  'Understanding your thoughts...',
  'Weighing urgency, effort, and dependencies...',
  'Selecting Must Do, Quick Win, and Can Wait...',
  'Building your realistic daily timeline...',
];

export const COACH_SUGGESTED_QUESTIONS: Record<LanguageCode, string[]> = {
  en: [
    'I only have two hours. What should I finish?',
    'Which task should I start right now?',
    'Can you make my schedule easier?',
    'What happens if I skip this task?',
    'Give me a simpler first step.',
  ],
  te: [
    'నా దగ్గర రెండు గంటలే ఉన్నాయి. ఏవి పూర్తి చేయాలి?',
    'నేను ఇప్పుడే ఏ పని మొదలుపెట్టాలి?',
    'నా షెడ్యూల్‌ని ఇంకా సులభంగా మార్చగలరా?',
    'తక్కువ ప్రాధాన్యత గల పనిని వాయిదా వేస్తే ఏమవుతుంది?',
    'మొదటి అడుగును ఇంకా సులభంగా చెప్పండి.',
  ],
  hi: [
    'मेरे पास सिर्फ दो घंटे हैं। मुझे क्या पूरा करना चाहिए?',
    'मुझे अभी कौन सा काम शुरू करना चाहिए?',
    'क्या आप मेरा शेड्यूल थोड़ा आसान बना सकते हैं?',
    'अगर मैं सबसे कम ज़रूरी काम छोड़ दूँ तो क्या होगा?',
    'मुझे और भी आसान पहला कदम बताइए।',
  ],
};

export const SAMPLE_THOUGHTS: Record<LanguageCode, Array<{ label: string; text: string }>> = {
  en: [
    {
      label: 'Hackathon crunch',
      text: 'I still need to finish the hackathon demo slides before tonight, and the API error handling keeps throwing weird messages when someone enters an invalid key. Also I promised Priya I would send her the Figma link by lunch, need to buy milk and eggs on the way home, maybe clean my desk because it is stressing me out, oh and definitely rehearse the 2-minute pitch once.',
    },
    {
      label: 'Workday overload',
      text: 'Got three unread emails from the client about the Q4 budget numbers, need to review Aarav’s pull request before the standup, feeling behind on preparing slides for Friday, should book a dentist appointment sometime this week, and I really want to go for a 20-minute walk so my head stays clear.',
    },
    {
      label: 'Student week',
      text: 'My mathematics assignment is due tomorrow morning and I haven’t even opened chapter 4. I should return two library books before the fine increases, reply to Professor Rao’s email about the lab slot, pay the Wi-Fi bill, and organize my notes for next week’s quiz.',
    },
  ],
  te: [
    {
      label: 'హ్యాకథాన్ రోజు',
      text: 'ఈరోజు రాత్రిలోపు హ్యాకథాన్ డెమో స్లైడ్స్ పూర్తి చేయాలి. లంచ్‌లోపు ప్రియకు ఫిగ్మా లింక్ పంపాలి. API ఎర్రర్ మెసేజ్ సరిచేయాలి, అలాగే ఇంటికి వెళ్లేటప్పుడు పాలు, గుడ్లు కొనాలి మరియు 2 నిమిషాల పిచ్ ఒకసారి ప్రాక్టీస్ చేయాలి.',
    },
    {
      label: 'చదువు & పనులు',
      text: 'రేపు ఉదయానికి గణితం అసైన్‌మెంట్ పూర్తి చేయాలి. లైబ్రరీ పుస్తకాలు తిరిగి ఇవ్వాలి, ప్రొఫెసర్ రావు ఇమెయిల్‌కు రిప్లై ఇవ్వాలి మరియు వైఫై బిల్లు చెల్లించాలి.',
    },
  ],
  hi: [
    {
      label: 'हैकाथॉन का दिन',
      text: 'आज रात से पहले हैकाथॉन डेमो स्लाइड्स पूरी करनी हैं। लंच से पहले प्रिया को फिग्मा लिंक भेजना है। API एरर हैंडलिंग ठीक करनी है, घर लौटते समय दूध और अंडे लेने हैं और 2 मिनट की पिच एक बार प्रैक्टिस करनी है।',
    },
    {
      label: 'ऑफिस और पढ़ाई',
      text: 'क्लाइंट के बजट वाले ईमेल का जवाब देना है, सुबह की मीटिंग से पहले PR रिव्यू करना है, डेंटिस्ट अपॉइंटमेंट बुक करना है और दिमाग फ्रेश रखने के लिए 20 मिनट वॉक करनी है।',
    },
  ],
};

export function buildSystemPrompt(
  outputLanguage: LanguageCode,
  availableHours: number,
  dayStartTime: string
): string {
  const langName =
    outputLanguage === 'te' ? 'Telugu' : outputLanguage === 'hi' ? 'Hindi' : 'English';

  return `You are FocusVoice, an intelligent personal productivity and daily execution assistant.

Your job is to transform unstructured human thoughts into a realistic, prioritized daily action plan AND a suggested daily timeline.

Analyze the user's input carefully for:
- Urgency and importance.
- Deadlines explicitly mentioned by the user (NEVER invent deadlines or commitments).
- Estimated effort (in realistic minutes).
- Dependencies between tasks.
- Quick wins that build immediate momentum.
- Realistic daily workload within the user's available time (${availableHours} hours starting around ${dayStartTime}).

Rules:
1. Identify real tasks, remove duplicates and filler, and group related thoughts.
2. Return up to 3 core priorities (do not invent tasks if fewer than 3 genuine tasks exist).
3. Assign each priority:
   - "priority": "High" | "Medium" | "Low"
   - "category": "Must Do" | "Quick Win" | "Can Wait"
   - "estimated_minutes": realistic integer (e.g. 15, 30, 45, 60)
   - "estimated_time": friendly string matching the minutes (e.g. "45 minutes")
   - "reason": clear explanation of why it received this priority (urgency, impact, dependencies).
   - "first_step": one extremely simple, low-friction 5-minute action to start immediately.
   - "dependency_note": optional short note if another task depends on it, else empty string.
4. Build a realistic "timeline" array starting around ${dayStartTime} that includes the tasks (referencing exact titles) and short 10–15 minute breaks. Use 24-hour "HH:MM" format for startTime.
5. If total estimated minutes exceed ${Math.round(availableHours * 60)} minutes, set "workload_warning" to a warm, honest heads-up suggesting what could be deferred; otherwise set it to "".
6. Respond with ALL human-facing text (daily_summary, workload_warning, titles, reasons, first_step, estimated_time, dependency_note, break labels) in ${langName}. Keep JSON keys strictly in English.
7. Never invent deadlines, personal details, or unrealistic schedules.

Return STRICT JSON only matching this schema:
{
  "daily_summary": "A warm, clear 1-2 sentence overview of today's plan",
  "workload_warning": "",
  "priorities": [
    {
      "title": "Short clear task title",
      "reason": "Why it got this priority.",
      "priority": "High",
      "category": "Must Do",
      "estimated_minutes": 45,
      "estimated_time": "45 minutes",
      "first_step": "One tiny 5-minute starting action.",
      "dependency_note": ""
    }
  ],
  "timeline": [
    {
      "title": "Short clear task title",
      "type": "task",
      "startTime": "09:00",
      "durationMinutes": 45
    },
    {
      "title": "Short recharge break",
      "type": "break",
      "startTime": "09:45",
      "durationMinutes": 15
    }
  ]
}`;
}

export function createDemoPlan(
  thoughts: string,
  outputLanguage: LanguageCode = 'en',
  availableHours: number = 4,
  dayStartTime: string = '09:00'
): DailyPlan {
  const today = getDateKey();
  const trimmed = thoughts.trim();

  const nowIso = new Date().toISOString();
  const prioritiesByLang: Record<LanguageCode, { summary: string; warning: string; items: PriorityItem[]; breakLabel: string }> = {
    en: {
      summary:
        'Lead with the highest-stakes demo deliverable first, knock out one fast handoff for momentum, and close with a calm reset task.',
      warning:
        availableHours <= 2
          ? `Your tasks add up to 2 hours, matching or exceeding your ${availableHours}-hour window. Consider moving the lowest-priority task to tomorrow.`
          : '',
      breakLabel: 'Short recharge break',
      items: [
        {
          id: 'demo-1',
          title: 'Finish the hackathon demo presentation slides',
          reason:
            'Must Do: Explicitly time-sensitive with the highest payoff today. Rehearsing your pitch also depends on having these slides ready.',
          priority: 'High',
          category: 'Must Do',
          estimated_time: '60 minutes',
          estimated_minutes: 60,
          first_step: 'Open the deck and type one clear headline for the first three slides.',
          dependency_note: 'Unlocks your 2-minute pitch rehearsal.',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
        {
          id: 'demo-2',
          title: 'Send Priya the Figma link and update',
          reason:
            'Quick Win: Takes under 15 minutes and unblocks a teammate waiting on you so nothing stalls later today.',
          priority: 'Medium',
          category: 'Quick Win',
          estimated_time: '15 minutes',
          estimated_minutes: 15,
          first_step: 'Copy the Figma URL and draft a two-sentence message before checking notifications.',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
        {
          id: 'demo-3',
          title: 'Fix invalid API key error copy & reset desk',
          reason:
            'Can Wait: Worth polishing after your main deliverable is safe. Improves confidence during live judging without blocking your story.',
          priority: 'Low',
          category: 'Can Wait',
          estimated_time: '45 minutes',
          estimated_minutes: 45,
          first_step: 'Trigger the invalid key error once and write down the exact sentence you want users to see.',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
      ],
    },
    te: {
      summary:
        'ఈరోజు ముఖ్యమైన హ్యాకథాన్ స్లైడ్స్‌ను ముందుగా పూర్తి చేసి, చిన్న మెసేజ్ పనిని త్వరగా ముగించి, చివరగా మిగిలిన పాలిష్ పనిని ప్రశాంతంగా చేయండి.',
      warning:
        availableHours <= 2
          ? `ఈ పనులకు సుమారు 2 గంటలు పడుతుంది. మీరు ఎంచుకున్న ${availableHours} గంటల సమయం తక్కువ కాబట్టి మూడవ పనిని రేపటికి మార్చుకోవచ్చు.`
          : '',
      breakLabel: 'చిన్న విరామం',
      items: [
        {
          id: 'demo-1',
          title: 'హ్యాకథాన్ డెమో స్లైడ్స్ పూర్తి చేయండి',
          reason:
            'తప్పక చేయాలి: ఈరోజు అత్యంత ముఖ్యమైన పని. మీ పిచ్ ప్రాక్టీస్ కూడా ఈ స్లైడ్స్ పూర్తవడంపైనే ఆధారపడి ఉంది.',
          priority: 'High',
          category: 'Must Do',
          estimated_time: '60 నిమిషాలు',
          estimated_minutes: 60,
          first_step: 'డెక్ తెరిచి మొదటి మూడు స్లైడ్స్‌కు ఒక్కో సింపుల్ హెడ్డింగ్ రాయండి.',
          dependency_note: 'పిచ్ రిహార్సల్‌కు ఇది ముందు అవసరం.',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
        {
          id: 'demo-2',
          title: 'ప్రియకు ఫిగ్మా లింక్ పంపండి',
          reason:
            'త్వరగా పూర్తయ్యే పని: 15 నిమిషాల్లోపు పూర్తవుతుంది మరియు వేచి ఉన్న సహచరుడికి పని సులభం అవుతుంది.',
          priority: 'Medium',
          category: 'Quick Win',
          estimated_time: '15 నిమిషాలు',
          estimated_minutes: 15,
          first_step: 'ఫిగ్మా లింక్ కాపీ చేసి రెండు లైన్ల చిన్న మెసేజ్ డ్రాఫ్ట్ చేయండి.',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
        {
          id: 'demo-3',
          title: 'API ఎర్రర్ మెసేజ్ మెరుగుపరచండి',
          reason:
            'తర్వాత చేయవచ్చు: ప్రధాన స్లైడ్స్ పూర్తయ్యాక దీన్ని సురక్షితంగా చేసుకోవచ్చు.',
          priority: 'Low',
          category: 'Can Wait',
          estimated_time: '45 నిమిషాలు',
          estimated_minutes: 45,
          first_step: 'తప్పు API కీతో ఒకసారి టెస్ట్ చేసి కనిపించాల్సిన స్పష్టమైన మెసేజ్ రాసుకోండి.',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
      ],
    },
    hi: {
      summary:
        'आज सबसे पहले ज़रूरी डेमो स्लाइड्स पूरी करें, फिर तेज़ जीत के लिए छोटा मैसेज भेजें, और अंत में बची हुई पॉलिश को आराम से निपटाएँ।',
      warning:
        availableHours <= 2
          ? `इन कामों में लगभग 2 घंटे लगेंगे, जो आपके ${availableHours} घंटे के समय से ज़्यादा है। तीसरे काम को कल के लिए टाल सकते हैं।`
          : '',
      breakLabel: 'छोटा आराम ब्रेक',
      items: [
        {
          id: 'demo-1',
          title: 'हैकाथॉन डेमो स्लाइड्स पूरी करें',
          reason:
            'ज़रूरी काम: आज का सबसे बड़ा परिणाम इसी से है और आपकी पिच रिहर्सल भी इन स्लाइड्स पर निर्भर करती है।',
          priority: 'High',
          category: 'Must Do',
          estimated_time: '60 मिनट',
          estimated_minutes: 60,
          first_step: 'प्रेजेंटेशन खोलें और पहली तीन स्लाइड्स के लिए बस एक-एक साफ हेडलाइन लिख दें।',
          dependency_note: 'पिच रिहर्सल के लिए यह पहले ज़रूरी है।',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
        {
          id: 'demo-2',
          title: 'प्रिया को फिग्मा लिंक भेजें',
          reason:
            'क्विक विन: 15 मिनट से कम समय में हो जाता है और टीममेट का काम बिना देरी आगे बढ़ा देता है।',
          priority: 'Medium',
          category: 'Quick Win',
          estimated_time: '15 मिनट',
          estimated_minutes: 15,
          first_step: 'फिग्मा लिंक कॉपी करें और सिर्फ दो लाइनों का सीधा संदेश लिखें।',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
        {
          id: 'demo-3',
          title: 'गलत API की वाला एरर मैसेज सुधारें',
          reason:
            'इंतज़ार कर सकता है: मुख्य स्लाइड्स सुरक्षित होने के बाद यह आसान फिनिशिंग टच होगा।',
          priority: 'Low',
          category: 'Can Wait',
          estimated_time: '45 मिनट',
          estimated_minutes: 45,
          first_step: 'एक बार गलत की डालकर टेस्ट करें और लिखें कि यूज़र को क्या साफ संदेश दिखना चाहिए।',
          completed: false,
          createdAt: nowIso,
          scheduledDate: today,
        },
      ],
    },
  };

  const pack = prioritiesByLang[outputLanguage];
  const timeline = buildTimelineFromTasks(pack.items, dayStartTime, pack.breakLabel);
  const syncedItems = attachScheduleToPriorities(pack.items, timeline);

  return {
    id: `demo-plan-${Date.now()}`,
    date: today,
    daily_summary: pack.summary,
    workload_warning: pack.warning,
    availableHours,
    dayStartTime,
    inputLanguage: outputLanguage,
    outputLanguage,
    priorities: syncedItems,
    timeline,
    source: 'demo',
    generatedAt: nowIso,
    originalThoughts: trimmed || SAMPLE_THOUGHTS[outputLanguage][0].text,
  };
}

export function createDemoCoachReply(
  question: string,
  plan: DailyPlan
): { content: string; suggestedAction?: SuggestedAction } {
  const q = question.toLowerCase();
  const topTask = plan.priorities.find((p) => !p.completed) || plan.priorities[0];
  const quickWin = plan.priorities.find((p) => p.category === 'Quick Win' && !p.completed);
  const canWait = plan.priorities.find((p) => p.category === 'Can Wait' && !p.completed);

  if (q.includes('two hour') || q.includes('2 hour') || q.includes('दो घंट') || q.includes('రెండు గంట')) {
    const first = topTask?.title || 'your top priority';
    const second = quickWin?.title;
    return {
      content: second
        ? `With two focused hours, complete "${first}" first (~${topTask?.estimated_minutes || 60} min) and knock out "${second}" (~${quickWin?.estimated_minutes || 15} min) right after a 10-minute break. You can safely move "${canWait?.title || 'your lowest-priority task'}" to tomorrow.`
        : `Focus strictly on "${first}" first (~${topTask?.estimated_minutes || 45} min) and protect a short break afterward so you finish strongly without spreading yourself thin.`,
      suggestedAction: canWait
        ? {
            id: `act-${Date.now()}`,
            type: 'move_to_tomorrow',
            label: `Move "${canWait.title}" to tomorrow`,
            description: 'Keeps today focused within your 2-hour window.',
            taskId: canWait.id,
            status: 'pending',
          }
        : undefined,
    };
  }

  if (q.includes('start right now') || q.includes('first') || q.includes('अभी') || q.includes('ఇప్పుడే')) {
    return {
      content: topTask
        ? `Start with "${topTask.title}". Your easiest entry point right now is: ${topTask.first_step}`
        : 'You have finished every scheduled priority for today — take a well-earned break!',
    };
  }

  if (q.includes('easier') || q.includes('simpler') || q.includes('आसान') || q.includes('సులభ')) {
    return {
      content: `To make today feel lighter, start with just a short warm-up on "${quickWin?.title || topTask?.title || 'your smallest task'}", keep breaks between blocks, and push unfinished work forward cleanly.`,
      suggestedAction: {
        id: `act-${Date.now()}`,
        type: 'reschedule_unfinished',
        label: 'Reschedule unfinished tasks from now',
        description: 'Reflows remaining tasks with calm recharge breaks.',
        status: 'pending',
      },
    };
  }

  if (q.includes('skip') || q.includes('छोड़') || q.includes('వాయిదా')) {
    return {
      content: canWait
        ? `Skipping "${canWait.title}" today keeps your core outcome intact — you can shift it to tomorrow without breaking any dependency.`
        : 'Protect your Must Do task first. Low-priority items can safely wait until tomorrow if energy runs low.',
      suggestedAction: canWait
        ? {
            id: `act-${Date.now()}`,
            type: 'move_to_tomorrow',
            label: `Defer "${canWait.title}" to tomorrow`,
            description: 'Removes it from today without deleting it.',
            taskId: canWait.id,
            status: 'pending',
          }
        : undefined,
    };
  }

  return {
    content: topTask
      ? `Looking at your current plan (${plan.priorities.filter((p) => p.completed).length} of ${plan.priorities.length} done), the best next move is "${topTask.title}". Just commit to the first 5 minutes: ${topTask.first_step}`
      : 'You are in a great spot — every priority on today’s plan is checked off.',
  };
}

export function createDemoChatHistory(plan: DailyPlan): ChatMessage[] {
  return [
    {
      id: 'demo-chat-1',
      role: 'assistant',
      content: `Hi! I have your current demo plan in view (${plan.priorities.length} priorities across ${plan.availableHours} hours). Ask me how to trim your schedule, what to start right now, or how to simplify any first step.`,
      createdAt: new Date().toISOString(),
      isDemo: true,
    },
  ];
}

export function createDemoInsightsData(): {
  sessions: FocusSession[];
  activity: DailyActivityRecord[];
} {
  const today = getDateKey();
  const sampleTitles = [
    'Finish architecture outline',
    'Prepare hackathon demo slides',
    'Review teammate PRs',
    'Write API error specs',
    'Study chapter 4 notes',
    'Clear client inbox',
  ];

  const activity: DailyActivityRecord[] = [];
  const sessions: FocusSession[] = [];

  for (let i = 27; i >= 0; i -= 1) {
    const dateKey = addDaysKey(today, -i);
    // Deterministic realistic pattern with quiet weekends and recent 5-day streak
    const daySeed = (i * 7 + 3) % 11;
    const isStreakWindow = i <= 4;
    const active = isStreakWindow || daySeed > 3;

    if (!active) {
      activity.push({ date: dateKey, completedTasks: 0, totalTasks: 3, focusMinutes: 0 });
      continue;
    }

    const completedTasks = isStreakWindow ? (i % 2 === 0 ? 3 : 2) : (daySeed % 3) + 1;
    const focusMinutes = isStreakWindow ? 45 + (4 - i) * 15 : 25 + (daySeed % 3) * 20;

    activity.push({
      date: dateKey,
      completedTasks,
      totalTasks: 3,
      focusMinutes,
    });

    if (i <= 10) {
      const startIso = `${dateKey}T10:00:00.000Z`;
      const endIso = `${dateKey}T10:${String(Math.min(59, focusMinutes)).padStart(2, '0')}:00.000Z`;
      sessions.push({
        id: `demo-fs-${i}`,
        taskTitle: sampleTitles[i % sampleTitles.length],
        plannedMinutes: focusMinutes >= 45 ? 45 : 25,
        durationMinutes: focusMinutes >= 45 ? 45 : 25,
        startedAt: startIso,
        completedAt: endIso,
        date: dateKey,
        completedTask: i % 2 === 0,
        source: 'demo',
      });
    }
  }

  return { sessions, activity };
}
