import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Clock,
  Check,
  Trash2,
  Timer,
  Edit3,
  X,
  CalendarDays,
  Repeat,
  Bell,
  BellOff,
  AlertTriangle,
} from 'lucide-react';
import type { NoteCategory, ScheduleEvent, Task } from '../types';
import { getTodayISO } from '../data/seedData';
import { formatDateLong, getWeekStripDates } from '../utils/formatters';
import { CATEGORY_STYLES } from '../utils/categoryTheme';
import { useModalKey } from '../hooks/useModalKey';

interface ScheduleViewProps {
  events: ScheduleEvent[];
  tasks: Task[];
  notificationsEnabled: boolean;
  initialSelectedDate?: string | null;
  onClearInitialDate?: () => void;
  onToggleNotifications: () => void;
  onSaveEvent: (event: ScheduleEvent) => void;
  onDeleteEvent: (id: string) => void;
  onToggleTask: (task: Task) => void;
  onStartFocus: (label: string) => void;
}

type CalendarMode = 'harian' | 'mingguan' | 'bulanan';

const CATEGORIES: NoteCategory[] = ['Kuliah', 'Belajar', 'Harian', 'Ide'];
const WEEKDAYS = [
  { day: 1, label: 'Sen' },
  { day: 2, label: 'Sel' },
  { day: 3, label: 'Rab' },
  { day: 4, label: 'Kam' },
  { day: 5, label: 'Jum' },
  { day: 6, label: 'Sab' },
  { day: 0, label: 'Min' },
];
const DAY_NAME_MAP: Record<number, string> = {
  0: 'Min',
  1: 'Sen',
  2: 'Sel',
  3: 'Rab',
  4: 'Kam',
  5: 'Jum',
  6: 'Sab',
};

const REMINDER_OPTIONS = [
  { value: 0, label: 'Tanpa pengingat' },
  { value: 5, label: '5 menit sebelumnya' },
  { value: 10, label: '10 menit sebelumnya' },
  { value: 15, label: '15 menit sebelumnya' },
  { value: 30, label: '30 menit sebelumnya' },
];

export function getDayOfWeekFromISO(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

export function eventOccursOnDate(evt: ScheduleEvent, dateISO: string): boolean {
  if (evt.repeatDays && evt.repeatDays.length > 0) {
    if (dateISO < evt.date) return false;
    return evt.repeatDays.includes(getDayOfWeekFromISO(dateISO));
  }
  return evt.date === dateISO;
}

export function isEventCompletedOnDate(evt: ScheduleEvent, dateISO: string): boolean {
  if (evt.repeatDays && evt.repeatDays.length > 0) {
    return (evt.completedDates || []).includes(dateISO);
  }
  return evt.completed;
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function formatDurationMinutes(startTime: string, endTime: string): string {
  const diff = parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime);
  if (diff <= 0) return '';
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours > 0 && mins > 0) return `${hours}j ${mins}m`;
  if (hours > 0) return `${hours} jam`;
  return `${mins} mnt`;
}

