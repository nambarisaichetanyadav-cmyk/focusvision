import { useEffect, useRef, useState } from 'react';
import {
  Check,
  FlaskConical,
  Loader2,
  MessageSquareText,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { COACH_SUGGESTED_QUESTIONS } from '../constants';
import { ChatMessage, DailyPlan, LanguageCode, SuggestedAction } from '../types';
import { AIOrb } from './AIOrb';

interface TalkToDayPanelProps {
  plan: DailyPlan;
  messages: ChatMessage[];
  outputLanguage: LanguageCode;
  isDemoMode: boolean;
  isConnected: boolean;
  isSending: boolean;
  error: string | null;
  onSendQuestion: (question: string) => void;
  onApplySuggestedAction: (messageId: string, action: SuggestedAction) => void;
  onRejectSuggestedAction: (messageId: string) => void;
  onClearChat: () => void;
  onOpenSettings: () => void;
}

export function TalkToDayPanel({
  messages,
  outputLanguage,
  isDemoMode,
  isConnected,
  isSending,
  error,
  onSendQuestion,
  onApplySuggestedAction,
  onRejectSuggestedAction,
  onClearChat,
  onOpenSettings,
}: TalkToDayPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const suggestions = COACH_SUGGESTED_QUESTIONS[outputLanguage] || COACH_SUGGESTED_QUESTIONS.en;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, isSending]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = input.trim();
    if (!cleaned || isSending) return;
    setInput('');
    onSendQuestion(cleaned);
  };

  return (
    <section className="fv-glass-panel rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <AIOrb state={error ? 'error' : isSending ? 'processing' : 'idle'} size="xs" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <MessageSquareText className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <h3 className="text-base font-semibold text-white">Talk to your day</h3>
              {isDemoMode && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300">
                    <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>DEMO DATA</span>
                  </span>
                </>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {isDemoMode
                ? 'Demo coach answers using your sample plan — never alters your real data.'
                : 'Live Sarvam AI chat grounded in your real tasks and schedule.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!isDemoMode && !isConnected && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="text-xs font-medium text-[#8D9AFF] hover:text-[#AEB7FF]"
            >
              Connect live AI
            </button>
          )}
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              className="inline-flex items-center gap-1 text-xs text-slate-400 transition-colors hover:text-slate-200"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear chat</span>
            </button>
          )}
        </div>
      </div>

      {/* Suggested Question Chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        {suggestions.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isSending}
            onClick={() => onSendQuestion(q)}
            className="rounded-lg bg-white/[0.05] px-3 py-1.5 text-left text-xs text-slate-300 transition-colors hover:bg-[#5B6CFA]/15 hover:text-white disabled:opacity-50"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation History */}
      {(messages.length > 0 || isSending) && (
        <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-xl bg-[#0B0F18] p-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-gradient-to-r from-[#5B6CFA] to-[#7C5CFC] text-white'
                    : 'bg-[#161C2C] text-slate-200'
                }`}
              >
                <p>{msg.content}</p>
                {msg.isDemo && msg.role === 'assistant' && (
                  <span className="mt-1.5 block text-[11px] text-amber-300/80">
                    Demo reply based on sample plan
                  </span>
                )}
              </div>

              {/* Optional validated Suggested Action (explicit user consent required!) */}
              {msg.suggestedAction && (
                <div className="mt-2 w-full max-w-[88%] rounded-xl border border-white/[0.1] bg-[#131A29] px-3.5 py-3 text-xs">
                  <p className="font-semibold text-white">{msg.suggestedAction.label}</p>
                  <p className="mt-0.5 text-slate-400">{msg.suggestedAction.description}</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    {msg.suggestedAction.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onApplySuggestedAction(msg.id, msg.suggestedAction!)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#5B6CFA] px-2.5 font-medium text-white hover:brightness-110"
                        >
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Apply change</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectSuggestedAction(msg.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 text-slate-300 hover:bg-white/[0.1]"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          <span>Dismiss</span>
                        </button>
                      </>
                    ) : msg.suggestedAction.status === 'applied' ? (
                      <span className="font-medium text-emerald-300">Applied to your plan</span>
                    ) : (
                      <span className="text-slate-500">Dismissed</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {isSending && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8D9AFF]" aria-hidden="true" />
              <span>Thinking about your plan...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {error && (
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-500/[0.09] px-3.5 py-2.5 text-xs text-rose-200"
          role="alert"
        >
          <span>{error}</span>
          {!isDemoMode && !isConnected && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="font-semibold text-white underline underline-offset-4"
            >
              Open Settings
            </button>
          )}
        </div>
      )}

      {/* Input form */}
      <form onSubmit={handleSubmit} className="mt-4 flex items-center gap-2.5">
        <label htmlFor="day-coach-input" className="sr-only">
          Ask a question about your day
        </label>
        <input
          id="day-coach-input"
          type="text"
          value={input}
          disabled={isSending}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask anything about today's priorities or schedule..."
          className="h-10 flex-1 rounded-xl border border-white/[0.09] bg-[#0B0F18] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#6D7CFF]/60 focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!input.trim() || isSending}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#5B6CFA] to-[#7C5CFC] px-4 text-xs font-semibold text-white whitespace-nowrap transition-all hover:brightness-110 disabled:opacity-45"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ask</span>
        </button>
      </form>
    </section>
  );
}
