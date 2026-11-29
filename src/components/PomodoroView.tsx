import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  CheckCircle2,
  Flame,
  Headphones,
  Minus,
  Plus,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import type { AppSettings, Note, PomodoroSession, Task } from '../types';
import { formatRelativeTime, formatTimerSeconds, toLocalISODate } from '../utils/formatters';
import { AMBIENT_TRACKS, ambientAudio } from '../utils/ambientAudio';
import type { AmbientTrackId } from '../utils/ambientAudio';

interface PomodoroViewProps {
  mode: 'focus' | 'break';
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  focusLabel: string;
  settings: AppSettings;
  sessions: PomodoroSession[];
  tasks: Task[];
  notes: Note[];
  onToggleRun: () => void;
  onReset: () => void;
  onSwitchMode: (mode: 'focus' | 'break') => void;
  onChangeLabel: (label: string) => void;
  onApplyPreset: (focusMin: number, breakMin: number) => void;
  onToggleSound: () => void;
  onToggleAutoStart: () => void;
}

const PRESETS = [
  { id: 'classic', name: 'Klasik', focus: 25, brk: 5 },
  { id: 'deep', name: 'Mendalam', focus: 50, brk: 10 },
  { id: 'sprint', name: 'Kilat', focus: 15, brk: 3 },
];