function toISODate(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function getMonthGridCells(year: number, monthIndex: number, todayISO: string) {
  const firstDay = new Date(year, monthIndex, 1);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: {
    iso: string;
    dayNum: number;
    inCurrentMonth: boolean;
    isToday: boolean;
  }[] = [];

  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(year, monthIndex, 1 - startOffset + i);
    const iso = toISODate(dt);
    cells.push({
      iso,
      dayNum: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex,
      isToday: iso === todayISO,
    });
  }
  return cells;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  events,
  tasks,
  notificationsEnabled,
  initialSelectedDate,
  onClearInitialDate,
  onToggleNotifications,
  onSaveEvent,
  onDeleteEvent,
  onToggleTask,
  onStartFocus,
}) => {
  const today = getTodayISO();
  const [viewMode, setViewMode] = useState<CalendarMode>('harian');
  const [selectedDate, setSelectedDate] = useState(today);
  const [anchorDate, setAnchorDate] = useState(today);
  const [showSheet, setShowSheet] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Event form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<NoteCategory>('Kuliah');
  const [description, setDescription] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState<number>(15);
  const [formError, setFormError] = useState<string | null>(null);

  useModalKey(showSheet, () => setShowSheet(false));

  useEffect(() => {
    if (!initialSelectedDate) return;
    setSelectedDate(initialSelectedDate);
    setAnchorDate(initialSelectedDate);
    setViewMode('harian');
    onClearInitialDate?.();
  }, [initialSelectedDate, onClearInitialDate]);

  const weekDates = useMemo(() => getWeekStripDates(anchorDate), [anchorDate]);

  const [anchorYear, anchorMonth] = useMemo(() => {
    const [y, m] = anchorDate.split('-').map(Number);
    return [y, (m || 1) - 1];
  }, [anchorDate]);

  const monthTitle = useMemo(() => {
    return new Date(anchorYear, anchorMonth, 1).toLocaleDateString('id-ID', {
      month: 'long',
      year: 'numeric',
    });
  }, [anchorYear, anchorMonth]);

  const monthCells = useMemo(
    () => getMonthGridCells(anchorYear, anchorMonth, today),
    [anchorYear, anchorMonth, today]
  );

  const weekSummary = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const d of weekDates) {
      for (const e of events) {
        if (eventOccursOnDate(e, d.iso)) {
          total += 1;
          if (isEventCompletedOnDate(e, d.iso)) done += 1;
        }
      }
    }
    return { total, done };
  }, [events, weekDates]);

  const dayEvents = useMemo(
    () =>
      events
        .filter((e) => eventOccursOnDate(e, selectedDate))
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [events, selectedDate]
  );

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const nextUpcomingEventId = useMemo(() => {
    if (selectedDate !== today) return null;
    const next = dayEvents.find(
      (e) =>
        !isEventCompletedOnDate(e, today) &&
        parseTimeToMinutes(e.startTime) > nowMinutes
    );
    return next?.id ?? null;
  }, [dayEvents, selectedDate, today, nowMinutes]);

  const conflictingEvent = useMemo(() => {
    if (!showSheet || endTime <= startTime) return null;
    const targetDate = date || selectedDate;
    const newStart = parseTimeToMinutes(startTime);
    const newEnd = parseTimeToMinutes(endTime);
    return (
      events.find((e) => {
        if (e.id === editingId) return false;
        if (!eventOccursOnDate(e, targetDate)) return false;
        const s = parseTimeToMinutes(e.startTime);
        const en = parseTimeToMinutes(e.endTime);
        return newStart < en && newEnd > s;
      }) || null
    );
  }, [showSheet, events, editingId, date, selectedDate, startTime, endTime]);

  const dayTasks = useMemo(
    () => tasks.filter((t) => t.dueDate === selectedDate),
    [tasks, selectedDate]
  );

  const shiftPeriod = (direction: -1 | 1) => {
    const [y, m, d] = anchorDate.split('-').map(Number);
    if (viewMode === 'bulanan') {
      const nextDt = new Date(y, m - 1 + direction, 1);
      const nextIso = toISODate(nextDt);
      setAnchorDate(nextIso);
      setSelectedDate(nextIso);
    } else {
      const nextDt = new Date(y, m - 1, d + direction * 7);
      const nextIso = toISODate(nextDt);
      setAnchorDate(nextIso);
      setSelectedDate(nextIso);
    }
  };

  const openNewEventSheet = (targetIso?: string) => {
    const useDate = targetIso || selectedDate;
    setEditingId(null);
    setTitle('');
    setDate(useDate);
    setStartTime('09:00');
    setEndTime('10:30');
    setLocation('');
    setCategory('Kuliah');
    setDescription('');
    setIsRecurring(false);
    setRepeatDays([getDayOfWeekFromISO(useDate)]);
    setReminderMinutesBefore(15);
    setFormError(null);
    setShowSheet(true);
  };

  const openEditSheet = (evt: ScheduleEvent) => {
    setEditingId(evt.id);
    setTitle(evt.title);
    setDate(evt.date);
    setStartTime(evt.startTime);
    setEndTime(evt.endTime);
    setLocation(evt.location);
    setCategory(evt.category);
    setDescription(evt.description);
    const recurring = Boolean(evt.repeatDays && evt.repeatDays.length > 0);
    setIsRecurring(recurring);
    setRepeatDays(recurring ? [...(evt.repeatDays || [])] : [getDayOfWeekFromISO(evt.date)]);
    setReminderMinutesBefore(evt.reminderMinutesBefore ?? 0);
    setFormError(null);
    setShowSheet(true);
  };

  const toggleRepeatDay = (day: number) => {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
    setFormError(null);
  };

  const handleToggleEventComplete = (evt: ScheduleEvent, targetDate = selectedDate) => {
    if (evt.repeatDays && evt.repeatDays.length > 0) {
      const current = evt.completedDates || [];
      const exists = current.includes(targetDate);
      onSaveEvent({
        ...evt,
        completedDates: exists
          ? current.filter((d) => d !== targetDate)
          : [...current, targetDate],
      });
    } else {
      onSaveEvent({ ...evt, completed: !evt.completed });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    if (endTime <= startTime) {
      setFormError('Jam selesai harus lebih akhir dari jam mulai.');
      return;
    }
    if (isRecurring && repeatDays.length === 0) {
      setFormError('Pilih minimal satu hari untuk jadwal berulang mingguan.');
      return;
    }

    const existing = editingId ? events.find((ev) => ev.id === editingId) : undefined;
    onSaveEvent({
      id: editingId || `evt-${Date.now()}`,
      title: cleanTitle,
      date: date || selectedDate,
      startTime,
      endTime,
      location: location.trim(),
      category,
      description: description.trim(),
      completed: existing ? existing.completed : false,
      repeatDays: isRecurring ? [...repeatDays].sort((a, b) => a - b) : undefined,
      completedDates: isRecurring ? existing?.completedDates || [] : undefined,
      reminderMinutesBefore,
    });

    if (!isRecurring) {
      const nextDate = date || selectedDate;
      setSelectedDate(nextDate);
      setAnchorDate(nextDate);
    }
    setShowSheet(false);
  };

  const getEventsForDate = (iso: string) =>
    events
      .filter((e) => eventOccursOnDate(e, iso))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-24 lg:pb-10">
      {/* Header & View Switcher Card */}
      <div className="rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-4 sm:p-6 space-y-4">
        {/* Row 1: Title + Primary CTA & Reminder Toggle */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9]">
              Jadwal &amp; Kalender
            </h1>
            <p className="text-sm text-[#666E67] dark:text-[#99A39B] mt-0.5">
              {viewMode === 'bulanan' ? monthTitle : formatDateLong(selectedDate)}
              {weekSummary.total > 0 && viewMode !== 'bulanan' && (
                <span className="text-xs text-[#666E67] dark:text-[#8E9890]">
                  {' '}
                  · Minggu ini{' '}
                  <span className="font-mono tabular-nums font-semibold text-[#356857] dark:text-[#88CBB1]">
                    {weekSummary.done}/{weekSummary.total}
                  </span>{' '}
                  selesai
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleNotifications}
              className={`min-h-[42px] px-3 rounded-2xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                notificationsEnabled
                  ? 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6]'
                  : 'bg-white/80 dark:bg-[#232B27] text-[#666E67] dark:text-[#99A39B]'
              }`}
              title="Aktifkan atau matikan pengingat jadwal otomatis"
            >
              {notificationsEnabled ? (
                <Bell className="w-4 h-4" />
              ) : (
                <BellOff className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {notificationsEnabled ? 'Pengingat Aktif' : 'Pengingat Mati'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => openNewEventSheet()}
              className="min-h-[42px] px-4 rounded-2xl bg-[#356857] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#295345] whitespace-nowrap cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Agenda</span>
            </button>
          </div>
        </div>

        {/* Row 2: View Mode Switcher + Period Navigator */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex items-center p-1 rounded-2xl bg-white/80 dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8">
            {(
              [
                { id: 'harian', label: 'Harian' },
                { id: 'mingguan', label: 'Mingguan' },
                { id: 'bulanan', label: 'Bulanan' },
              ] as { id: CalendarMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === tab.id
                    ? 'bg-[#356857] text-white'
                    : 'text-[#555E57] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/80 dark:bg-[#232B27] text-[#232824] dark:text-[#ECEFE9] hover:bg-white dark:hover:bg-[#2C3631] cursor-pointer"
              aria-label="Periode sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAnchorDate(today);
                setSelectedDate(today);
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/80 dark:bg-[#232B27] text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-white dark:hover:bg-[#2C3631] cursor-pointer whitespace-nowrap"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-white/80 dark:bg-[#232B27] text-[#232824] dark:text-[#ECEFE9] hover:bg-white dark:hover:bg-[#2C3631] cursor-pointer"
              aria-label="Periode berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Color Legend (Subtle unboxed dots) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#666E67] dark:text-[#99A39B]">
          {CATEGORIES.map((cat) => (
            <span key={cat} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${CATEGORY_STYLES[cat].dot}`} />
              <span>{cat}</span>
            </span>
          ))}
        </div>

        {/* 7-Day Interactive Strip (shown in Harian view) */}
        {viewMode === 'harian' && (
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {weekDates.map((d) => {
              const isSelected = d.iso === selectedDate;
              const dateEvts = getEventsForDate(d.iso);
              const uniqueCats = Array.from(new Set(dateEvts.map((e) => e.category))).slice(0, 3);
              return (
                <button
                  key={d.iso}
                  type="button"
                  onClick={() => setSelectedDate(d.iso)}
                  className={`min-h-[66px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#356857] text-white dark:bg-[#88CBB1] dark:text-[#141816] shadow-xs'
                      : d.isToday
                        ? 'bg-white dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] ring-1 ring-[#356857]/40'
                        : 'bg-white/65 dark:bg-[#151A17] text-[#4F5852] dark:text-[#99A39B] hover:bg-white dark:hover:bg-[#222A25]'
                  }`}
                >
                  <span className="text-[11px] font-medium opacity-80">{d.dayShort}</span>
                  <span className="text-base font-bold font-mono tabular-nums">{d.dayNum}</span>
                  <div className="flex items-center gap-1 h-1.5">
                    {uniqueCats.map((cat) => (
                      <span
                        key={cat}
                        className={`h-1.5 w-1.5 rounded-full ${
                          isSelected
                            ? 'bg-white/85 dark:bg-[#141816]/75'
                            : CATEGORY_STYLES[cat].dot
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* VIEW CONTENT */}
      <AnimatePresence mode="wait" initial={false}>
        {viewMode === 'harian' && (
          <motion.div
            key="view-harian"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start"
          >
            {/* Daily Timeline Column */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
                  Linimasa Kegiatan ({dayEvents.length})
                </h2>
              </div>

              {dayEvents.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-10 text-center space-y-3">
                  <CalendarDays className="w-8 h-8 text-[#858D86] mx-auto" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
                      Belum ada jadwal untuk tanggal ini
                    </p>
                    <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                      Atur agenda sekali jalan atau jadwal kuliah berulang mingguan lengkap dengan pengingat.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openNewEventSheet()}
                    className="min-h-[42px] px-4 rounded-2xl bg-[#356857] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#295345] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Jadwal</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {dayEvents.map((evt) => {
                    const doneToday = isEventCompletedOnDate(evt, selectedDate);
                    const catStyle = CATEGORY_STYLES[evt.category];
                    const recurringLabel =
                      evt.repeatDays && evt.repeatDays.length > 0
                        ? `Setiap ${evt.repeatDays.map((d) => DAY_NAME_MAP[d]).join(', ')}`
                        : null;
                    const durationLabel = formatDurationMinutes(evt.startTime, evt.endTime);
                    const isOngoing =
                      selectedDate === today &&
                      !doneToday &&
                      nowMinutes >= parseTimeToMinutes(evt.startTime) &&
                      nowMinutes < parseTimeToMinutes(evt.endTime);
                    const isNextUp = !isOngoing && evt.id === nextUpcomingEventId;

                    return (
                      <div
                        key={evt.id}
                        className={`rounded-3xl bg-white dark:bg-[#1E2421] border p-4 sm:p-5 transition-all hover:border-[#356857]/30 dark:hover:border-[#88CBB1]/30 ${
                          isOngoing
                            ? 'border-[#356857] dark:border-[#88CBB1] ring-1 ring-[#356857]/20'
                            : 'border-[#2A261F]/8 dark:border-white/8'
                        } ${doneToday ? 'opacity-65' : ''}`}
                      >
                        <div className="flex items-start gap-3.5">
                          {/* Monospace Time Block */}
                          <div className="w-[64px] shrink-0 pt-0.5 text-left">
                            <p className="font-mono text-sm font-semibold tabular-nums text-[#356857] dark:text-[#88CBB1]">
                              {evt.startTime}
                            </p>
                            <p className="font-mono text-xs tabular-nums text-[#7C857E] dark:text-[#8B978F]">
                              {evt.endTime}
                            </p>
                            {durationLabel && (
                              <p className="mt-1 font-mono text-[11px] tabular-nums text-[#858D86]">
                                {durationLabel}
                              </p>
                            )}
                          </div>

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                {(isOngoing || isNextUp) && (
                                  <p className="text-[11px] font-semibold text-[#356857] dark:text-[#88CBB1] mb-0.5">
                                    {isOngoing ? 'Sedang berlangsung sekarang' : 'Agenda berikutnya'}
                                  </p>
                                )}
                                <div className="flex items-center gap-2">
                                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${catStyle.dot}`} />
                                  <h3
                                    className={`text-[15px] font-semibold font-display ${
                                      doneToday
                                        ? 'line-through text-[#858D86]'
                                        : 'text-[#232824] dark:text-[#ECEFE9]'
                                    }`}
                                  >
                                    {evt.title}
                                  </h3>
                                </div>
                              </div>

                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.88 }}
                                onClick={() => handleToggleEventComplete(evt)}
                                className="-m-2 p-2.5 flex items-center justify-center shrink-0 cursor-pointer"
                                aria-label={doneToday ? 'Tandai belum selesai' : 'Tandai selesai'}
                              >
                                <span
                                  className={`h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                                    doneToday
                                      ? 'bg-[#356857] border-[#356857] dark:bg-[#88CBB1] dark:border-[#88CBB1] text-white dark:text-[#141816]'
                                      : 'border-[#A7AEA8] dark:border-[#5D6A62] hover:border-[#356857]'
                                  }`}
                                >
                                  {doneToday && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                                </span>
                              </motion.button>
                            </div>

                            {evt.description && (
                              <p className="text-sm text-[#555E57] dark:text-[#B0BCB4] leading-relaxed">
                                {evt.description}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#666E67] dark:text-[#99A39B]">
                              <span className={`font-medium ${catStyle.text}`}>{evt.category}</span>
                              {evt.location && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5" />
                                    {evt.location}
                                  </span>
                                </>
                              )}
                              {recurringLabel && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1 text-[#356857] dark:text-[#88CBB1] font-medium">
                                    <Repeat className="w-3.5 h-3.5" />
                                    {recurringLabel}
                                  </span>
                                </>
                              )}
                              {evt.reminderMinutesBefore && evt.reminderMinutesBefore > 0 ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1">
                                    <Bell className="w-3.5 h-3.5" />
                                    {evt.reminderMinutesBefore} mnt sebelum
                                  </span>
                                </>
                              ) : null}
                            </div>

                            <div className="pt-2 flex flex-wrap items-center gap-2">
                              {!doneToday && (
                                <button
                                  type="button"
                                  onClick={() => onStartFocus(evt.title)}
                                  className="min-h-[36px] px-3 rounded-xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                                >
                                  <Timer className="w-3.5 h-3.5" />
                                  <span>Mulai Fokus</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditSheet(evt)}
                                className="min-h-[36px] px-3 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#353D37] dark:text-[#D5DED8] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E7E1D4] dark:hover:bg-[#2E3832] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Ubah</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteEvent(evt.id)}
                                className="min-h-[36px] px-3 rounded-xl text-[#B04437] dark:text-[#F09E93] hover:bg-[#FBECE9] dark:hover:bg-[#3A201E] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Side: Tasks due on selected date */}
            <aside className="rounded-3xl bg-[#F1EDE4]/85 dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
                  Tenggat Tugas Tanggal Ini
                </h2>
                <span className="text-xs font-mono tabular-nums text-[#666E67] dark:text-[#99A39B]">
                  {dayTasks.length}
                </span>
              </div>

              {dayTasks.length === 0 ? (
                <p className="text-xs text-[#666E67] dark:text-[#99A39B] leading-relaxed py-2">
                  Tidak ada tenggat tugas pada tanggal yang dipilih.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {dayTasks.map((t) => (
                    <li
                      key={t.id}
                      className="rounded-2xl bg-white dark:bg-[#151A17] p-3 flex items-start gap-2.5 border border-[#2A261F]/6 dark:border-white/6"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(t)}
                        className="-m-2 p-2.5 flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label="Tandai tugas selesai"
                      >
                        <span
                          className={`h-5 w-5 rounded-full border-2 flex items-center justify-center ${
                            t.completed
                              ? 'bg-[#356857] border-[#356857] text-white'
                              : 'border-[#A7AEA8] dark:border-[#5D6A62]'
                          }`}
                        >
                          {t.completed && <Check className="w-3 h-3 stroke-[2.5]" />}
                        </span>
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium leading-snug ${
                            t.completed
                              ? 'line-through text-[#858D86]'
                              : 'text-[#232824] dark:text-[#ECEFE9]'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[11px] text-[#666E67] dark:text-[#99A39B] mt-0.5">
                          {t.category} · Prioritas {t.priority}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
          </motion.div>
        )}

        {viewMode === 'mingguan' && (
          <motion.div
            key="view-mingguan"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3"
          >
            {weekDates.map((d) => {
              const evts = getEventsForDate(d.iso);
              const isSelected = d.iso === selectedDate;
              return (
                <div
                  key={d.iso}
                  className={`rounded-3xl bg-white dark:bg-[#1E2421] border p-3.5 flex flex-col gap-2.5 min-h-[168px] xl:min-h-[320px] transition-colors ${
                    d.isToday
                      ? 'border-[#356857] dark:border-[#88CBB1]'
                      : isSelected
                        ? 'border-[#356857]/40 dark:border-[#88CBB1]/40'
                        : 'border-[#2A261F]/8 dark:border-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 pb-2 border-b border-[#2A261F]/6 dark:border-white/6">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.iso);
                        setViewMode('harian');
                      }}
                      className="text-left cursor-pointer"
                    >
                      <p className="text-[11px] font-medium text-[#666E67] dark:text-[#99A39B]">
                        {d.dayShort}
                      </p>
                      <p
                        className={`text-lg font-bold font-mono tabular-nums ${
                          d.isToday
                            ? 'text-[#356857] dark:text-[#88CBB1]'
                            : 'text-[#232824] dark:text-[#ECEFE9]'
                        }`}
                      >
                        {d.dayNum}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewEventSheet(d.iso)}
                      className="h-8 w-8 rounded-xl bg-[#FAF8F4] dark:bg-[#252D28] text-[#666E67] dark:text-[#99A39B] hover:text-[#356857] dark:hover:text-[#88CBB1] flex items-center justify-center cursor-pointer"
                      aria-label={`Tambah jadwal pada ${d.iso}`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {evts.length === 0 ? (
                    <p className="text-[11px] text-[#858D86] dark:text-[#748078] my-auto text-center py-4">
                      Kosong
                    </p>
                  ) : (
                    <div className="space-y-2 flex-1">
                      {evts.map((evt) => {
                        const catStyle = CATEGORY_STYLES[evt.category];
                        const done = isEventCompletedOnDate(evt, d.iso);
                        return (
                          <button
                            key={evt.id}
                            type="button"
                            onClick={() => openEditSheet(evt)}
                            className={`w-full text-left rounded-2xl p-2.5 border transition-opacity cursor-pointer ${
                              catStyle.softBg
                            } ${catStyle.subtleBorder} ${done ? 'opacity-55' : ''}`}
                          >
                            <p className="font-mono text-[10px] font-semibold tabular-nums text-[#555E57] dark:text-[#B4BEB7]">
                              {evt.startTime}–{evt.endTime}
                            </p>
                            <p
                              className={`text-xs font-semibold mt-0.5 line-clamp-2 ${
                                done
                                  ? 'line-through text-[#666E67]'
                                  : 'text-[#232824] dark:text-[#ECEFE9]'
                              }`}
                            >
                              {evt.title}
                            </p>
                            {evt.location && (
                              <p className="text-[10px] text-[#666E67] dark:text-[#99A39B] truncate mt-0.5">
                                {evt.location}
                              </p>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </motion.div>
        )}

        {viewMode === 'bulanan' && (
          <motion.div
            key="view-bulanan"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-start"
          >
            {/* Monthly Calendar Grid */}
            <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-4 sm:p-5 space-y-3">
              <div className="grid grid-cols-7 gap-1 text-center">
                {WEEKDAYS.map((wd) => (
                  <div
                    key={wd.day}
                    className="py-1.5 text-xs font-medium text-[#666E67] dark:text-[#99A39B]"
                  >
                    {wd.label}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {monthCells.map((cell) => {
                  const cellEvts = getEventsForDate(cell.iso);
                  const isSelected = cell.iso === selectedDate;
                  const cats = Array.from(new Set(cellEvts.map((e) => e.category))).slice(0, 3);
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      onClick={() => setSelectedDate(cell.iso)}
                      className={`min-h-[62px] sm:min-h-[78px] rounded-2xl p-2 flex flex-col items-start justify-between text-left border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#356857] text-white border-[#356857] dark:bg-[#88CBB1] dark:text-[#141816] dark:border-[#88CBB1]'
                          : cell.isToday
                            ? 'bg-[#E6F0EB]/60 dark:bg-[#1D342C]/60 border-[#356857]/40 text-[#232824] dark:text-[#ECEFE9]'
                            : cell.inCurrentMonth
                              ? 'bg-[#FAF8F4] dark:bg-[#161B18] border-transparent hover:border-[#2A261F]/12 dark:hover:border-white/12 text-[#232824] dark:text-[#ECEFE9]'
                              : 'bg-transparent border-transparent text-[#A5ACA6] dark:text-[#556058]'
                      }`}
                    >
                      <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums">
                        {cell.dayNum}
                      </span>

                      <div className="w-full space-y-1">
                        {cellEvts.length > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            {cats.map((cat) => (
                              <span
                                key={cat}
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isSelected
                                    ? 'bg-white/85 dark:bg-[#141816]/75'
                                    : CATEGORY_STYLES[cat].dot
                                }`}
                              />
                            ))}
                            {cellEvts.length > 0 && (
                              <span className="hidden sm:inline font-mono text-[10px] opacity-75">
                                {cellEvts.length}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Detail Sidebar in Month View */}
            <aside className="rounded-3xl bg-[#F1EDE4]/85 dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold font-display text-[#232824] dark:text-[#ECEFE9]">
                    {formatDateLong(selectedDate)}
                  </h2>
                  <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5">
                    {dayEvents.length} agenda terjadwal
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openNewEventSheet(selectedDate)}
                  className="min-h-[36px] px-3 rounded-xl bg-[#356857] text-white text-xs font-medium inline-flex items-center gap-1 hover:bg-[#295345] cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              </div>

              {dayEvents.length === 0 ? (
                <p className="text-xs text-[#666E67] dark:text-[#99A39B] py-4 text-center">
                  Belum ada kegiatan pada tanggal ini.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dayEvents.map((evt) => {
                    const catStyle = CATEGORY_STYLES[evt.category];
                    const done = isEventCompletedOnDate(evt, selectedDate);
                    return (
                      <div
                        key={evt.id}
                        className="rounded-2xl bg-white dark:bg-[#151A17] border border-[#2A261F]/6 dark:border-white/6 p-3.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => handleToggleEventComplete(evt, selectedDate)}
                              className="-m-2 p-2.5 flex items-center justify-center shrink-0 cursor-pointer"
                              aria-label={done ? 'Tandai belum selesai' : 'Tandai selesai'}
                            >
                              <span
                                className={`h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                                  done
                                    ? 'bg-[#356857] border-[#356857] dark:bg-[#88CBB1] dark:border-[#88CBB1] text-white dark:text-[#141816]'
                                    : 'border-[#A7AEA8] dark:border-[#5D6A62] hover:border-[#356857]'
                                }`}
                              >
                                {done && <Check className="w-3 h-3 stroke-[2.8]" />}
                              </span>
                            </button>
                            <span className={`h-2 w-2 rounded-full shrink-0 ${catStyle.dot}`} />
                            <p
                              className={`text-sm font-semibold truncate ${
                                done
                                  ? 'line-through text-[#858D86]'
                                  : 'text-[#232824] dark:text-[#ECEFE9]'
                              }`}
                            >
                              {evt.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openEditSheet(evt)}
                            className="text-xs text-[#356857] dark:text-[#88CBB1] hover:underline shrink-0 cursor-pointer"
                          >
                            Ubah
                          </button>
                        </div>
                        <p className="text-xs font-mono tabular-nums text-[#666E67] dark:text-[#99A39B] pl-7">
                          {evt.startTime}–{evt.endTime} · {evt.category}
                          {evt.location ? ` · ${evt.location}` : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Schedule Event Bottom Sheet */}
      {showSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSheet(false);
          }}
        >
          <div className="w-full sm:max-w-md max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] shadow-2xl border border-[#2A261F]/10 dark:border-white/10 overflow-hidden">
            <div className="sm:hidden w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto mt-3 shrink-0" />
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#2A261F]/8 dark:border-white/8 shrink-0">
              <h2 className="text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                {editingId ? 'Ubah Jadwal' : 'Agenda Jadwal Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowSheet(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#666E67] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Tutup form jadwal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto pb-safe">
              {formError && (
                <p className="rounded-xl bg-[#FBECE9] dark:bg-[#3A201E] text-[#8E2A2A] dark:text-[#F5B4B4] px-3.5 py-2.5 text-xs">
                  {formError}
                </p>
              )}

              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                  Nama Kegiatan
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Kuliah Kalkulus / Belajar Mandiri"
                  className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                    {isRecurring ? 'Mulai Tanggal' : 'Tanggal'}
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                    Kategori
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as NoteCategory)}
                    className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                    <Clock className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                    Mulai
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => {
                      setStartTime(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm font-mono tabular-nums text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                    <Clock className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                    Selesai
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => {
                      setEndTime(e.target.value);
                      setFormError(null);
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm font-mono tabular-nums text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                  />
                </div>
              </div>

              {conflictingEvent && (
                <div className="rounded-2xl bg-[#F6EFE2] dark:bg-[#2F271B] text-[#735124] dark:text-[#E8CB9E] px-3.5 py-2.5 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Waktu ini beririsan dengan <strong>{conflictingEvent.title}</strong> (
                    <span className="font-mono tabular-nums">
                      {conflictingEvent.startTime}–{conflictingEvent.endTime}
                    </span>
                    ). Anda tetap bisa menyimpannya jika memang bersamaan.
                  </span>
                </div>
              )}

              {/* Recurring Weekly Selector */}
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#EBE6DB] dark:bg-[#252D28]">
                  <button
                    type="button"
                    onClick={() => setIsRecurring(false)}
                    className={`min-h-[38px] rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                      !isRecurring
                        ? 'bg-white dark:bg-[#171C19] text-[#232824] dark:text-[#ECEFE9] shadow-xs'
                        : 'text-[#666E67] dark:text-[#99A39B]'
                    }`}
                  >
                    Sekali Saja
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRecurring(true)}
                    className={`min-h-[38px] rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      isRecurring
                        ? 'bg-white dark:bg-[#171C19] text-[#232824] dark:text-[#ECEFE9] shadow-xs'
                        : 'text-[#666E67] dark:text-[#99A39B]'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    <span>Berulang Mingguan</span>
                  </button>
                </div>

                {isRecurring && (
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEKDAYS.map((wd) => {
                      const active = repeatDays.includes(wd.day);
                      return (
                        <button
                          key={wd.day}
                          type="button"
                          onClick={() => toggleRepeatDay(wd.day)}
                          className={`min-h-[40px] rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#356857] text-white dark:bg-[#88CBB1] dark:text-[#141816]'
                              : 'bg-white dark:bg-[#141816] text-[#666E67] dark:text-[#99A39B]'
                          }`}
                        >
                          {wd.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Reminder Selector */}
              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                  <Bell className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                  Pengingat Otomatis
                </label>
                <select
                  value={reminderMinutesBefore}
                  onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                >
                  {REMINDER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                  Lokasi / Tautan Kelas (Opsional)
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Contoh: Ruang B-204 atau Perpustakaan"
                  className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                  Keterangan Singkat (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Materi atau perlengkapan yang perlu dibawa..."
                  className="w-full rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 p-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-2xl bg-[#356857] text-white text-sm font-medium hover:bg-[#295345] transition-colors cursor-pointer"
              >
                {editingId ? 'Simpan Perubahan' : 'Tambahkan ke Jadwal'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
