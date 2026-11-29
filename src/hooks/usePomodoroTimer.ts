import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppSettings, PomodoroSession } from '../types';
import { formatTimerSeconds, playSoftChime } from '../utils/formatters';

interface UsePomodoroTimerOptions {
  settings: AppSettings;
  onSessionCompleted: (session: PomodoroSession) => void;
  onToast: (message: string) => void;
}

export interface PomodoroTimerController {
  mode: 'focus' | 'break';
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  label: string;
  setLabel: (label: string) => void;
  toggleRun: () => void;
  reset: () => void;
  switchMode: (nextMode: 'focus' | 'break') => void;
  applyPreset: (focusMinutes: number, breakMinutes: number) => void;
  startLinkedFocus: (focusLabel: string) => void;
}

const DEFAULT_DOCUMENT_TITLE = 'CatatKu — Catatan & Jadwal Belajar';

export function usePomodoroTimer({
  settings,
  onSessionCompleted,
  onToast,
}: UsePomodoroTimerOptions): PomodoroTimerController {
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(() => settings.focusMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [label, setLabel] = useState('Belajar Mandiri');

  // Wall-clock deadline ref so timer never drifts when tab is backgrounded
  const endAtMsRef = useRef<number | null>(null);
  const modeRef = useRef(mode);
  const labelRef = useRef(label);
  const settingsRef = useRef(settings);
  const onSessionCompletedRef = useRef(onSessionCompleted);
  const onToastRef = useRef(onToast);

  modeRef.current = mode;
  labelRef.current = label;
  settingsRef.current = settings;
  onSessionCompletedRef.current = onSessionCompleted;
  onToastRef.current = onToast;

  // Sync browser tab title while Pomodoro timer is running
  useEffect(() => {
    if (isRunning) {
      document.title = `${formatTimerSeconds(secondsLeft)} · ${
        mode === 'focus' ? 'Fokus' : 'Istirahat'
      } · CatatKu`;
    } else {
      document.title = DEFAULT_DOCUMENT_TITLE;
    }
    return () => {
      document.title = DEFAULT_DOCUMENT_TITLE;
    };
  }, [isRunning, secondsLeft, mode]);

  // Drift-free wall-clock countdown loop + visibilitychange sync
  useEffect(() => {
    if (!isRunning) {
      endAtMsRef.current = null;
      return;
    }

    if (endAtMsRef.current === null) {
      endAtMsRef.current = Date.now() + Math.max(1, secondsLeft) * 1000;
    }

    const completeCurrentPhase = () => {
      const currSettings = settingsRef.current;
      const currMode = modeRef.current;

      if (currSettings.soundEnabled) {
        playSoftChime();
      }

      if (currMode === 'focus') {
        const newSession: PomodoroSession = {
          id: `pom-${Date.now()}`,
          label: labelRef.current.trim() || 'Sesi Fokus',
          durationMinutes: currSettings.focusMinutes,
          completedAt: new Date().toISOString(),
        };
        onSessionCompletedRef.current(newSession);
        const nextSeconds = currSettings.breakMinutes * 60;
        modeRef.current = 'break';
        setMode('break');
        setSecondsLeft(nextSeconds);
        onToastRef.current(
          `Sesi fokus ${currSettings.focusMinutes} menit selesai! Waktunya istirahat.`
        );
        if (currSettings.autoStartNextPhase) {
          endAtMsRef.current = Date.now() + nextSeconds * 1000;
        } else {
          endAtMsRef.current = null;
          setIsRunning(false);
        }
      } else {
        const nextSeconds = currSettings.focusMinutes * 60;
        modeRef.current = 'focus';
        setMode('focus');
        setSecondsLeft(nextSeconds);
        onToastRef.current('Waktu istirahat selesai. Siap lanjut sesi fokus berikutnya!');
        if (currSettings.autoStartNextPhase) {
          endAtMsRef.current = Date.now() + nextSeconds * 1000;
        } else {
          endAtMsRef.current = null;
          setIsRunning(false);
        }
      }
    };

    const tick = () => {
      if (endAtMsRef.current === null) return;
      const remainingMs = endAtMsRef.current - Date.now();
      if (remainingMs <= 0) {
        completeCurrentPhase();
      } else {
        const remainingSec = Math.ceil(remainingMs / 1000);
        setSecondsLeft((prev) => (prev === remainingSec ? prev : remainingSec));
      }
    };

    tick();
    const interval = window.setInterval(tick, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isRunning]);

  const toggleRun = useCallback(() => {
    setIsRunning((running) => {
      if (running) {
        if (endAtMsRef.current !== null) {
          const remainingSec = Math.max(1, Math.ceil((endAtMsRef.current - Date.now()) / 1000));
          setSecondsLeft(remainingSec);
          endAtMsRef.current = null;
        }
        return false;
      } else {
        endAtMsRef.current = Date.now() + Math.max(1, secondsLeft) * 1000;
        return true;
      }
    });
  }, [secondsLeft]);

  const reset = useCallback(() => {
    endAtMsRef.current = null;
    setIsRunning(false);
    setSecondsLeft(
      (modeRef.current === 'focus'
        ? settingsRef.current.focusMinutes
        : settingsRef.current.breakMinutes) * 60
    );
  }, []);

  const switchMode = useCallback((nextMode: 'focus' | 'break') => {
    endAtMsRef.current = null;
    setIsRunning(false);
    modeRef.current = nextMode;
    setMode(nextMode);
    setSecondsLeft(
      (nextMode === 'focus'
        ? settingsRef.current.focusMinutes
        : settingsRef.current.breakMinutes) * 60
    );
  }, []);

  const applyPreset = useCallback((focusMinutes: number, _breakMinutes: number) => {
    endAtMsRef.current = null;
    setIsRunning(false);
    modeRef.current = 'focus';
    setMode('focus');
    setSecondsLeft(focusMinutes * 60);
  }, []);

  const startLinkedFocus = useCallback((focusLabel: string) => {
    const durationSec = settingsRef.current.focusMinutes * 60;
    labelRef.current = focusLabel;
    modeRef.current = 'focus';
    setLabel(focusLabel);
    setMode('focus');
    setSecondsLeft(durationSec);
    endAtMsRef.current = Date.now() + durationSec * 1000;
    setIsRunning(true);
  }, []);

  const totalSeconds =
    (mode === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60;

  return {
    mode,
    secondsLeft,
    totalSeconds,
    isRunning,
    label,
    setLabel,
    toggleRun,
    reset,
    switchMode,
    applyPreset,
    startLinkedFocus,
  };
}
