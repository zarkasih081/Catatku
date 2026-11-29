import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Home,
  BookOpen,
  CheckSquare,
  Calendar,
  Timer,
  Footprints,
  Sun,
  Moon,
  Settings,
  Play,
  Pause,
  Bell,
  Search,
  RotateCcw,
  Plus,
  Mic,
  Camera,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  Note,
  NoteCategory,
  PomodoroSession,
  ScheduleEvent,
  TabId,
  Task,
  WorkoutSession,
} from './types';
import {
  DEFAULT_SETTINGS,
  createInitialNotes,
  createInitialSchedule,
  createInitialSessions,
  createInitialTasks,
  createInitialWorkouts,
  getTodayISO,
} from './data/seedData';
import { useLocalStorageState } from './hooks/useLocalStore';
import { useWorkoutTracker } from './hooks/useWorkoutTracker';
import { useModalKey } from './hooks/useModalKey';
import { formatTimerSeconds, playSoftChime, toLocalISODate } from './utils/formatters';
import { HomeDashboardView } from './components/HomeDashboardView';
import { NotesView } from './components/NotesView';
import { TasksView } from './components/TasksView';
import {
  ScheduleView,
  eventOccursOnDate,
  isEventCompletedOnDate,
} from './components/ScheduleView';
import { PomodoroView } from './components/PomodoroView';
import { SportsView } from './components/SportsView';
import { VoiceCaptureModal } from './components/VoiceCaptureModal';
import { PhotoScanModal } from './components/PhotoScanModal';
import { SettingsModal } from './components/SettingsModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { validateBackupPayload } from './utils/backupValidation';
import { formatDurationClock, formatPace } from './utils/geo';

