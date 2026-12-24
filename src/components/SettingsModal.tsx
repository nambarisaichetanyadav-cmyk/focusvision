import { useEffect, useState } from 'react';
import { Eye, EyeOff, Info, Plug, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  DEFAULT_SARVAM_ENDPOINT,
  DEFAULT_SARVAM_MODEL,
  DEFAULT_SARVAM_STT_MODEL,
  LANGUAGE_OPTIONS,
  SARVAM_MODEL_PRESETS,
} from '../constants';
import { maskApiKey } from '../services/storage';
import { LanguageCode, SarvamConfig } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  config: SarvamConfig;
  outputLanguage: LanguageCode;
  defaultTimerMinutes: number;
  onSave: (nextConfig: SarvamConfig, nextLanguage: LanguageCode, nextTimerMinutes: number) => void;
  onRemoveKey: () => void;
  onRequestResetData: () => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  config,
  outputLanguage,
  defaultTimerMinutes,
  onSave,
  onRemoveKey,
  onRequestResetData,
  onClose,
}: SettingsModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [modelInput, setModelInput] = useState(config.model);
  const [sttModelInput, setSttModelInput] = useState(config.sttModel || DEFAULT_SARVAM_STT_MODEL);
  const [endpointInput, setEndpointInput] = useState(config.endpoint);
  const [langInput, setLangInput] = useState<LanguageCode>(outputLanguage);
  const [timerInput, setTimerInput] = useState<number>(defaultTimerMinutes);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const hasSavedKey = config.apiKey.trim().length > 0;

  useEffect(() => {
    if (!isOpen) return;
    setApiKeyInput('');
    setShowKey(false);
    setModelInput(config.model || DEFAULT_SARVAM_MODEL);
    setSttModelInput(config.sttModel || DEFAULT_SARVAM_STT_MODEL);
    setEndpointInput(config.endpoint || DEFAULT_SARVAM_ENDPOINT);
    setLangInput(outputLanguage);
    setTimerInput(defaultTimerMinutes || 25);
    setFeedback(null);
    setErrorText(null);
  }, [isOpen, config.model, config.sttModel, config.endpoint, outputLanguage, defaultTimerMinutes]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    setErrorText(null);
    setFeedback(null);

    const nextEndpoint = endpointInput.trim() || DEFAULT_SARVAM_ENDPOINT;
    try {
      const parsed = new URL(nextEndpoint);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        throw new Error('Invalid protocol');
      }
    } catch {
      setErrorText(
        'Please enter a valid HTTP or HTTPS endpoint URL (default: https://api.sarvam.ai/v1/chat/completions).'
      );
      return;
    }

    const nextKey = apiKeyInput.trim() || config.apiKey.trim();
    const nextModel = modelInput.trim() || DEFAULT_SARVAM_MODEL;
    const nextSttModel = sttModelInput.trim() || DEFAULT_SARVAM_STT_MODEL;
    const nextTimer = Math.max(1, Math.min(180, Math.round(Number(timerInput) || 25)));

    onSave(
      {
        apiKey: nextKey,
        model: nextModel,
        endpoint: nextEndpoint,
        sttModel: nextSttModel,
      },
      langInput,
      nextTimer
    );

    setApiKeyInput('');
    setShowKey(false);
    setFeedback('Settings and preferences saved locally.');
  };

  const handleRemove = () => {
    onRemoveKey();
    setApiKeyInput('');
    setShowKey(false);
    setErrorText(null);
    setFeedback('Saved API key removed from this browser.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="fv-glass-panel animate-fv-modal-in max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl p-6 shadow-2xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="settings-modal-title" className="text-xl font-semibold text-white">
              Settings
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Manage your Sarvam API key, language, default Focus Timer, and saved data.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
            aria-label="Close Settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-y border-white/[0.07] py-3.5 text-xs">
          <span className="font-medium text-slate-400">Connection status</span>
          {hasSavedKey ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Key saved</span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-slate-400">{maskApiKey(config.apiKey)}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-400">
              <Plug className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Not connected</span>
            </span>
          )}
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          <div>
            <label htmlFor="sarvam-api-key" className="block text-sm font-medium text-slate-200">
              SARVAM_API_KEY
            </label>
            <div className="relative mt-2">
              <input
                id="sarvam-api-key"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={apiKeyInput}
                onChange={(event) => {
                  setApiKeyInput(event.target.value);
                  setFeedback(null);
                  setErrorText(null);
                }}
                placeholder={
                  hasSavedKey
                    ? 'Enter a new key to update the saved one'
                    : 'Paste your Sarvam API subscription key'
                }
                className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] pr-11 pl-3.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-slate-500 focus:border-[#6D7CFF]/60 focus:outline-none focus:ring-2 focus:ring-[#6D7CFF]/20"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                className="absolute inset-y-0 right-1 flex w-9 items-center justify-center rounded-lg text-slate-400 hover:text-white"
                aria-label={showKey ? 'Hide API key input' : 'Show API key input'}
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Sent in the <code className="font-mono text-slate-400">api-subscription-key</code>{' '}
              header. Never displayed in full after saving.
            </p>
          </div>

          {/* Language & Default Focus Timer Preferences */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pref-language" className="block text-sm font-medium text-slate-200">
                Default language
              </label>
              <select
                id="pref-language"
                value={langInput}
                onChange={(e) => {
                  setLangInput(e.target.value as LanguageCode);
                  setFeedback(null);
                }}
                className="mt-2 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3 text-sm text-white focus:border-[#6D7CFF]/60 focus:outline-none"
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label} ({opt.nativeLabel})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pref-timer" className="block text-sm font-medium text-slate-200">
                Default Focus Timer (min)
              </label>
              <input
                id="pref-timer"
                type="number"
                min={1}
                max={180}
                value={timerInput}
                onChange={(e) => {
                  setTimerInput(Number(e.target.value));
                  setFeedback(null);
                }}
                className="mt-2 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 font-mono text-sm text-white tabular-nums focus:border-[#6D7CFF]/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sarvam-model" className="block text-sm font-medium text-slate-200">
              Chat Completions model
            </label>
            <input
              id="sarvam-model"
              type="text"
              value={modelInput}
              onChange={(event) => {
                setModelInput(event.target.value);
                setFeedback(null);
              }}
              placeholder={DEFAULT_SARVAM_MODEL}
              className="mt-2 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-[#6D7CFF]/60 focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SARVAM_MODEL_PRESETS.map((preset) => {
                const isSelected = modelInput.trim() === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setModelInput(preset.id);
                      setFeedback(null);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 font-mono text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#5B6CFA]/20 text-[#AEB8FF]'
                        : 'bg-white/[0.05] text-slate-400 hover:bg-white/[0.09] hover:text-slate-200'
                    }`}
                    title={preset.description}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="text-xs font-medium text-slate-400 underline decoration-white/[0.15] underline-offset-4 hover:text-slate-200"
            >
              {showAdvanced ? 'Hide advanced settings' : 'Customize endpoint & STT model'}
            </button>

            {showAdvanced && (
              <div className="animate-fv-fade-up mt-3 space-y-3">
                <div>
                  <label
                    htmlFor="sarvam-endpoint"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Chat Completions endpoint
                  </label>
                  <input
                    id="sarvam-endpoint"
                    type="url"
                    value={endpointInput}
                    onChange={(event) => {
                      setEndpointInput(event.target.value);
                      setErrorText(null);
                      setFeedback(null);
                    }}
                    placeholder={DEFAULT_SARVAM_ENDPOINT}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 font-mono text-xs text-white focus:border-[#6D7CFF]/60 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sarvam-stt-model"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Speech-to-Text model (English / Telugu / Hindi)
                  </label>
                  <input
                    id="sarvam-stt-model"
                    type="text"
                    value={sttModelInput}
                    onChange={(event) => {
                      setSttModelInput(event.target.value);
                      setFeedback(null);
                    }}
                    placeholder={DEFAULT_SARVAM_STT_MODEL}
                    className="mt-1.5 h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0F18] px-3.5 font-mono text-xs text-white focus:border-[#6D7CFF]/60 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl bg-white/[0.04] px-4 py-3 text-xs leading-relaxed text-slate-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <p>
              For this prototype, your API key is stored locally in your browser&apos;s{' '}
              <code className="font-mono text-slate-300">localStorage</code> and is accessible to
              the browser environment. A production deployment should route requests through a
              backend API proxy to keep credentials private.
            </p>
          </div>

          {errorText && (
            <p className="text-xs font-medium text-rose-300" role="alert">
              {errorText}
            </p>
          )}
          {feedback && (
            <p className="text-xs font-medium text-emerald-300" role="status">
              {feedback}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {hasSavedKey && (
                <button
                  type="button"
                  onClick={handleRemove}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-rose-300 whitespace-nowrap hover:bg-rose-500/10 hover:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Remove key</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRequestResetData}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-400 whitespace-nowrap hover:bg-white/[0.06] hover:text-rose-200"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Reset app data</span>
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-white/[0.1] px-4 text-sm font-medium text-slate-300 whitespace-nowrap hover:bg-white/[0.05] hover:text-white"
              >
                Close
              </button>
              <button
                type="submit"
                className="h-10 rounded-xl bg-gradient-to-r from-[#5B6CFA] to-[#7C5CFC] px-5 text-sm font-semibold text-white whitespace-nowrap hover:brightness-110"
              >
                Save settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
