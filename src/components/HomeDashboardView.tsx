import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  Mic,
  Camera,
  CheckSquare,
  Calendar,
  Timer,
  Footprints,
  ArrowRight,
  Check,
  Pin,
  MapPin,
  Play,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import type {
  Note,
  PomodoroSession,
  ScheduleEvent,
  TabId,
  Task,
  WorkoutSession,
} from '../types';
import { getTodayISO } from '../data/seedData';
import {
  formatDateLong,
  formatDateShort,
  formatRelativeTime,
  toLocalISODate,
} from '../utils/formatters';
import { eventOccursOnDate, isEventCompletedOnDate } from '../utils/scheduleUtils';
import { CATEGORY_STYLES } from '../utils/categoryTheme';

interface HomeDashboardViewProps {
  notes: Note[];
  tasks: Task[];
  schedule: ScheduleEvent[];
  sessions: PomodoroSession[];
  workouts: WorkoutSession[];
  dailyFocusGoalMinutes: number;
  weeklyDistanceGoalKm: number;
  pomRunning: boolean;
  pomFormattedTime: string;
  onSwitchTab: (tab: TabId) => void;
  onSelectNote: (noteId: string) => void;
  onCreateNote: () => void;
  onOpenVoice: () => void;
  onOpenScan: () => void;
  onToggleTask: (task: Task) => void;
  onStartFocus: (label: string) => void;
  onQuickAddTask: (title: string) => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  notes,
  tasks,
  schedule,
  sessions,
  workouts,
  dailyFocusGoalMinutes,
  weeklyDistanceGoalKm,
  pomRunning,
  pomFormattedTime,
  onSwitchTab,
  onSelectNote,
  onCreateNote,
  onOpenVoice,
  onOpenScan,
  onToggleTask,
  onStartFocus,
  onQuickAddTask,
}) => {
  const [quickTaskInput, setQuickTaskInput] = React.useState('');
  const today = getTodayISO();
  const greeting = getTimeGreeting();
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const todayEvents = useMemo(
    () =>
      schedule
        .filter((e) => eventOccursOnDate(e, today))
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [schedule, today]
  );

  const priorityTasks = useMemo(() => {
    const rank = { tinggi: 0, sedang: 1, rendah: 2 };
    return [...tasks]
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const aDueToday = a.dueDate <= today ? 0 : 1;
        const bDueToday = b.dueDate <= today ? 0 : 1;
        if (aDueToday !== bDueToday) return aDueToday - bDueToday;
        return rank[a.priority] - rank[b.priority];
      })
      .slice(0, 5);
  }, [tasks, today]);

  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const taskProgressPct =
    tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;
  const pendingTasksCount = tasks.length - completedTasksCount;

  const recentNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      })
      .slice(0, 4);
  }, [notes]);

  const focusMinutesToday = useMemo(() => {
    return sessions
      .filter((s) => toLocalISODate(new Date(s.completedAt)) === today)
      .reduce((sum, s) => sum + s.durationMinutes, 0);
  }, [sessions, today]);

  const focusPct = Math.min(
    100,
    Math.round((focusMinutesToday / Math.max(1, dailyFocusGoalMinutes)) * 100)
  );

  const weeklySports = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    let distance = 0;
    let count = 0;
    for (const w of workouts) {
      const [y, m, d] = w.date.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      if (dt >= sevenDaysAgo) {
        distance += w.distanceKm;
        count += 1;
      }
    }
    const pct =
      weeklyDistanceGoalKm > 0
        ? Math.min(100, Math.round((distance / weeklyDistanceGoalKm) * 100))
        : 0;
    return { distance: Number(distance.toFixed(1)), count, pct };
  }, [workouts, weeklyDistanceGoalKm]);

  const handleQuickTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTaskInput.trim();
    if (!clean) return;
    onQuickAddTask(clean);
    setQuickTaskInput('');
  };

  const quickActions = [
    {
      id: 'note',
      label: 'Catatan Baru',
      icon: Plus,
      primary: true,
      onClick: onCreateNote,
    },
    {
      id: 'voice',
      label: 'Dikte Suara',
      icon: Mic,
      primary: false,
      onClick: onOpenVoice,
    },
    {
      id: 'scan',
      label: 'Scan Foto',
      icon: Camera,
      primary: false,
      onClick: onOpenScan,
    },
    {
      id: 'focus',
      label: pomRunning ? `Fokus ${pomFormattedTime}` : 'Mulai Fokus',
      icon: Timer,
      primary: false,
      onClick: () => onSwitchTab('fokus'),
    },
    {
      id: 'sport',
      label: 'Lacak Olahraga',
      icon: Footprints,
      primary: false,
      onClick: () => onSwitchTab('olahraga'),
    },
  ];

  const focusRingR = 22;
  const focusRingC = 2 * Math.PI * focusRingR;
  const focusRingOffset = focusRingC * (1 - focusPct / 100);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-24 lg:pb-10">
      {/* Warm Minimalist Header */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#6B785F] dark:text-[#A8B899]">
              {formatDateLong(today)}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9]">
              {greeting}, siap produktif hari ini?
            </h1>
            <p className="text-sm text-[#666E67] dark:text-[#99A39B]">
              {pendingTasksCount > 0
                ? `${pendingTasksCount} tugas menunggu diselesaikan · ${todayEvents.length} agenda tercatat hari ini`
                : `Semua tugas tuntas · ${todayEvents.length} agenda tercatat hari ini`}
            </p>
          </div>
          {/* Restrained Desktop Contextual Shortcuts (avoids duplicating sidebar Buat Cepat) */}
          <div className="hidden lg:flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchTab('fokus')}
              className="min-h-[42px] px-4 rounded-2xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 text-[#232824] dark:text-[#ECEFE9] hover:border-[#356857]/35 dark:hover:border-[#88CBB1]/35 hover:bg-[#F5F1E8] dark:hover:bg-[#252D28] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Timer className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
              <span className={pomRunning ? 'font-mono tabular-nums' : ''}>
                {pomRunning ? `Fokus ${pomFormattedTime}` : 'Mulai Fokus'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('olahraga')}
              className="min-h-[42px] px-4 rounded-2xl bg-[#356857] text-white hover:bg-[#295345] text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors shadow-xs"
            >
              <Footprints className="w-4 h-4" />
              <span>Lacak Olahraga</span>
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Quick Actions Strip */}
        <div className="flex lg:hidden items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {quickActions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                type="button"
                onClick={act.onClick}
                className={`min-h-[44px] px-4 rounded-2xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-all active:scale-[0.98] cursor-pointer ${
                  act.primary
                    ? 'bg-[#356857] text-white hover:bg-[#295345] shadow-xs'
                    : 'bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 text-[#232824] dark:text-[#ECEFE9] hover:border-[#356857]/35 dark:hover:border-[#88CBB1]/35 hover:bg-[#F5F1E8] dark:hover:bg-[#252D28]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    act.primary ? 'text-white' : 'text-[#356857] dark:text-[#88CBB1]'
                  }`}
                />
                <span className={act.id === 'focus' && pomRunning ? 'font-mono tabular-nums' : ''}>
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Primary Column: Today's Agenda + Priority Tasks */}
        <div className="lg:col-span-7 space-y-5">
          {/* Today's Agenda Card */}
          <section className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 shadow-[0_1px_2px_rgba(35,40,36,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-[#E6F0EB] dark:bg-[#1D342C] text-[#356857] dark:text-[#88CBB1] flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                    Agenda Hari Ini
                  </h2>
                  <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                    {todayEvents.length > 0
                      ? `${todayEvents.length} kegiatan terjadwal`
                      : 'Hari ini masih longgar'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('jadwal')}
                className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#356857] dark:text-[#88CBB1] hover:bg-[#E6F0EB]/60 dark:hover:bg-[#1D342C]/60 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Buka Kalender</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {todayEvents.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] border border-dashed border-[#2A261F]/10 dark:border-white/10 p-6 text-center space-y-2">
                <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                  Belum ada jadwal untuk hari ini
                </p>
                <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                  Susun blok waktu belajar atau kuliah agar hari terasa lebih tenang.
                </p>
                <button
                  type="button"
                  onClick={() => onSwitchTab('jadwal')}
                  className="mt-1 min-h-[38px] px-4 rounded-xl bg-[#356857] text-white text-xs font-medium hover:bg-[#295345] cursor-pointer"
                >
                  Atur Jadwal
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#2A261F]/6 dark:divide-white/6">
                {todayEvents.slice(0, 4).map((evt) => {
                  const done = isEventCompletedOnDate(evt, today);
                  const catStyle = CATEGORY_STYLES[evt.category];
                  const isOngoing =
                    !done &&
                    nowMinutes >= parseTimeToMinutes(evt.startTime) &&
                    nowMinutes < parseTimeToMinutes(evt.endTime);

                  return (
                    <div
                      key={evt.id}
                      className={`py-3.5 first:pt-1 last:pb-0 flex items-center gap-3.5 ${
                        done ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="w-[54px] shrink-0 text-left">
                        <p className="font-mono text-xs font-semibold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                          {evt.startTime}
                        </p>
                        <p className="font-mono text-[11px] tabular-nums text-[#858D86] dark:text-[#7B867E]">
                          {evt.endTime}
                        </p>
                      </div>

                      <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${catStyle.dot}`} />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p
                            className={`text-sm font-medium truncate ${
                              done
                                ? 'line-through text-[#858D86]'
                                : 'text-[#232824] dark:text-[#ECEFE9]'
                            }`}
                          >
                            {evt.title}
                          </p>
                          {isOngoing && (
                            <span className="text-[11px] font-semibold text-[#356857] dark:text-[#88CBB1] shrink-0">
                              Berlangsung
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#666E67] dark:text-[#99A39B] truncate mt-0.5">
                          <span>{evt.category}</span>
                          {evt.location && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="w-3 h-3 inline -mt-0.5" />
                                {evt.location}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      {!done && (
                        <button
                          type="button"
                          onClick={() => onStartFocus(evt.title)}
                          className="min-h-[36px] px-3 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium hover:bg-[#E6F0EB] hover:text-[#163B2F] dark:hover:bg-[#1D342C] dark:hover:text-[#DCEFE6] inline-flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                          title="Mulai sesi fokus untuk agenda ini"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span className="hidden sm:inline">Fokus</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Priority Tasks Card */}
          <section className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 shadow-[0_1px_2px_rgba(35,40,36,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-[#EEF1E8] dark:bg-[#262E22] text-[#6B785F] dark:text-[#A8B899] flex items-center justify-center shrink-0">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                    Prioritas Tugas
                  </h2>
                  <p className="text-xs text-[#666E67] dark:text-[#99A39B] font-mono tabular-nums">
                    {completedTasksCount}/{tasks.length} selesai ({taskProgressPct}%)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('tugas')}
                className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#356857] dark:text-[#88CBB1] hover:bg-[#E6F0EB]/60 dark:hover:bg-[#1D342C]/60 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Semua Tugas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Subtle Progress Bar */}
            <div className="h-1.5 rounded-full bg-[#F1EDE4] dark:bg-[#262E2A] overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${taskProgressPct}%` }}
                transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full bg-[#356857] dark:bg-[#88CBB1]"
              />
            </div>

            {/* Inline Quick Task Input */}
            <form onSubmit={handleQuickTaskSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={quickTaskInput}
                onChange={(e) => setQuickTaskInput(e.target.value)}
                placeholder="Tambah tugas cepat untuk hari ini..."
                className="flex-1 min-h-[42px] rounded-2xl bg-[#FAF8F4] dark:bg-[#151A17] border border-[#2A261F]/8 dark:border-white/8 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857]/60"
              />
              <button
                type="submit"
                disabled={!quickTaskInput.trim()}
                className="min-h-[42px] px-4 rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-semibold hover:opacity-90 disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                Tambah
              </button>
            </form>

            {priorityTasks.length === 0 ? (
              <p className="text-xs text-[#666E67] dark:text-[#99A39B] text-center py-4">
                Belum ada tugas. Tambahkan satu langkah kecil di atas.
              </p>
            ) : (
              <ul className="divide-y divide-[#2A261F]/6 dark:divide-white/6">
                {priorityTasks.map((task) => {
                  const isOverdue = !task.completed && task.dueDate < today;
                  const doneSubs = task.subtasks.filter((s) => s.done).length;
                  return (
                    <li
                      key={task.id}
                      className="py-3 first:pt-1 last:pb-0 flex items-start gap-3"
                    >
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => onToggleTask(task)}
                        className="-m-2.5 p-2.5 flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label={task.completed ? 'Tandai belum selesai' : 'Tandai selesai'}
                      >
                        <span
                          className={`h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            task.completed
                              ? 'bg-[#356857] border-[#356857] dark:bg-[#88CBB1] dark:border-[#88CBB1] text-white dark:text-[#141816]'
                              : 'border-[#A7AEA8] dark:border-[#5D6A62] hover:border-[#356857]'
                          }`}
                        >
                          {task.completed && <Check className="w-3 h-3 stroke-[2.8]" />}
                        </span>
                      </motion.button>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-medium leading-snug transition-colors ${
                            task.completed
                              ? 'line-through text-[#858D86] dark:text-[#76827A]'
                              : 'text-[#232824] dark:text-[#ECEFE9]'
                          }`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5">
                          <span
                            className={
                              task.priority === 'tinggi'
                                ? 'text-[#B04437] dark:text-[#F09E93] font-medium'
                                : ''
                            }
                          >
                            Prioritas {task.priority}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className={isOverdue ? 'text-[#B04437] dark:text-[#F09E93] font-medium' : ''}>
                            {task.dueDate === today ? 'Hari ini' : formatDateShort(task.dueDate)}
                          </span>
                          {task.subtasks.length > 0 && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="font-mono tabular-nums">
                                {doneSubs}/{task.subtasks.length} langkah
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Secondary Column: Focus & Sports Pulse + Recent Notes */}
        <div className="lg:col-span-5 space-y-5">
          {/* Focus & Sports Dual Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
            {/* Pomodoro Focus Card */}
            <section className="rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-5 flex items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#356857] dark:text-[#88CBB1]">
                  <Timer className="w-3.5 h-3.5" />
                  <span>Fokus Hari Ini</span>
                </div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                  {focusMinutesToday}{' '}
                  <span className="text-xs font-sans font-medium text-[#666E67] dark:text-[#99A39B]">
                    / {dailyFocusGoalMinutes} mnt
                  </span>
                </p>
                <button
                  type="button"
                  onClick={() => onSwitchTab('fokus')}
                  className="min-h-[36px] px-3.5 rounded-xl bg-white dark:bg-[#252D28] text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#356857] hover:text-white dark:hover:bg-[#88CBB1] dark:hover:text-[#141816] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{pomRunning ? `Berjalan (${pomFormattedTime})` : 'Buka Timer Fokus'}</span>
                </button>
              </div>

              <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
                  <circle
                    cx="28"
                    cy="28"
                    r={focusRingR}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    className="text-[#E2DCD0] dark:text-[#2A342F]"
                  />
                  <circle
                    cx="28"
                    cy="28"
                    r={focusRingR}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={focusRingC}
                    strokeDashoffset={focusRingOffset}
                    className="text-[#356857] dark:text-[#88CBB1] transition-all duration-500"
                  />
                </svg>
                <span className="absolute font-mono text-xs font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                  {focusPct}%
                </span>
              </div>
            </section>

            {/* Sports & GPS Card */}
            <section className="rounded-3xl bg-[#E9F0EC] dark:bg-[#192822] border border-[#356857]/12 dark:border-[#88CBB1]/15 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#214B3D] dark:text-[#A5DFC8]">
                  <Footprints className="w-3.5 h-3.5" />
                  <span>Olahraga 7 Hari</span>
                </div>
                <span className="font-mono text-xs font-semibold tabular-nums text-[#214B3D] dark:text-[#A5DFC8]">
                  {weeklySports.pct}% target
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono text-2xl font-bold tabular-nums text-[#1A2922] dark:text-[#ECEFE9]">
                  {weeklySports.distance.toFixed(1)}{' '}
                  <span className="text-xs font-sans font-medium text-[#4F6358] dark:text-[#99B0A4]">
                    / {weeklyDistanceGoalKm} km
                  </span>
                </p>
                <span className="text-xs text-[#4F6358] dark:text-[#99B0A4] tabular-nums">
                  {weeklySports.count} sesi
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/70 dark:bg-[#23382F] overflow-hidden">
                <div
                  style={{ width: `${weeklySports.pct}%` }}
                  className="h-full rounded-full bg-[#356857] dark:bg-[#88CBB1] transition-all duration-500"
                />
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('olahraga')}
                className="w-full min-h-[40px] rounded-2xl bg-[#356857] hover:bg-[#295345] text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Buka Peta GPS & Mulai Aktivitas</span>
              </button>
            </section>
          </div>

          {/* Recent & Pinned Notes Card */}
          <section className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 shadow-[0_1px_2px_rgba(35,40,36,0.03)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#356857] dark:text-[#88CBB1] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                    Catatan Terbaru
                  </h2>
                  <p className="text-xs text-[#666E67] dark:text-[#99A39B] tabular-nums">
                    {notes.length} catatan tersimpan lokal
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchTab('catatan')}
                className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#356857] dark:text-[#88CBB1] hover:bg-[#E6F0EB]/60 dark:hover:bg-[#1D342C]/60 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentNotes.length === 0 ? (
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] p-5 text-center space-y-2">
                <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                  Mulai catatan pertama Anda
                </p>
                <button
                  type="button"
                  onClick={onCreateNote}
                  className="min-h-[38px] px-4 rounded-xl bg-[#356857] text-white text-xs font-medium cursor-pointer"
                >
                  Buat Catatan
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {recentNotes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onSelectNote(n.id)}
                    className="w-full text-left rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] hover:bg-[#F1EDE4] dark:hover:bg-[#232B27] border border-transparent hover:border-[#2A261F]/8 dark:hover:border-white/8 px-4 py-3 transition-all cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold font-display text-[#232824] dark:text-[#ECEFE9] truncate">
                        {n.title || 'Catatan Tanpa Judul'}
                      </p>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {n.summary && (
                          <Sparkles className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                        )}
                        {n.pinned && (
                          <Pin className="w-3.5 h-3.5 text-[#6B785F] dark:text-[#A8B899]" />
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#666E67] dark:text-[#99A39B] line-clamp-1 mt-1">
                      {n.content || 'Ketuk untuk melanjutkan menulis...'}
                    </p>
                    <p className="text-[11px] text-[#858D86] dark:text-[#7B867E] mt-1.5">
                      {n.category} · {formatRelativeTime(n.updatedAt)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
