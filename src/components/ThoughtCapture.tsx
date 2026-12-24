import {
  AlertTriangle,
  ArrowRight,
  AudioLines,
  Clock,
  FlaskConical,
  Globe2,
  KeyRound,
  Loader2,
  Mic,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  getLanguageOption,
  LANGUAGE_OPTIONS,
  MAX_THOUGHT_CHARS,
  SAMPLE_THOUGHTS,
} from '../constants';
import { AudioRecorderState } from '../hooks/useAudioRecorder';
import { formatDuration, SpeechRecognitionState } from '../hooks/useSpeechRecognition';
import { AppError, LanguageCode } from '../types';
import { AIOrb, AIOrbState } from './AIOrb';

interface ThoughtCaptureProps {
  thoughts: string;
  onThoughtsChange: (value: string) => void;
  outputLanguage: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  availableHours: number;
  onChangeAvailableHours: (hours: number) => void;
  dayStartTime: string;
  onChangeDayStartTime: (time: string) => void;
  onOrganize: () => void;
  onTryDemo: () => void;
  onOpenSettings: () => void;
  onRequestClear: () => void;
  isProcessing: boolean;
  isConnected: boolean;
  speech: SpeechRecognitionState;
  audioRecorder: AudioRecorderState;
  onToggleSarvamVoice: () => void;
  error: AppError | null;
  onDismissError: () => void;
  onErrorAction: (actionType: AppError['actionType']) => void;
  hasExistingPlan: boolean;
  onViewExistingPlan: () => void;
}

const FALLBACK_WAVE_BARS = [0.38, 0.72, 0.56, 0.94, 0.68, 0.85, 0.48, 0.64];