const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const PomodoroView: React.FC<PomodoroViewProps> = ({
  mode,
  secondsLeft,
  totalSeconds,
  isRunning,
  focusLabel,
  settings,
  sessions,
  tasks,
  notes,
  onToggleRun,
  onReset,
  onSwitchMode,
  onChangeLabel,
  onApplyPreset,
  onToggleSound,
  onToggleAutoStart,
}) => {
  const [ambientTrack, setAmbientTrack] = useState<AmbientTrackId>('off');
  const [ambientVolume, setAmbientVolume] = useState(0.35);
  const [showCustomControls, setShowCustomControls] = useState(false);

  // Keep timer calm and distraction-free once started
  useEffect(() => {
    if (isRunning) {
      setShowCustomControls(false);
    }
  }, [isRunning]);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  const handleSelectAmbient = (track: AmbientTrackId) => {
    setAmbientTrack(track);
    ambientAudio.setTrack(track, ambientVolume);
  };

  const handleVolumeChange = (nextVol: number) => {
    setAmbientVolume(nextVol);
    ambientAudio.setVolume(nextVol);
  };

  const progress = totalSeconds > 0 ? 1 - secondsLeft / totalSeconds : 0;
  const radius = 112;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.min(Math.max(progress, 0), 1));
  const progressPct = Math.round(Math.min(Math.max(progress, 0), 1) * 100);

  const todayISO = toLocalISODate(new Date());
  const todaySessions = sessions.filter((s) => toLocalISODate(new Date(s.completedAt)) === todayISO);
  const todayMinutes = todaySessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const dailyGoalMinutes = settings.dailyFocusGoalMinutes ?? 90;
  const dailyGoalPct = Math.min(
    100,
    Math.round((todayMinutes / Math.max(1, dailyGoalMinutes)) * 100)
  );

  // Weekly Study Statistics (last 7 days)
  const weeklyStats = useMemo(() => {
    const minutesByDate = new Map<string, number>();
    sessions.forEach((s) => {
      const iso = toLocalISODate(new Date(s.completedAt));
      minutesByDate.set(iso, (minutesByDate.get(iso) || 0) + s.durationMinutes);
    });

    const days: { iso: string; label: string; minutes: number; isToday: boolean }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = toLocalISODate(dt);
      days.push({
        iso,
        label: DAYS_SHORT[dt.getDay()],
        minutes: minutesByDate.get(iso) || 0,
        isToday: i === 0,
      });
    }

    const totalWeekMinutes = days.reduce((sum, d) => sum + d.minutes, 0);
    const maxDayMinutes = Math.max(50, ...days.map((d) => d.minutes));

    let streak = 0;
    for (let i = 0; i < 30; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const iso = toLocalISODate(dt);
      if ((minutesByDate.get(iso) || 0) > 0) {
        streak += 1;
      } else if (i === 0) {
        continue;
      } else {
        break;
      }
    }

    const completedTasksCount = tasks.filter((t) => t.completed).length;

    return { days, totalWeekMinutes, maxDayMinutes, streak, completedTasksCount };
  }, [sessions, tasks]);

  const activeTasks = tasks.filter((t) => !t.completed);

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-24 lg:pb-10">
      {/* Consistent Calm Page Heading */}
      <div>
        <h1 className="text-2xl sm:text-[28px] font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9]">
          Fokus &amp; Pomodoro
        </h1>
        <p className="text-sm text-[#666E67] dark:text-[#99A39B] mt-0.5">
          Jaga ritme belajar tenang dengan timer terstruktur dan suara latar offline.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
        {/* Serene Focal Timer Surface */}
        <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 shadow-[0_1px_3px_rgba(35,40,36,0.03)] p-6 sm:p-10 flex flex-col items-center text-center space-y-6">
          {/* Calm Mode Switcher */}
          <div className="inline-flex items-center gap-1 p-1 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28]">
            <button
              type="button"
              onClick={() => onSwitchMode('focus')}
              className={`min-h-[38px] px-5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                mode === 'focus'
                  ? 'bg-[#356857] text-white shadow-xs'
                  : 'text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
              }`}
            >
              Fokus · {settings.focusMinutes}m
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode('break')}
              className={`min-h-[38px] px-5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                mode === 'break'
                  ? 'bg-[#6B785F] text-white shadow-xs'
                  : 'text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
              }`}
            >
              Istirahat · {settings.breakMinutes}m
            </button>
          </div>

          {/* Active Focus Topic */}
          <div className="w-full max-w-sm space-y-1">
            <label htmlFor="focus-target-input" className="text-xs font-medium text-[#666E67] dark:text-[#99A39B]">
              Tugas / Materi Aktif
            </label>
            <input
              id="focus-target-input"
              type="text"
              value={focusLabel}
              onChange={(e) => onChangeLabel(e.target.value)}
              placeholder="Tulis topik atau pilih dari daftar..."
              className="w-full min-h-[42px] text-center rounded-2xl bg-[#FAF8F4] dark:bg-[#151A17] border border-[#2A261F]/8 dark:border-white/8 px-4 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
            />
          </div>

          {/* Refined Circular SVG Ring Timer */}
          <div className="relative h-64 w-64 sm:h-72 sm:w-72 flex items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 260 260" aria-hidden="true">
              <circle
                cx="130"
                cy="130"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                className="text-[#F1EDE4] dark:text-[#262E2A]"
              />
              <circle
                cx="130"
                cy="130"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className={`transition-all duration-300 ${
                  mode === 'focus'
                    ? 'text-[#356857] dark:text-[#88CBB1]'
                    : 'text-[#6B785F] dark:text-[#A8B899]'
                }`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6">
              <span className="text-xs font-medium text-[#666E67] dark:text-[#99A39B]">
                {mode === 'focus' ? 'Sesi Fokus' : 'Waktu Istirahat'}
              </span>
              <span className="mt-1 text-5xl sm:text-[58px] font-bold font-mono tabular-nums tracking-tight text-[#232824] dark:text-[#ECEFE9]">
                {formatTimerSeconds(secondsLeft)}
              </span>
              <span className="mt-1.5 text-[11px] font-mono tabular-nums text-[#858D86] dark:text-[#7B867E]">
                Progres {progressPct}% · Sesi #{todaySessions.length + 1}
              </span>
            </div>
          </div>

          {/* Primary Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onReset}
              className="h-12 w-12 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#353D37] dark:text-[#D5DED8] flex items-center justify-center hover:bg-[#E7E1D4] dark:hover:bg-[#2E3832] transition-colors cursor-pointer"
              aria-label="Atur ulang timer"
              title="Atur ulang timer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleRun}
              className="h-14 px-9 rounded-3xl bg-[#356857] text-white font-semibold text-base inline-flex items-center gap-2.5 shadow-sm hover:bg-[#295345] active:scale-[0.98] transition-all cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="w-5 h-5 fill-current" />
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>Mulai Fokus</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSwitchMode(mode === 'focus' ? 'break' : 'focus')}
              className="h-12 w-12 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#353D37] dark:text-[#D5DED8] flex items-center justify-center hover:bg-[#E7E1D4] dark:hover:bg-[#2E3832] transition-colors cursor-pointer"
              aria-label="Lewati ke sesi berikutnya"
              title="Pindah sesi"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Presets, Collapsible Custom Duration & Ambient Soundscape */}
          <div className="w-full pt-5 border-t border-[#2A261F]/8 dark:border-white/8 space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {PRESETS.map((preset) => {
                const active =
                  settings.focusMinutes === preset.focus && settings.breakMinutes === preset.brk;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyPreset(preset.focus, preset.brk)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] font-semibold'
                        : 'bg-[#FAF8F4] dark:bg-[#151A17] text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                    }`}
                  >
                    {preset.name} ({preset.focus}/{preset.brk})
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onToggleSound}
                className="min-h-[38px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-[#151A17] text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
                    <span>Nada Aktif</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Senyap</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowCustomControls((v) => !v)}
                aria-expanded={showCustomControls}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  showCustomControls
                    ? 'bg-[#232824] text-[#FAF8F4] dark:bg-[#ECEFE9] dark:text-[#141816]'
                    : 'bg-[#FAF8F4] dark:bg-[#151A17] text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Atur Durasi</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${showCustomControls ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {/* Collapsible Custom Duration Steppers + Auto-Start Toggle */}
            {showCustomControls && (
              <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs pt-1">
                <div className="inline-flex items-center gap-1 rounded-2xl bg-[#FAF8F4] dark:bg-[#151A17] border border-[#2A261F]/6 dark:border-white/6 px-2.5 py-1">
                  <span className="text-[#666E67] dark:text-[#99A39B] pr-1">Fokus</span>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPreset(Math.max(5, settings.focusMinutes - 5), settings.breakMinutes)
                    }
                    className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                    aria-label="Kurangi 5 menit fokus"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono font-semibold tabular-nums w-9 text-center text-[#232824] dark:text-[#ECEFE9]">
                    {settings.focusMinutes}m
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPreset(Math.min(90, settings.focusMinutes + 5), settings.breakMinutes)
                    }
                    className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                    aria-label="Tambah 5 menit fokus"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="inline-flex items-center gap-1 rounded-2xl bg-[#FAF8F4] dark:bg-[#151A17] border border-[#2A261F]/6 dark:border-white/6 px-2.5 py-1">
                  <span className="text-[#666E67] dark:text-[#99A39B] pr-1">Istirahat</span>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPreset(settings.focusMinutes, Math.max(1, settings.breakMinutes - 1))
                    }
                    className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                    aria-label="Kurangi 1 menit istirahat"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono font-semibold tabular-nums w-9 text-center text-[#232824] dark:text-[#ECEFE9]">
                    {settings.breakMinutes}m
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyPreset(settings.focusMinutes, Math.min(30, settings.breakMinutes + 1))
                    }
                    className="min-h-[38px] min-w-[38px] rounded-xl hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                    aria-label="Tambah 1 menit istirahat"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onToggleAutoStart}
                  className={`min-h-[42px] px-3.5 rounded-2xl text-xs font-medium transition-colors cursor-pointer ${
                    settings.autoStartNextPhase
                      ? 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6]'
                      : 'bg-[#FAF8F4] dark:bg-[#151A17] border border-[#2A261F]/6 dark:border-white/6 text-[#666E67] dark:text-[#99A39B]'
                  }`}
                >
                  {settings.autoStartNextPhase ? 'Lanjut Otomatis: Aktif' : 'Lanjut Otomatis: Mati'}
                </button>
              </div>
            )}

            {/* Offline Ambient Soundscape Synthesizer */}
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#151A17] border border-[#2A261F]/6 dark:border-white/6 p-3.5 text-left space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#232824] dark:text-[#ECEFE9] inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                  <span>Suara Latar Tenang (Offline)</span>
                </span>
                {ambientTrack !== 'off' && (
                  <label className="flex items-center gap-2 text-[11px] text-[#666E67] dark:text-[#99A39B]">
                    <span>Vol</span>
                    <input
                      type="range"
                      min={0.05}
                      max={1}
                      step={0.05}
                      value={ambientVolume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      className="w-20 accent-[#356857] cursor-pointer"
                      aria-label="Volume suara latar fokus"
                    />
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {AMBIENT_TRACKS.map((track) => {
                  const active = ambientTrack === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectAmbient(track.id)}
                      title={track.description}
                      className={`min-h-[36px] px-2.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#356857] text-white dark:bg-[#88CBB1] dark:text-[#141816]'
                          : 'bg-white dark:bg-[#1E2421] text-[#555E57] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                      }`}
                    >
                      {track.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Active Task Picker & Daily Focus History */}
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-5 space-y-3">
            <h2 className="text-sm font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
              Pilih Target Belajar Cepat
            </h2>
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {activeTasks.slice(0, 4).map((t) => {
                const isSelected = focusLabel.trim() === t.title.trim();
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChangeLabel(t.title)}
                    className={`w-full text-left rounded-2xl px-3.5 py-2.5 text-xs transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#DFECE6] dark:bg-[#1E3E33] border-[#356857]/50 dark:border-[#88CBB1]/50'
                        : 'bg-white dark:bg-[#151A17] border-transparent hover:border-[#356857]/40'
                    }`}
                  >
                    <p
                      className={`font-medium line-clamp-1 ${
                        isSelected
                          ? 'text-[#163B2F] dark:text-[#DCEFE6]'
                          : 'text-[#232824] dark:text-[#ECEFE9]'
                      }`}
                    >
                      {t.title}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        isSelected
                          ? 'text-[#2D594A] dark:text-[#A4D8C3]'
                          : 'text-[#666E67] dark:text-[#99A39B]'
                      }`}
                    >
                      Tugas · {t.category}
                      {isSelected ? ' · Sedang dipilih' : ''}
                    </p>
                  </button>
                );
              })}
              {notes.slice(0, 3).map((n) => {
                const label = n.title || 'Membaca Catatan';
                const isSelected = focusLabel.trim() === label.trim();
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onChangeLabel(label)}
                    className={`w-full text-left rounded-2xl px-3.5 py-2.5 text-xs transition-all cursor-pointer border ${
                      isSelected
                        ? 'bg-[#DFECE6] dark:bg-[#1E3E33] border-[#356857]/50 dark:border-[#88CBB1]/50'
                        : 'bg-white dark:bg-[#151A17] border-transparent hover:border-[#356857]/40'
                    }`}
                  >
                    <p
                      className={`font-medium line-clamp-1 ${
                        isSelected
                          ? 'text-[#163B2F] dark:text-[#DCEFE6]'
                          : 'text-[#232824] dark:text-[#ECEFE9]'
                      }`}
                    >
                      {n.title || 'Catatan Tanpa Judul'}
                    </p>
                    <p
                      className={`text-[11px] mt-0.5 ${
                        isSelected
                          ? 'text-[#2D594A] dark:text-[#A4D8C3]'
                          : 'text-[#666E67] dark:text-[#99A39B]'
                      }`}
                    >
                      Catatan · {n.category}
                      {isSelected ? ' · Sedang dipilih' : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                  Target & Riwayat Hari Ini
                </h2>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#356857] dark:text-[#88CBB1]">
                  {dailyGoalPct}%
                </span>
              </div>
              <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                <span className="font-mono tabular-nums font-semibold text-[#232824] dark:text-[#ECEFE9]">
                  {todayMinutes} / {dailyGoalMinutes} menit
                </span>{' '}
                · {todaySessions.length} sesi selesai
              </p>
              <div className="h-2 rounded-full bg-[#F1EDE4] dark:bg-[#252D28] overflow-hidden">
                <div
                  style={{ width: `${dailyGoalPct}%` }}
                  className="h-full rounded-full bg-[#356857] dark:bg-[#88CBB1] transition-all duration-300"
                />
              </div>
            </div>

            {sessions.length === 0 ? (
              <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                Selesaikan satu sesi fokus Pomodoro untuk mulai mencatat riwayat belajar Anda.
              </p>
            ) : (
              <ul className="divide-y divide-[#2A261F]/6 dark:divide-white/6">
                {sessions.slice(0, 5).map((s) => (
                  <li
                    key={s.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <CheckCircle2 className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#232824] dark:text-[#ECEFE9] truncate">
                          {s.label}
                        </p>
                        <p className="text-[11px] text-[#666E67] dark:text-[#99A39B]">
                          {formatRelativeTime(s.completedAt)}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#356857] dark:text-[#88CBB1] shrink-0">
                      +{s.durationMinutes}m
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Weekly Study Statistics Section */}
      <section className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-base sm:text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
              Statistik Fokus 7 Hari Terakhir
            </h2>
            <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5">
              Pantau ritme dan konsistensi sesi belajar mingguan Anda
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <div>
              <p className="text-[11px] text-[#666E67] dark:text-[#99A39B]">Total Minggu Ini</p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                {weeklyStats.totalWeekMinutes} mnt
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#666E67] dark:text-[#99A39B]">Rangkaian Belajar</p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#356857] dark:text-[#88CBB1] inline-flex items-center gap-1">
                <Flame className="w-4 h-4" />
                <span>{weeklyStats.streak} hari</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#666E67] dark:text-[#99A39B]">Tugas Selesai</p>
              <p className="text-lg font-bold font-mono tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                {weeklyStats.completedTasksCount}/{tasks.length}
              </p>
            </div>
          </div>
        </div>

        {/* 7-Day Bar Chart */}
        <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-40 pt-4 border-t border-[#2A261F]/6 dark:border-white/8">
          {weeklyStats.days.map((day) => {
            const heightPct =
              day.minutes > 0
                ? Math.max(12, Math.round((day.minutes / weeklyStats.maxDayMinutes) * 100))
                : 4;
            return (
              <div key={day.iso} className="flex flex-col items-center justify-end h-full gap-2">
                <span className="font-mono text-[11px] tabular-nums text-[#666E67] dark:text-[#99A39B]">
                  {day.minutes > 0 ? `${day.minutes}m` : '0'}
                </span>
                <div className="w-full max-w-[44px] flex-1 flex items-end">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-xl transition-all ${
                      day.isToday
                        ? 'bg-[#356857] dark:bg-[#88CBB1]'
                        : day.minutes > 0
                          ? 'bg-[#C4DBD0] dark:bg-[#275142]'
                          : 'bg-[#F1EDE4] dark:bg-[#252D28]'
                    }`}
                    title={`${day.label}: ${day.minutes} menit fokus`}
                  />
                </div>
                <span
                  className={`text-xs ${
                    day.isToday
                      ? 'font-semibold text-[#232824] dark:text-[#ECEFE9]'
                      : 'text-[#666E67] dark:text-[#99A39B]'
                  }`}
                >
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