const NAV_ITEMS: {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'catatan', label: 'Catatan', icon: BookOpen },
  { id: 'tugas', label: 'Tugas', icon: CheckSquare },
  { id: 'jadwal', label: 'Jadwal', icon: Calendar },
  { id: 'fokus', label: 'Fokus', icon: Timer },
  { id: 'olahraga', label: 'Olahraga', icon: Footprints },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('beranda');
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [mobileCreateOpen, setMobileCreateOpen] = useState(false);
  const quickCreateRef = useRef<HTMLDivElement | null>(null);

  // QuickSearch deep-link target states
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);
  const [initialScheduleDate, setInitialScheduleDate] = useState<string | null>(null);
  const [initialWorkoutId, setInitialWorkoutId] = useState<string | null>(null);

  // Local offline-first stores
  const [notes, setNotes] = useLocalStorageState<Note[]>('catatku_notes_v1', createInitialNotes);
  const [tasks, setTasks] = useLocalStorageState<Task[]>('catatku_tasks_v1', createInitialTasks);
  const [schedule, setSchedule] = useLocalStorageState<ScheduleEvent[]>(
    'catatku_schedule_v1',
    createInitialSchedule
  );
  const [sessions, setSessions] = useLocalStorageState<PomodoroSession[]>(
    'catatku_sessions_v1',
    createInitialSessions
  );
  const [workouts, setWorkouts] = useLocalStorageState<WorkoutSession[]>(
    'catatku_workouts_v1',
    createInitialWorkouts
  );
  const [settings, setSettings] = useLocalStorageState<AppSettings>(
    'catatku_settings_v1',
    () => DEFAULT_SETTINGS
  );
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Selected note (auto-select first on large screens)
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      return notes[0]?.id ?? null;
    }
    return null;
  });

  // Modals & toast
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; onUndo?: () => void } | null>(null);
  const [activeReminder, setActiveReminder] = useState<{
    key: string;
    title: string;
    startTime: string;
    location: string;
  } | null>(null);
  const [firedReminderKeys, setFiredReminderKeys] = useState<string[]>([]);

  // Global Pomodoro timer state
  const [pomMode, setPomMode] = useState<'focus' | 'break'>('focus');
  const [pomSecondsLeft, setPomSecondsLeft] = useState(() => settings.focusMinutes * 60);
  const [pomRunning, setPomRunning] = useState(false);
  const [pomLabel, setPomLabel] = useState('Belajar Mandiri');

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    setToast({ message, onUndo });
  }, []);

  // Global persistent GPS & indoor workout tracker (survives tab switches)
  const workoutTracker = useWorkoutTracker(showToast);

  useModalKey(mobileCreateOpen, () => setMobileCreateOpen(false));

  // Close desktop Quick-Create popover on click-outside or Escape
  useEffect(() => {
    if (!quickCreateOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (quickCreateRef.current && !quickCreateRef.current.contains(e.target as Node)) {
        setQuickCreateOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickCreateOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [quickCreateOpen]);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.onUndo ? 5200 : 3200;
    const t = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Global keyboard shortcut: Ctrl+K / Cmd+K for Quick Search
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Sync browser tab title while Pomodoro timer is running
  useEffect(() => {
    const defaultTitle = 'CatatKu — Catatan & Jadwal Belajar';
    if (pomRunning) {
      document.title = `${formatTimerSeconds(pomSecondsLeft)} · ${
        pomMode === 'focus' ? 'Fokus' : 'Istirahat'
      } · CatatKu`;
    } else {
      document.title = defaultTitle;
    }
    return () => {
      document.title = defaultTitle;
    };
  }, [pomRunning, pomSecondsLeft, pomMode]);

  // Listen for Google Maps Platform Demo Key quota exhaustion events
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Sync Tailwind dark class and browser theme-color meta with settings.theme
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.theme === 'dark' ? '#141816' : '#FAF8F4');
    }
  }, [settings.theme]);

  // Global Pomodoro interval
  useEffect(() => {
    if (!pomRunning) return;
    const interval = window.setInterval(() => {
      setPomSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!settings.autoStartNextPhase) {
            setPomRunning(false);
          }
          if (settings.soundEnabled) playSoftChime();
          if (pomMode === 'focus') {
            const newSession: PomodoroSession = {
              id: `pom-${Date.now()}`,
              label: pomLabel || 'Sesi Fokus',
              durationMinutes: settings.focusMinutes,
              completedAt: new Date().toISOString(),
            };
            setSessions((curr) => [newSession, ...curr]);
            setPomMode('break');
            showToast(`Sesi fokus ${settings.focusMinutes} menit selesai! Waktunya istirahat.`);
            return settings.breakMinutes * 60;
          } else {
            setPomMode('focus');
            showToast('Waktu istirahat selesai. Siap lanjut sesi fokus berikutnya!');
            return settings.focusMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [
    pomRunning,
    pomMode,
    pomLabel,
    settings.focusMinutes,
    settings.breakMinutes,
    settings.soundEnabled,
    settings.autoStartNextPhase,
    setSessions,
  ]);

  // Automatic Schedule Reminder Checker (checks every 30 seconds)
  useEffect(() => {
    if (settings.notificationsEnabled === false) return;

    const checkReminders = () => {
      const now = new Date();
      const todayISO = getTodayISO();
      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      for (const evt of schedule) {
        if (!evt.reminderMinutesBefore || evt.reminderMinutesBefore <= 0) continue;
        if (!eventOccursOnDate(evt, todayISO)) continue;
        if (isEventCompletedOnDate(evt, todayISO)) continue;

        const [h, m] = evt.startTime.split(':').map(Number);
        if (Number.isNaN(h) || Number.isNaN(m)) continue;
        const startMinutes = h * 60 + m;
        const diff = startMinutes - nowMinutes;

        if (diff >= 0 && diff <= evt.reminderMinutesBefore) {
          const reminderKey = `${evt.id}_${todayISO}`;
          if (!firedReminderKeys.includes(reminderKey)) {
            setFiredReminderKeys((prev) => [...prev, reminderKey]);
            setActiveReminder({
              key: reminderKey,
              title: evt.title,
              startTime: evt.startTime,
              location: evt.location,
            });
            if (settings.soundEnabled) playSoftChime();
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification(`Pengingat Jadwal: ${evt.title}`, {
                  body: `Dimulai pukul ${evt.startTime}${evt.location ? ` · ${evt.location}` : ''}`,
                  icon: '/pwa-192x192.png',
                });
              } catch {
                // Fallback banner already displayed
              }
            }
            break;
          }
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [schedule, settings.notificationsEnabled, settings.soundEnabled, firedReminderKeys]);

  const handleToggleNotifications = async () => {
    const nextEnabled = settings.notificationsEnabled === false;
    if (nextEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // In-app reminder banner still works
      }
    }
    setSettings((s) => ({ ...s, notificationsEnabled: nextEnabled }));
    showToast(nextEnabled ? 'Pengingat jadwal otomatis diaktifkan.' : 'Pengingat jadwal dimatikan.');
  };

  // Today summary metrics (local timezone-safe)
  const todayStats = useMemo(() => {
    const today = getTodayISO();
    const pendingTasks = tasks.filter((t) => !t.completed).length;
    const upcomingToday = schedule
      .filter((e) => eventOccursOnDate(e, today) && !isEventCompletedOnDate(e, today))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    const nextEvt = upcomingToday[0] || null;
    const focusMinutesToday = sessions
      .filter((s) => toLocalISODate(new Date(s.completedAt)) === today)
      .reduce((sum, s) => sum + s.durationMinutes, 0);

    return {
      pendingTasks,
      nextEventTitle: nextEvt ? nextEvt.title : null,
      nextEventTime: nextEvt ? nextEvt.startTime : null,
      focusMinutesToday,
    };
  }, [tasks, schedule, sessions]);

  // Note CRUD handlers
  const handleCreateNote = (overrides?: Partial<Note>) => {
    const now = new Date().toISOString();
    const newNote: Note = {
      id: `note-${Date.now()}`,
      title: overrides?.title ?? '',
      content: overrides?.content ?? '',
      category: overrides?.category ?? 'Belajar',
      tint: overrides?.tint ?? 'netral',
      pinned: false,
      checklistItems: overrides?.checklistItems ?? [],
      sourceType: overrides?.sourceType ?? 'text',
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [newNote, ...prev]);
    setSelectedNoteId(newNote.id);
    setActiveTab('catatan');
    setQuickCreateOpen(false);
  };

  const handleUpdateNote = (updated: Note) => {
    setNotes((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
  };

  const handleDeleteNote = (id: string) => {
    const removed = notes.find((n) => n.id === id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (removed) {
      showToast('Catatan dihapus.', () => {
        setNotes((prev) => (prev.some((n) => n.id === removed.id) ? prev : [removed, ...prev]));
        setSelectedNoteId(removed.id);
      });
    } else {
      showToast('Catatan dihapus.');
    }
  };

  // Promote a note checklist item directly into TasksView
  const handlePromoteChecklistToTask = (text: string, sourceNote: Note) => {
    const newTask: Task = {
      id: `task-${Date.now()}`,
      title: text,
      notes: `Dari ceklis catatan "${sourceNote.title || 'Catatan Tanpa Judul'}".`,
      priority: 'sedang',
      dueDate: getTodayISO(),
      category: sourceNote.category,
      completed: false,
      subtasks: [],
      linkedNoteId: sourceNote.id,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    showToast(`"${text}" ditambahkan ke Tugas Harian.`);
  };

  // Quick-add task from Beranda
  const handleQuickAddTaskFromHome = (title: string) => {
    const newTask: Task = {
      id: `task-${Date.now()}`,
      title,
      notes: '',
      priority: 'sedang',
      dueDate: getTodayISO(),
      category: 'Belajar',
      completed: false,
      subtasks: [],
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    showToast('Tugas baru ditambahkan.');
  };

  // Convert a task directly into a ScheduleEvent block
  const handleScheduleTask = (task: Task) => {
    const today = getTodayISO();
    const targetDate = task.dueDate >= today ? task.dueDate : today;
    const now = new Date();
    const nextHour = Math.min(21, Math.max(8, now.getHours() + 1));
    const startTime = `${String(nextHour).padStart(2, '0')}:00`;
    const endTime = `${String(Math.min(22, nextHour + 1)).padStart(2, '0')}:00`;
    const evt: ScheduleEvent = {
      id: `evt-task-${Date.now()}`,
      title: task.title,
      date: targetDate,
      startTime,
      endTime,
      location: 'Sesi Tugas Mandiri',
      category: task.category,
      description: task.notes || `Dijadwalkan dari Tugas Harian (Prioritas ${task.priority}).`,
      completed: false,
      reminderMinutesBefore: 15,
    };
    setSchedule((prev) => [...prev, evt]);
    showToast(`Tugas dijadwalkan pukul ${startTime}–${endTime} di tab Jadwal.`);
  };

  // Export a saved workout log into a structured note in NotesView
  const handleSaveWorkoutToNote = (w: WorkoutSession) => {
    const lines = [
      `Tanggal: ${w.date}`,
      `Jarak: ${w.distanceKm.toFixed(2)} km`,
      `Durasi: ${formatDurationClock(w.durationSeconds)}`,
      w.avgPaceMinPerKm !== null ? `Pace Rata-rata: ${formatPace(w.avgPaceMinPerKm)} /km` : null,
      `Estimasi Kalori: ${w.calories} kkal`,
      `Kondisi Tubuh: ${w.mood}`,
      w.locationLabel ? `Lokasi / Rute: ${w.locationLabel}` : null,
      '',
      w.notes
        ? `Catatan Evaluasi:\n${w.notes}`
        : 'Catatan Evaluasi:\n(Tambahkan refleksi latihan Anda di sini)',
    ].filter((line): line is string => line !== null);

    handleCreateNote({
      title: `Jurnal Olahraga: ${w.title}`,
      content: lines.join('\n'),
      category: 'Harian',
      tint: 'sage',
      sourceType: 'text',
    });
    showToast('Ringkasan olahraga disimpan ke Catatan.');
  };

  // Voice capture integration
  const handleInsertVoiceText = (text: string, suggestedTitle?: string, createNew?: boolean) => {
    const active = notes.find((n) => n.id === selectedNoteId);
    if (!createNew && active) {
      handleUpdateNote({
        ...active,
        content: active.content ? `${active.content}\n\n${text}` : text,
        updatedAt: new Date().toISOString(),
      });
      showToast('Teks suara disisipkan ke catatan aktif.');
    } else {
      handleCreateNote({
        title: suggestedTitle || 'Catatan Suara',
        content: text,
        sourceType: 'voice',
        tint: 'sage',
      });
      showToast('Catatan suara baru berhasil disimpan.');
    }
  };

  // Photo scan integration
  const handleSaveScannedNote = (
    result: {
      title: string;
      category: NoteCategory;
      content: string;
      checklistSuggestions: string[];
    },
    appendToActive: boolean
  ) => {
    const active = notes.find((n) => n.id === selectedNoteId);
    if (appendToActive && active) {
      handleUpdateNote({
        ...active,
        content: active.content ? `${active.content}\n\n${result.content}` : result.content,
        updatedAt: new Date().toISOString(),
      });
      showToast('Hasil scan foto disisipkan ke catatan aktif.');
    } else {
      handleCreateNote({
        title: result.title || 'Hasil Scan Catatan',
        category: result.category,
        content: result.content,
        checklistItems: result.checklistSuggestions.map((item, idx) => ({
          id: `chk-scan-${Date.now()}-${idx}`,
          text: item,
          checked: false,
        })),
        sourceType: 'scan',
        tint: 'biru',
      });
      showToast('Catatan hasil scan foto berhasil disimpan.');
    }
  };

  // Start Pomodoro linked to a note/task/event
  const handleStartLinkedFocus = (label: string) => {
    setPomLabel(label);
    setPomMode('focus');
    setPomSecondsLeft(settings.focusMinutes * 60);
    setPomRunning(true);
    setActiveTab('fokus');
    showToast(`Timer fokus dimulai: ${label}`);
  };

  // Backup export & import
  const handleExportBackup = () => {
    const payload = {
      app: 'CatatKu',
      exportedAt: new Date().toISOString(),
      notes,
      tasks,
      schedule,
      sessions,
      workouts,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `catatku-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Cadangan data berhasil diunduh.');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const raw = await file.text();
      const parsed: unknown = JSON.parse(raw);
      const result = validateBackupPayload(parsed);

      if (!result.hasAnyValidData) {
        showToast('Berkas cadangan tidak valid.');
        return;
      }

      if (result.notes) setNotes(result.notes);
      if (result.tasks) setTasks(result.tasks);
      if (result.schedule) setSchedule(result.schedule);
      if (result.sessions) setSessions(result.sessions);
      if (result.workouts) setWorkouts(result.workouts);
      if (result.settingsPatch) {
        setSettings((curr) => ({ ...DEFAULT_SETTINGS, ...curr, ...result.settingsPatch }));
      }

      if (result.skippedCount > 0) {
        showToast(
          `Pemulihan selesai: ${result.restoredCount} item dipulihkan, ${result.skippedCount} item tidak valid dilewati.`
        );
      } else {
        showToast(`Pemulihan selesai: ${result.restoredCount} item dipulihkan.`);
      }
      setSettingsOpen(false);
    } catch {
      showToast('Berkas cadangan tidak valid.');
    }
  };

  const pomTotalSeconds =
    (pomMode === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60;
  const activeTabLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Beranda';

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#FAF8F4] dark:bg-[#141816] text-[#232824] dark:text-[#ECEFE9]">
      {/* Desktop Soft Premium Navigation Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-[272px] shrink-0 border-r border-[#2A261F]/8 dark:border-white/8 bg-[#F1EDE4] dark:bg-[#191F1C] px-4 py-6 justify-between sticky top-0 h-screen">
        <div className="space-y-5">
          {/* Brand Identity */}
          <div className="px-2.5 flex items-center gap-3">
            <img
              src="/brand-mark.png"
              alt="Logo CatatKu"
              className="h-9 w-9 rounded-xl shadow-xs ring-1 ring-[#2A261F]/8 dark:ring-white/10"
            />
            <div className="min-w-0">
              <span className="block text-lg font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9] leading-none">
                CatatKu
              </span>
              <span className="block text-[11px] text-[#6B785F] dark:text-[#99A39B] mt-1 truncate">
                Ruang Produktivitas
              </span>
            </div>
          </div>

          {/* Search & Quick Create */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/85 dark:bg-[#222925] border border-[#2A261F]/8 dark:border-white/8 text-xs text-[#666E67] dark:text-[#99A39B] hover:border-[#356857]/40 flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
                <span>Cari cepat...</span>
              </span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded-md bg-[#F1EDE4] dark:bg-[#2B342F] text-[#555E57] dark:text-[#B0BCB4]">
                Ctrl K
              </kbd>
            </button>

            <div ref={quickCreateRef} className="relative">
              <button
                type="button"
                onClick={() => setQuickCreateOpen((v) => !v)}
                aria-expanded={quickCreateOpen}
                className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#356857] hover:bg-[#295345] text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Cepat</span>
              </button>

              <AnimatePresence>
                {quickCreateOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute left-0 right-0 top-[48px] z-30 rounded-2xl bg-white dark:bg-[#222925] border border-[#2A261F]/10 dark:border-white/10 shadow-xl p-1.5 space-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleCreateNote()}
                      className="w-full min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#2B342F] flex items-center gap-2.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                      <span>Catatan Baru</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickCreateOpen(false);
                        setVoiceModalOpen(true);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#2B342F] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                      <span>Dikte Suara</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickCreateOpen(false);
                        setScanModalOpen(true);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-xl text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#2B342F] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                      <span>Scan Foto Catatan</span>
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setQuickCreateOpen(false);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center gap-3 text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] font-semibold shadow-[inset_0_0_0_1px_rgba(53,104,87,0.12)]'
                      : 'text-[#555E57] dark:text-[#99A39B] hover:bg-black/4 dark:hover:bg-white/6 hover:text-[#232824] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'tugas' && todayStats.pendingTasks > 0 && (
                    <span className="ml-auto font-mono text-xs tabular-nums text-[#666E67] dark:text-[#99A39B]">
                      {todayStats.pendingTasks}
                    </span>
                  )}
                  {item.id === 'fokus' && pomRunning && (
                    <span className="ml-auto font-mono text-xs font-semibold tabular-nums text-[#356857] dark:text-[#88CBB1]">
                      {formatTimerSeconds(pomSecondsLeft)}
                    </span>
                  )}
                  {item.id === 'olahraga' && workoutTracker.isTracking && (
                    <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-xs font-semibold tabular-nums text-[#356857] dark:text-[#88CBB1]">
                      <span className="h-2 w-2 rounded-full bg-[#356857] dark:bg-[#88CBB1] animate-pulse" />
                      {formatDurationClock(workoutTracker.elapsedSeconds)}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Controls */}
        <div className="space-y-2.5 pt-4 border-t border-[#2A261F]/8 dark:border-white/8">
          <div className="px-0.5">
            <PWAInstallButton onInstalledToast={showToast} />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
              }
              className="flex-1 min-h-[42px] rounded-2xl bg-white/90 dark:bg-[#222925] border border-[#2A261F]/8 dark:border-white/8 px-3 text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-white dark:hover:bg-[#2A332E] transition-colors cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#D9B47C]" />
              ) : (
                <Moon className="w-4 h-4 text-[#6B785F]" />
              )}
              <span>{settings.theme === 'dark' ? 'Terang' : 'Gelap'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[42px] min-w-[42px] rounded-2xl bg-white/90 dark:bg-[#222925] border border-[#2A261F]/8 dark:border-white/8 flex items-center justify-center text-[#353D37] dark:text-[#D5DED8] hover:bg-white dark:hover:bg-[#2A332E] transition-colors cursor-pointer"
              aria-label="Pengaturan"
              title="Pengaturan & Cadangan"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Viewport Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Google Maps Platform Demo Key Quota Banner */}
        {gmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Mobile Compact Top App Bar (54px) */}
        <header className="lg:hidden sticky top-0 z-30 h-[54px] px-4 bg-[#FAF8F4]/92 dark:bg-[#141816]/92 backdrop-blur-md border-b border-[#2A261F]/8 dark:border-white/8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/brand-mark.png"
              alt="CatatKu"
              className="h-7 w-7 rounded-lg shrink-0 ring-1 ring-[#2A261F]/8 dark:ring-white/10"
            />
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-base font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9] whitespace-nowrap shrink-0">
                CatatKu
              </span>
              <span className="text-[#858D86] text-xs" aria-hidden="true">
                ·
              </span>
              <span className="text-xs font-medium text-[#356857] dark:text-[#88CBB1] truncate">
                {activeTabLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <PWAInstallButton compact onInstalledToast={showToast} />
            <button
              type="button"
              onClick={() => setMobileCreateOpen(true)}
              className="min-h-[38px] min-w-[38px] mr-0.5 flex items-center justify-center rounded-full bg-[#356857] text-white hover:bg-[#295345] transition-colors cursor-pointer"
              aria-label="Buat catatan, tugas, atau agenda baru"
            >
              <Plus className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setQuickSearchOpen(true)}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full text-[#353D37] dark:text-[#D5DED8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Pencarian cepat"
            >
              <Search className="w-[19px] h-[19px]" />
            </button>
            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
              }
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full text-[#353D37] dark:text-[#D5DED8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Ganti tema terang atau gelap"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-[19px] h-[19px]" />
              ) : (
                <Moon className="w-[19px] h-[19px]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full text-[#353D37] dark:text-[#D5DED8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Pengaturan"
            >
              <Settings className="w-[19px] h-[19px]" />
            </button>
          </div>
        </header>

        {/* Active Schedule Reminder Banner */}
        {activeReminder && (
          <div className="px-4 lg:px-8 pt-3">
            <div className="max-w-6xl mx-auto rounded-2xl bg-[#F6EFE2] dark:bg-[#2F271B] text-[#735124] dark:text-[#E8CB9E] px-4 py-2.5 flex items-center justify-between gap-3 border border-[#9E733B]/20">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="w-4 h-4 shrink-0" />
                <p className="text-xs sm:text-sm font-medium truncate">
                  Pengingat: <strong>{activeReminder.title}</strong> pukul{' '}
                  <span className="font-mono tabular-nums">{activeReminder.startTime}</span>
                  {activeReminder.location ? ` · ${activeReminder.location}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveReminder(null)}
                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl hover:bg-black/10 cursor-pointer shrink-0"
                aria-label="Tutup pengingat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active Global Mini Pomodoro Bar (only when running & viewing another tab) */}
        {pomRunning && activeTab !== 'fokus' && (
          <div className="px-4 lg:px-8 pt-3">
            <div className="max-w-6xl mx-auto rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] px-4 py-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('fokus')}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
              >
                <Timer className="w-4 h-4 shrink-0" />
                <span className="font-mono text-sm font-bold tabular-nums">
                  {formatTimerSeconds(pomSecondsLeft)}
                </span>
                <span className="text-xs font-medium truncate opacity-90">
                  {pomMode === 'focus' ? pomLabel : 'Sedang Istirahat'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPomRunning((r) => !r)}
                className="min-h-[34px] px-3 rounded-xl bg-white/85 dark:bg-[#142B23] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {pomRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{pomRunning ? 'Jeda' : 'Lanjut'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Global Mini Live Workout Bar (when GPS/indoor tracking & viewing another tab) */}
        {workoutTracker.isTracking && activeTab !== 'olahraga' && (
          <div className="px-4 lg:px-8 pt-3">
            <div className="max-w-6xl mx-auto rounded-2xl bg-[#356857] dark:bg-[#1E3E33] text-white dark:text-[#DCEFE6] px-4 py-2 flex items-center justify-between gap-3 shadow-xs">
              <button
                type="button"
                onClick={() => setActiveTab('olahraga')}
                className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#A8E6CF] animate-pulse shrink-0" />
                <Footprints className="w-4 h-4 shrink-0" />
                <span className="font-mono text-sm font-bold tabular-nums">
                  {formatDurationClock(workoutTracker.elapsedSeconds)}
                </span>
                <span className="text-xs font-medium truncate opacity-90">
                  {workoutTracker.selectedType === 'latihan'
                    ? `Latihan · ${workoutTracker.indoorSets} set`
                    : `${workoutTracker.distanceKm.toFixed(2)} km · Pelacakan aktif`}
                </span>
              </button>
              <button
                type="button"
                onClick={workoutTracker.togglePause}
                className="min-h-[34px] px-3 rounded-xl bg-white/18 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                {workoutTracker.isPaused ? (
                  <Play className="w-3.5 h-3.5" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
                <span>{workoutTracker.isPaused ? 'Lanjut' : 'Jeda'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Main Active Tab Content with Smooth Micro-Transition */}
        <main className="flex-1 px-4 lg:px-8 py-5 lg:py-7 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="h-full"
            >
              {activeTab === 'beranda' && (
                <HomeDashboardView
                  notes={notes}
                  tasks={tasks}
                  schedule={schedule}
                  sessions={sessions}
                  workouts={workouts}
                  dailyFocusGoalMinutes={settings.dailyFocusGoalMinutes ?? 90}
                  weeklyDistanceGoalKm={settings.weeklyDistanceGoalKm ?? 15}
                  pomRunning={pomRunning}
                  pomFormattedTime={formatTimerSeconds(pomSecondsLeft)}
                  onSwitchTab={setActiveTab}
                  onSelectNote={(noteId) => {
                    setSelectedNoteId(noteId);
                    setActiveTab('catatan');
                  }}
                  onCreateNote={() => handleCreateNote()}
                  onOpenVoice={() => setVoiceModalOpen(true)}
                  onOpenScan={() => setScanModalOpen(true)}
                  onToggleTask={(task) => {
                    setTasks((prev) =>
                      prev.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t))
                    );
                  }}
                  onStartFocus={(label) => handleStartLinkedFocus(label)}
                  onQuickAddTask={handleQuickAddTaskFromHome}
                />
              )}

              {activeTab === 'catatan' && (
                <div className="h-[calc(100dvh-138px)] lg:h-[calc(100dvh-56px)]">
                  <NotesView
                    notes={notes}
                    selectedNoteId={selectedNoteId}
                    onSelectNote={setSelectedNoteId}
                    onCreateNote={() => handleCreateNote()}
                    onUpdateNote={handleUpdateNote}
                    onDeleteNote={handleDeleteNote}
                    onOpenVoice={() => setVoiceModalOpen(true)}
                    onOpenScan={() => setScanModalOpen(true)}
                    onStartFocus={(label) => handleStartLinkedFocus(label)}
                    onPromoteChecklistToTask={handlePromoteChecklistToTask}
                    onSwitchTab={setActiveTab}
                    todayStats={todayStats}
                    onToast={showToast}
                  />
                </div>
              )}

              {activeTab === 'tugas' && (
                <TasksView
                  tasks={tasks}
                  notes={notes}
                  highlightedTaskId={highlightedTaskId}
                  onClearHighlight={() => setHighlightedTaskId(null)}
                  onAddTask={(task) => {
                    setTasks((prev) => [task, ...prev]);
                    showToast('Tugas harian baru ditambahkan.');
                  }}
                  onUpdateTask={(updated) => {
                    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                  }}
                  onDeleteTask={(id) => {
                    const removed = tasks.find((t) => t.id === id);
                    setTasks((prev) => prev.filter((t) => t.id !== id));
                    if (removed) {
                      showToast('Tugas dihapus.', () => {
                        setTasks((prev) =>
                          prev.some((t) => t.id === removed.id) ? prev : [removed, ...prev]
                        );
                      });
                    } else {
                      showToast('Tugas dihapus.');
                    }
                  }}
                  onStartFocus={(label) => handleStartLinkedFocus(label)}
                  onOpenLinkedNote={(noteId) => {
                    setSelectedNoteId(noteId);
                    setActiveTab('catatan');
                  }}
                  onScheduleTask={handleScheduleTask}
                />
              )}

              {activeTab === 'jadwal' && (
                <ScheduleView
                  events={schedule}
                  tasks={tasks}
                  notificationsEnabled={settings.notificationsEnabled !== false}
                  initialSelectedDate={initialScheduleDate}
                  onClearInitialDate={() => setInitialScheduleDate(null)}
                  onToggleNotifications={handleToggleNotifications}
                  onSaveEvent={(evt) => {
                    setSchedule((prev) => {
                      const exists = prev.some((e) => e.id === evt.id);
                      return exists
                        ? prev.map((e) => (e.id === evt.id ? evt : e))
                        : [...prev, evt];
                    });
                    showToast('Jadwal berhasil disimpan.');
                  }}
                  onDeleteEvent={(id) => {
                    const removed = schedule.find((e) => e.id === id);
                    setSchedule((prev) => prev.filter((e) => e.id !== id));
                    if (removed) {
                      showToast('Agenda jadwal dihapus.', () => {
                        setSchedule((prev) =>
                          prev.some((e) => e.id === removed.id) ? prev : [...prev, removed]
                        );
                      });
                    } else {
                      showToast('Agenda jadwal dihapus.');
                    }
                  }}
                  onToggleTask={(task) => {
                    setTasks((prev) =>
                      prev.map((t) => (t.id === task.id ? { ...t, completed: !t.completed } : t))
                    );
                  }}
                  onStartFocus={(label) => handleStartLinkedFocus(label)}
                />
              )}

              {activeTab === 'fokus' && (
                <PomodoroView
                  mode={pomMode}
                  secondsLeft={pomSecondsLeft}
                  totalSeconds={pomTotalSeconds}
                  isRunning={pomRunning}
                  focusLabel={pomLabel}
                  settings={settings}
                  sessions={sessions}
                  tasks={tasks}
                  notes={notes}
                  onToggleRun={() => setPomRunning((r) => !r)}
                  onReset={() => {
                    setPomRunning(false);
                    setPomSecondsLeft(
                      (pomMode === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60
                    );
                  }}
                  onSwitchMode={(nextMode) => {
                    setPomRunning(false);
                    setPomMode(nextMode);
                    setPomSecondsLeft(
                      (nextMode === 'focus' ? settings.focusMinutes : settings.breakMinutes) * 60
                    );
                  }}
                  onChangeLabel={setPomLabel}
                  onApplyPreset={(focusMin, breakMin) => {
                    setSettings((s) => ({ ...s, focusMinutes: focusMin, breakMinutes: breakMin }));
                    setPomRunning(false);
                    setPomMode('focus');
                    setPomSecondsLeft(focusMin * 60);
                  }}
                  onToggleSound={() =>
                    setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
                  }
                  onToggleAutoStart={() =>
                    setSettings((s) => ({ ...s, autoStartNextPhase: !s.autoStartNextPhase }))
                  }
                />
              )}

              {activeTab === 'olahraga' && (
                <SportsView
                  workouts={workouts}
                  weeklyGoalKm={settings.weeklyDistanceGoalKm ?? 15}
                  tracker={workoutTracker}
                  darkMode={settings.theme === 'dark'}
                  initialViewingWorkoutId={initialWorkoutId}
                  onClearInitialViewingWorkout={() => setInitialWorkoutId(null)}
                  onUpdateWeeklyGoalKm={(goalKm) =>
                    setSettings((s) => ({ ...s, weeklyDistanceGoalKm: goalKm }))
                  }
                  onAddWorkout={(workout) => {
                    setWorkouts((prev) => [workout, ...prev]);
                    showToast('Catatan olahraga berhasil disimpan.');
                  }}
                  onDeleteWorkout={(id) => {
                    const removed = workouts.find((w) => w.id === id);
                    setWorkouts((prev) => prev.filter((w) => w.id !== id));
                    if (removed) {
                      showToast('Catatan olahraga dihapus.', () => {
                        setWorkouts((prev) =>
                          prev.some((w) => w.id === removed.id) ? prev : [removed, ...prev]
                        );
                      });
                    } else {
                      showToast('Catatan olahraga dihapus.');
                    }
                  }}
                  onScheduleWorkout={(evt) => {
                    setSchedule((prev) => [...prev, evt]);
                    showToast('Jadwal olahraga berikutnya ditambahkan ke tab Jadwal.');
                  }}
                  onSaveWorkoutToNote={handleSaveWorkoutToNote}
                  onToast={showToast}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (6 Clear Destinations with Live Status Dots) */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#F1EDE4]/95 dark:bg-[#191F1C]/95 backdrop-blur-md border-t border-[#2A261F]/8 dark:border-white/8 pb-safe"
      >
        <div className="grid grid-cols-6 h-16 items-center px-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showLiveDot =
              (item.id === 'fokus' && pomRunning) ||
              (item.id === 'olahraga' && workoutTracker.isTracking);
            const showPendingDot = item.id === 'tugas' && todayStats.pendingTasks > 0 && !isActive;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className="min-h-[48px] px-0.5 flex flex-col items-center justify-center gap-1 cursor-pointer"
              >
                <span
                  className={`relative h-7 w-full max-w-[44px] rounded-full flex items-center justify-center transition-colors ${
                    isActive
                      ? 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6]'
                      : 'text-[#666E67] dark:text-[#99A39B]'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" />
                  {showLiveDot && (
                    <span className="absolute top-1 right-1.5 h-2 w-2 rounded-full bg-[#356857] dark:bg-[#88CBB1] animate-pulse ring-2 ring-[#F1EDE4] dark:ring-[#191F1C]" />
                  )}
                  {showPendingDot && (
                    <span className="absolute top-1 right-1.5 h-1.5 w-1.5 rounded-full bg-[#A2743B] dark:bg-[#D9B47C]" />
                  )}
                </span>
                <span
                  className={`text-[11px] leading-none tracking-tight whitespace-nowrap ${
                    isActive
                      ? 'font-semibold text-[#232824] dark:text-[#ECEFE9]'
                      : 'font-medium text-[#666E67] dark:text-[#99A39B]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Quick-Create Bottom Sheet */}
      {mobileCreateOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Buat cepat"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileCreateOpen(false);
          }}
        >
          <div className="w-full rounded-t-3xl bg-[#FAF8F4] dark:bg-[#1B221F] border-t border-[#2A261F]/10 dark:border-white/10 shadow-2xl px-5 pt-3 pb-6 pb-safe space-y-3">
            <div className="w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto" />
            <div className="flex items-center justify-between pt-1">
              <h2 className="text-base font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                Buat Cepat
              </h2>
              <button
                type="button"
                onClick={() => setMobileCreateOpen(false)}
                className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#666E67] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Tutup menu buat cepat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileCreateOpen(false);
                  handleCreateNote();
                }}
                className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
                <span>Catatan Baru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileCreateOpen(false);
                  setVoiceModalOpen(true);
                }}
                className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
              >
                <Mic className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
                <span>Dikte Suara</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileCreateOpen(false);
                  setScanModalOpen(true);
                }}
                className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
                <span>Scan Foto</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileCreateOpen(false);
                  setActiveTab('tugas');
                }}
                className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
              >
                <CheckSquare className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
                <span>Kelola Tugas</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileCreateOpen(false);
                  setActiveTab('jadwal');
                }}
                className="col-span-2 min-h-[48px] rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] px-3.5 flex items-center justify-center gap-2 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
                <span>Buka Jadwal & Agenda</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <VoiceCaptureModal
        open={voiceModalOpen}
        hasActiveNote={Boolean(selectedNoteId && notes.some((n) => n.id === selectedNoteId))}
        onClose={() => setVoiceModalOpen(false)}
        onInsertText={handleInsertVoiceText}
      />

      <PhotoScanModal
        open={scanModalOpen}
        hasActiveNote={Boolean(selectedNoteId && notes.some((n) => n.id === selectedNoteId))}
        onClose={() => setScanModalOpen(false)}
        onSaveScannedNote={handleSaveScannedNote}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        dataSummary={{
          notes: notes.length,
          tasks: tasks.length,
          schedule: schedule.length,
          sessions: sessions.length,
          workouts: workouts.length,
        }}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={setSettings}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        onToast={showToast}
      />

      <QuickSearchModal
        open={quickSearchOpen}
        notes={notes}
        tasks={tasks}
        schedule={schedule}
        workouts={workouts}
        onClose={() => setQuickSearchOpen(false)}
        onSelectNote={(noteId) => {
          setSelectedNoteId(noteId);
          setActiveTab('catatan');
        }}
        onSelectTask={(taskId) => {
          setHighlightedTaskId(taskId);
          setActiveTab('tugas');
        }}
        onSelectScheduleDate={(dateISO) => {
          setInitialScheduleDate(dateISO);
          setActiveTab('jadwal');
        }}
        onSelectWorkout={(workoutId) => {
          setInitialWorkoutId(workoutId);
          setActiveTab('olahraga');
        }}
        onQuickCreateNote={() => handleCreateNote()}
        onOpenVoice={() => setVoiceModalOpen(true)}
        onOpenScan={() => setScanModalOpen(true)}
      />

      {/* Clean Animated Toast Notification with Optional Undo */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.message}
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#232824] dark:bg-[#ECEFE9] text-[#FAF8F4] dark:text-[#141816] px-4 py-2.5 text-xs font-medium shadow-xl flex items-center gap-3 max-w-[92vw]"
          >
            <span className="truncate">{toast.message}</span>
            {toast.onUndo && (
              <button
                type="button"
                onClick={() => {
                  toast.onUndo?.();
                  setToast(null);
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#88CBB1] dark:text-[#356857] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Urungkan</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offline PWA Banner */}
      <OfflineIndicator />
    </div>
  );
}