export function ThoughtCapture({
  thoughts,
  onThoughtsChange,
  outputLanguage,
  onChangeLanguage,
  availableHours,
  onChangeAvailableHours,
  dayStartTime,
  onChangeDayStartTime,
  onOrganize,
  onTryDemo,
  onOpenSettings,
  onRequestClear,
  isProcessing,
  isConnected,
  speech,
  audioRecorder,
  onToggleSarvamVoice,
  error,
  onDismissError,
  onErrorAction,
  hasExistingPlan,
  onViewExistingPlan,
}: ThoughtCaptureProps) {
  const charCount = thoughts.length;
  const nearLimit = charCount > MAX_THOUGHT_CHARS * 0.9;
  const canSubmit = thoughts.trim().length > 0 && !isProcessing && !audioRecorder.isTranscribing;
  const langOption = getLanguageOption(outputLanguage);
  const samples = SAMPLE_THOUGHTS[outputLanguage] || SAMPLE_THOUGHTS.en;

  const isBrowserListening = speech.isRecording || speech.isStarting;
  const isSarvamListening = audioRecorder.isRecording;
  const isAnyRecording = isBrowserListening || isSarvamListening;
  const hasVoiceError = Boolean(speech.error || audioRecorder.error);

  const orbState: AIOrbState = error || hasVoiceError
    ? 'error'
    : isProcessing || audioRecorder.isTranscribing
      ? 'processing'
      : isAnyRecording
        ? 'listening'
        : thoughts.trim().length > 0
          ? 'responding'
          : 'idle';

  const orbStatusLabel =
    orbState === 'error'
      ? 'Check the note below to continue'
      : audioRecorder.isTranscribing
        ? `Transcribing ${langOption.label} with Sarvam AI...`
        : isProcessing
          ? 'Organizing your priorities...'
          : isSarvamListening
            ? `Recording Sarvam STT · ${formatDuration(audioRecorder.durationSeconds)}`
            : isBrowserListening
              ? speech.isStarting
                ? 'Starting microphone...'
                : `Listening (${langOption.label}) · ${formatDuration(speech.durationSeconds)}`
              : 'Tap the orb to speak, or type freely below';

  const handleToggleBrowserSpeech = () => {
    if (audioRecorder.isRecording) return;
    if (speech.isRecording || speech.isStarting) {
      speech.stopRecording();
    } else {
      speech.startRecording(langOption.bcp47);
    }
  };

  const handleOrbPrimaryClick = () => {
    if (isProcessing || audioRecorder.isTranscribing) return;
    if (isSarvamListening) {
      onToggleSarvamVoice();
      return;
    }
    handleToggleBrowserSpeech();
  };

  const activeWaveform = isSarvamListening ? audioRecorder.audioBands : FALLBACK_WAVE_BARS;

  return (
    <div className="space-y-6">
      <section className="fv-glass-panel overflow-hidden rounded-3xl p-5 sm:p-8">
        {/* Top bar: title + quick links */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-white">
              Voice Capture Workspace
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Think out loud in English, Telugu, or Hindi. Your words stay intact and editable.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {hasExistingPlan && (
              <button
                type="button"
                onClick={onViewExistingPlan}
                className="text-xs font-medium text-sky-300 whitespace-nowrap transition-colors hover:text-sky-200"
              >
                View today&apos;s plan →
              </button>
            )}

            {thoughts.trim().length > 0 && (
              <button
                type="button"
                onClick={onRequestClear}
                disabled={isProcessing}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 whitespace-nowrap transition-colors hover:bg-white/[0.06] hover:text-slate-200 disabled:opacity-50"
                aria-label="Clear thoughts"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual centerpiece: Signature AI Orb + integrated mic trigger + live waveform */}
        <div className="relative my-6 flex flex-col items-center justify-center rounded-2xl bg-[#070B14]/75 px-4 py-8 text-center">
          <div
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{
              background:
                orbState === 'listening'
                  ? 'radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.14), rgba(124, 92, 252, 0.08) 45%, transparent 72%)'
                  : orbState === 'error'
                    ? 'radial-gradient(circle at 50% 42%, rgba(244, 63, 94, 0.12), transparent 68%)'
                    : 'radial-gradient(circle at 50% 42%, rgba(99, 102, 241, 0.11), transparent 68%)',
            }}
          />

          <AIOrb
            state={orbState}
            size="lg"
            audioLevel={isSarvamListening ? audioRecorder.audioLevel : isBrowserListening ? 0.52 : 0}
          >
            <button
              type="button"
              onClick={handleOrbPrimaryClick}
              disabled={isProcessing || audioRecorder.isTranscribing}
              aria-label={
                isAnyRecording
                  ? 'Stop voice recording'
                  : `Start voice recording in ${langOption.label}`
              }
              className={`flex h-16 w-16 items-center justify-center rounded-full transition-all duration-200 disabled:opacity-60 ${
                isAnyRecording
                  ? 'bg-white text-[#070A12] shadow-[0_0_28px_rgba(56,189,248,0.65)] hover:scale-105 active:scale-95'
                  : 'bg-white/[0.92] text-[#090D18] shadow-[0_12px_30px_-8px_rgba(56,189,248,0.5)] hover:scale-105 hover:bg-white active:scale-95'
              }`}
            >
              {audioRecorder.isTranscribing || isProcessing ? (
                <Loader2 className="h-6 w-6 animate-spin text-[#4F46E5]" aria-hidden="true" />
              ) : isAnyRecording ? (
                <Square className="h-5 w-5 fill-current text-rose-500" aria-hidden="true" />
              ) : (
                <Mic className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </AIOrb>

          {/* Live audio waveform bars */}
          <div
            className="mt-5 flex h-7 items-center justify-center gap-1.5"
            aria-hidden="true"
          >
            {activeWaveform.map((level, idx) => {
              const barHeight = isAnyRecording
                ? Math.max(22, Math.round((isSarvamListening ? level : level * 0.85) * 100))
                : 18;
              return (
                <span
                  key={idx}
                  className={`inline-block w-[3px] rounded-full transition-all duration-100 ${
                    isAnyRecording
                      ? 'bg-gradient-to-t from-sky-400 via-violet-400 to-fuchsia-400'
                      : 'bg-white/[0.14]'
                  } ${isBrowserListening ? 'animate-fv-wave' : ''}`}
                  style={{
                    height: isBrowserListening ? '24px' : `${barHeight}%`,
                    animationDelay: isBrowserListening ? `${idx * 90}ms` : undefined,
                    opacity: isAnyRecording ? 0.72 + level * 0.28 : 0.45,
                  }}
                />
              );
            })}
          </div>

          <p
            className={`mt-2.5 text-xs font-medium ${
              isAnyRecording
                ? 'font-mono text-sky-200 tabular-nums'
                : orbState === 'error'
                  ? 'text-rose-200'
                  : 'text-slate-400'
            }`}
            aria-live="polite"
          >
            {orbStatusLabel}
          </p>

          {/* Live interim speech preview */}
          {speech.interimTranscript && (
            <p className="mt-2 max-w-lg text-xs italic text-sky-200/85">
              &ldquo;{speech.interimTranscript}&rdquo;
            </p>
          )}
        </div>

        {/* Language & Time Window Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.06] py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-slate-400">
              <Globe2 className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              <span>Language</span>
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] p-0.5">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  disabled={isAnyRecording || isProcessing}
                  onClick={() => onChangeLanguage(opt.code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                    outputLanguage === opt.code
                      ? 'bg-[#1B2438] text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-slate-400">
            <label className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              <span>Available</span>
              <select
                value={availableHours}
                onChange={(e) => onChangeAvailableHours(Number(e.target.value))}
                disabled={isProcessing}
                className="h-7 rounded-lg border border-white/[0.1] bg-[#070B14] px-2 font-mono text-xs text-white focus:border-sky-400/60 focus:outline-none"
              >
                {[1, 2, 3, 4, 5, 6, 8].map((hr) => (
                  <option key={hr} value={hr}>
                    {hr}h
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2">
              <span>Start</span>
              <input
                type="time"
                value={dayStartTime}
                onChange={(e) => onChangeDayStartTime(e.target.value)}
                disabled={isProcessing}
                className="h-7 rounded-lg border border-white/[0.1] bg-[#070B14] px-2 font-mono text-xs text-white focus:border-sky-400/60 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Voice Errors */}
        {(speech.error || audioRecorder.error) && (
          <div
            className="animate-fv-fade-up mt-4 flex items-start justify-between gap-3 rounded-xl bg-amber-500/[0.09] px-4 py-3 text-xs leading-relaxed text-amber-200"
            role="alert"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
              <span>{speech.error || audioRecorder.error}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                speech.clearError();
                audioRecorder.clearError();
              }}
              className="rounded p-1 text-amber-300/80 hover:bg-white/[0.06] hover:text-amber-100"
              aria-label="Dismiss microphone notice"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Editable Transcript / Thoughts Textarea */}
        <div className="relative mt-4">
          <label htmlFor="thoughts-input" className="sr-only">
            What is on your mind today
          </label>
          <textarea
            id="thoughts-input"
            value={thoughts}
            maxLength={MAX_THOUGHT_CHARS}
            disabled={isProcessing}
            onChange={(event) => {
              if (error) onDismissError();
              onThoughtsChange(event.target.value);
            }}
            placeholder={langOption.placeholder}
            rows={5}
            className="w-full resize-y rounded-2xl border border-white/[0.08] bg-[#070B14]/90 px-4 py-4 text-[15px] leading-relaxed text-slate-100 placeholder:text-slate-500 transition-colors focus:border-sky-400/55 focus:outline-none focus:ring-2 focus:ring-sky-400/15 disabled:opacity-60 sm:px-5"
          />
        </div>

        {/* Starter examples row */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <span className="text-slate-500">Try an example:</span>
          {samples.map((sample) => (
            <button
              key={sample.label}
              type="button"
              disabled={isProcessing}
              onClick={() => {
                if (error) onDismissError();
                onThoughtsChange(sample.text);
              }}
              className="text-slate-400 underline decoration-white/[0.15] underline-offset-4 transition-colors hover:text-white hover:decoration-sky-400 disabled:opacity-50"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {/* Footer controls */}
        <div className="mt-5 border-t border-white/[0.07] pt-4">
          <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleBrowserSpeech}
                disabled={isProcessing || audioRecorder.isRecording || audioRecorder.isTranscribing}
                className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs font-medium whitespace-nowrap transition-all disabled:opacity-50 ${
                  isBrowserListening
                    ? 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                    : 'border border-white/[0.1] bg-[#141C2C] text-slate-200 hover:border-white/[0.2] hover:text-white'
                }`}
              >
                {isBrowserListening ? (
                  <>
                    <Square className="h-3 w-3 shrink-0 fill-current" aria-hidden="true" />
                    <span>Stop ({formatDuration(speech.durationSeconds)})</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                    <span>Browser voice</span>
                  </>
                )}
              </button>

              {isConnected && audioRecorder.isSupported && (
                <button
                  type="button"
                  onClick={onToggleSarvamVoice}
                  disabled={isProcessing || isBrowserListening || audioRecorder.isTranscribing}
                  className={`inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap transition-all disabled:opacity-50 ${
                    audioRecorder.isRecording
                      ? 'bg-[#5B6CFA] text-white'
                      : 'border border-violet-400/30 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20'
                  }`}
                  title={`Record and transcribe in ${langOption.label} via Sarvam Speech-to-Text`}
                >
                  <AudioLines className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {audioRecorder.isRecording ? 'Finish & transcribe' : 'Sarvam STT'}
                  </span>
                </button>
              )}

              <span
                className={`font-mono text-xs tabular-nums ${
                  nearLimit ? 'text-amber-300' : 'text-slate-500'
                }`}
                aria-live="polite"
              >
                {charCount.toLocaleString()} / {MAX_THOUGHT_CHARS.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3">
              <span className="hidden text-xs text-slate-500 md:inline">
                <kbd className="font-mono text-[11px] text-slate-400">Ctrl+Enter</kbd>
              </span>

              <button
                type="button"
                onClick={onOrganize}
                disabled={!canSubmit}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#3B82F6] via-[#6366F1] to-[#8B5CF6] px-6 text-sm font-semibold text-white whitespace-nowrap shadow-[0_12px_28px_-10px_rgba(99,102,241,0.72)] transition-all duration-150 hover:brightness-110 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none sm:w-auto"
              >
                <span>{isProcessing ? 'Organizing...' : 'Organize My Day'}</span>
                {!isProcessing && <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Error banner */}
      {error && (
        <div
          className="animate-fv-fade-up flex flex-col justify-between gap-4 rounded-2xl border border-rose-500/25 bg-rose-500/[0.07] px-5 py-4 sm:flex-row sm:items-center"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />
            <div>
              <h3 className="text-sm font-semibold text-rose-100">{error.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-rose-200/80">{error.message}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {error.actionLabel && error.actionType && (
              <button
                type="button"
                onClick={() => onErrorAction(error.actionType)}
                className="h-9 rounded-lg bg-white/[0.1] px-3.5 text-xs font-medium text-white whitespace-nowrap hover:bg-white/[0.16]"
              >
                {error.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={onDismissError}
              className="rounded-lg p-1.5 text-rose-200/70 hover:bg-white/[0.06] hover:text-white"
              aria-label="Dismiss error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Not-connected prompt */}
      {!isConnected && !error && (
        <section className="fv-glass-panel flex flex-col justify-between gap-4 rounded-2xl px-6 py-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-slate-300">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-white">
                Your AI workspace isn&apos;t connected yet.
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Add your Sarvam API key in Settings to unlock live prioritization, multilingual STT, and AI day chat.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onTryDemo}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.12] px-4 text-xs font-medium text-slate-200 whitespace-nowrap hover:bg-white/[0.06] hover:text-white"
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
              <span>Try Demo Mode</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-semibold text-[#060910] whitespace-nowrap hover:bg-slate-200"
            >
              <span>Connect Sarvam AI</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
