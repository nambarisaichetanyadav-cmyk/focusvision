import { useEffect, useState } from 'react';
import { LOADING_MESSAGES } from '../constants';
import { AIOrb } from './AIOrb';

interface LoadingStateProps {
  onCancel?: () => void;
}

export function LoadingState({ onCancel }: LoadingStateProps) {
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
    }, 1800);
    return () => window.clearInterval(interval);
  }, []);

  return (
    <section
      className="animate-fv-fade-up space-y-6"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="fv-glass-panel rounded-3xl px-6 py-8 sm:px-8">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
            <AIOrb state="processing" size="md" />
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-white">
                {LOADING_MESSAGES[messageIndex]}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Sorting urgency, effort, breaks, and your realistic focus window.
              </p>
            </div>
          </div>

          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="h-9 rounded-xl border border-white/[0.12] px-4 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              Cancel
            </button>
          )}
        </div>

        <div className="mt-6 flex items-center gap-2">
          {LOADING_MESSAGES.map((msg, idx) => (
            <div
              key={msg}
              className="h-1 flex-1 overflow-hidden rounded-full bg-white/[0.08]"
            >
              <div
                className={`h-full w-full origin-left rounded-full bg-gradient-to-r from-[#38BDF8] via-[#6366F1] to-[#E879F9] transition-transform duration-500 ${
                  idx <= messageIndex ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Matching geometry glass skeleton cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="fv-glass-panel animate-pulse rounded-2xl p-6"
          >
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-16 rounded bg-white/[0.08]" />
              <div className="h-6 w-6 rounded-md bg-white/[0.08]" />
            </div>
            <div className="mt-4 h-5 w-4/5 rounded bg-white/[0.09]" />
            <div className="mt-2.5 h-3.5 w-full rounded bg-white/[0.06]" />
            <div className="mt-1.5 h-3.5 w-5/6 rounded bg-white/[0.06]" />
            <div className="mt-5 h-3 w-24 rounded bg-white/[0.07]" />
            <div className="mt-5 rounded-xl bg-white/[0.04] p-4">
              <div className="h-3 w-28 rounded bg-white/[0.08]" />
              <div className="mt-2 h-3.5 w-full rounded bg-white/[0.06]" />
              <div className="mt-1.5 h-3.5 w-2/3 rounded bg-white/[0.06]" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
