import { useCallback, useEffect, useRef, useState } from 'react';

export interface AudioRecorderState {
  isSupported: boolean;
  isRecording: boolean;
  isTranscribing: boolean;
  durationSeconds: number;
  audioLevel: number;
  audioBands: number[];
  error: string | null;
  start: () => Promise<void>;
  stopAndTranscribe: (transcribe: (blob: Blob) => Promise<string>) => Promise<string | null>;
  cancel: () => void;
  clearError: () => void;
}

const ZERO_BANDS = [0, 0, 0, 0, 0, 0, 0, 0];

export function useAudioRecorder(): AudioRecorderState {
  const [isSupported] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined'
  );
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [audioBands, setAudioBands] = useState<number[]>(ZERO_BANDS);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMeter = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {
        // ignore close errors
      });
      audioCtxRef.current = null;
    }
  }, []);

  const cleanupStream = useCallback(() => {
    stopMeter();
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    mediaRecorderRef.current = null;
    setAudioLevel(0);
    setAudioBands(ZERO_BANDS);
  }, [stopMeter]);

  const startMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      audioCtxRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastPush = 0;

      const tick = (now: number) => {
        analyser.getByteFrequencyData(data);
        if (now - lastPush > 55) {
          lastPush = now;
          let sum = 0;
          const bands: number[] = [];
          const step = Math.max(1, Math.floor(data.length / 8));
          for (let i = 0; i < 8; i += 1) {
            let bucket = 0;
            for (let j = 0; j < step; j += 1) {
              bucket += data[i * step + j] || 0;
            }
            const norm = Math.min(1, bucket / (step * 210));
            bands.push(norm);
            sum += norm;
          }
          setAudioBands(bands);
          setAudioLevel(Math.min(1, (sum / 8) * 1.45));
        }
        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Fallback gracefully when AudioContext is unavailable
    }
  }, []);

  const start = useCallback(async () => {
    if (!isSupported) {
      setError('Audio recording is not supported in this browser.');
      return;
    }
    setError(null);
    chunksRef.current = [];
    setDurationSeconds(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      startMeter(stream);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        setDurationSeconds(Math.floor((Date.now() - startedAt) / 1000));
      }, 500);
    } catch {
      cleanupStream();
      setIsRecording(false);
      setError(
        'Microphone permission was denied or no microphone is available. Enable access and try again.'
      );
    }
  }, [cleanupStream, isSupported, startMeter]);

  const stopAndTranscribe = useCallback(
    async (transcribe: (blob: Blob) => Promise<string>): Promise<string | null> => {
      const recorder = mediaRecorderRef.current;
      if (!recorder) return null;

      setIsRecording(false);
      stopMeter();
      setAudioLevel(0);
      setAudioBands(ZERO_BANDS);
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }

      const blob = await new Promise<Blob | null>((resolve) => {
        recorder.onstop = () => {
          const type = recorder.mimeType || 'audio/webm';
          if (chunksRef.current.length === 0) {
            resolve(null);
            return;
          }
          resolve(new Blob(chunksRef.current, { type }));
        };
        try {
          recorder.stop();
        } catch {
          resolve(null);
        }
      });

      cleanupStream();
      if (!blob || blob.size === 0) {
        setError('No audio was captured. Please try speaking again.');
        return null;
      }

      setIsTranscribing(true);
      setError(null);
      try {
        const text = await transcribe(blob);
        return text;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Transcription failed.');
        return null;
      } finally {
        setIsTranscribing(false);
      }
    },
    [cleanupStream, stopMeter]
  );

  const cancel = useCallback(() => {
    try {
      mediaRecorderRef.current?.stop();
    } catch {
      // ignore
    }
    cleanupStream();
    chunksRef.current = [];
    setIsRecording(false);
    setIsTranscribing(false);
  }, [cleanupStream]);

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      try {
        mediaRecorderRef.current?.stop();
      } catch {
        // ignore
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {
          // ignore
        });
        audioCtxRef.current = null;
      }
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      mediaRecorderRef.current = null;
    };
  }, []);

  return {
    isSupported,
    isRecording,
    isTranscribing,
    durationSeconds,
    audioLevel,
    audioBands,
    error,
    start,
    stopAndTranscribe,
    cancel,
    clearError,
  };
}
