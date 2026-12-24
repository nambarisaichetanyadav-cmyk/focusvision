import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface UseSpeechRecognitionOptions {
  lang?: string;
  onFinalTranscript: (transcript: string) => void;
}

export interface SpeechRecognitionState {
  isSupported: boolean;
  isRecording: boolean;
  isStarting: boolean;
  interimTranscript: string;
  durationSeconds: number;
  error: string | null;
  startRecording: (overrideLang?: string) => void;
  stopRecording: () => void;
  clearError: () => void;
}

export function useSpeechRecognition({
  lang = 'en-IN',
  onFinalTranscript,
}: UseSpeechRecognitionOptions): SpeechRecognitionState {
  const [isSupported] = useState<boolean>(() => getSpeechRecognitionConstructor() !== null);
  const [isRecording, setIsRecording] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  const manuallyStoppedRef = useRef(false);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stopRecording = useCallback(() => {
    manuallyStoppedRef.current = true;
    stopTimer();
    setInterimTranscript('');
    setIsStarting(false);
    setIsRecording(false);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
  }, [stopTimer]);

  const startRecording = useCallback(
    (overrideLang?: string) => {
      const RecognitionCtor = getSpeechRecognitionConstructor();
      if (!RecognitionCtor) {
        setError(
          'Browser live speech recognition is not supported here. Try Chrome, Edge, or Safari, use Sarvam Voice when connected, or type directly.'
        );
        return;
      }

      setError(null);
      setInterimTranscript('');
      setDurationSeconds(0);
      manuallyStoppedRef.current = false;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
      }

      try {
        const recognition = new RecognitionCtor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = overrideLang || lang || navigator.language || 'en-IN';

        recognition.onstart = () => {
          setIsStarting(false);
          setIsRecording(true);
          stopTimer();
          const startedAt = Date.now();
          timerRef.current = window.setInterval(() => {
            setDurationSeconds(Math.floor((Date.now() - startedAt) / 1000));
          }, 500);
        };

        recognition.onresult = (event: SpeechRecognitionEventLike) => {
          let finalChunk = '';
          let interimChunk = '';

          for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const text = result[0]?.transcript || '';
            if (result.isFinal) {
              finalChunk += text;
            } else {
              interimChunk += text;
            }
          }

          if (finalChunk.trim()) {
            onFinalRef.current(finalChunk.trim());
          }
          setInterimTranscript(interimChunk.trim());
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
          if (event.error === 'aborted' && manuallyStoppedRef.current) {
            return;
          }
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setError(
              'Microphone access was denied. Enable microphone permission in your browser settings and try again.'
            );
          } else if (event.error === 'language-not-supported') {
            setError(
              'Your browser does not support live voice recognition for this language. You can record with Sarvam Voice when connected, or type directly.'
            );
          } else if (event.error === 'audio-capture') {
            setError('No microphone was detected. Connect a microphone or type your thoughts directly.');
          } else if (event.error === 'no-speech') {
            setError('No speech was detected. Speak a little closer to your microphone and try again.');
          } else if (event.error === 'network') {
            setError(
              'Voice recognition hit a network issue. Check your connection or type your thoughts below.'
            );
          } else {
            setError('Voice capture stopped unexpectedly. You can keep typing or start recording again.');
          }
          stopTimer();
          setInterimTranscript('');
          setIsStarting(false);
          setIsRecording(false);
        };

        recognition.onend = () => {
          stopTimer();
          setInterimTranscript('');
          setIsStarting(false);
          setIsRecording(false);
          recognitionRef.current = null;
        };

        recognitionRef.current = recognition;
        setIsStarting(true);
        recognition.start();
      } catch {
        stopTimer();
        setIsStarting(false);
        setIsRecording(false);
        setError('Could not start voice capture. Check microphone permissions or type directly below.');
      }
    },
    [lang, stopTimer]
  );

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      manuallyStoppedRef.current = true;
      stopTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore unmount cleanup errors
        }
      }
    };
  }, [stopTimer]);

  return {
    isSupported,
    isRecording,
    isStarting,
    interimTranscript,
    durationSeconds,
    error,
    startRecording,
    stopRecording,
    clearError,
  };
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
