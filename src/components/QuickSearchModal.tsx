import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  BookOpen,
  CheckSquare,
  Calendar,
  Footprints,
  ArrowRight,
  Plus,
  Mic,
  Camera,
} from 'lucide-react';
import type { Note, ScheduleEvent, Task, WorkoutSession } from '../types';
import { formatDateShort, formatRelativeTime } from '../utils/formatters';

interface QuickSearchModalProps {
  open: boolean;
  notes: Note[];
  tasks: Task[];
  schedule: ScheduleEvent[];
  workouts: WorkoutSession[];
  onClose: () => void;
  onSelectNote: (noteId: string) => void;
  onSelectTask: (taskId: string) => void;
  onSelectScheduleDate: (dateISO: string) => void;
  onSelectWorkout: (workoutId: string) => void;
  onQuickCreateNote: () => void;
  onOpenVoice: () => void;
  onOpenScan: () => void;
}

interface SearchItem {
  id: string;
  kind: 'catatan' | 'tugas' | 'jadwal' | 'olahraga';
  title: string;
  subtitle: string;
  action: () => void;
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  open,
  notes,
  tasks,
  schedule,
  workouts,
  onClose,
  onSelectNote,
  onSelectTask,
  onSelectScheduleDate,
  onSelectWorkout,
  onQuickCreateNote,
  onOpenVoice,
  onOpenScan,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const results = useMemo<SearchItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchItem[] = [];

    for (const n of notes) {
      if (
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.category.toLowerCase().includes(q)
      ) {
        list.push({
          id: `note-${n.id}`,
          kind: 'catatan',
          title: n.title || 'Catatan Tanpa Judul',
          subtitle: `${n.category} · Diubah ${formatRelativeTime(n.updatedAt)}`,
          action: () => {
            onSelectNote(n.id);
            onClose();
          },
        });
      }
    }

    for (const t of tasks) {
      if (
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.notes.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q)
      ) {
        list.push({
          id: `task-${t.id}`,
          kind: 'tugas',
          title: t.title,
          subtitle: `${t.completed ? 'Selesai' : 'Aktif'} · ${t.category} · Tenggat ${formatDateShort(t.dueDate)}`,
          action: () => {
            onSelectTask(t.id);
            onClose();
          },
        });
      }
    }

    for (const e of schedule) {
      if (
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.location.toLowerCase().includes(q) ||
        e.description.toLowerCase().includes(q)
      ) {
        list.push({
          id: `evt-${e.id}`,
          kind: 'jadwal',
          title: e.title,
          subtitle: `${e.startTime}–${e.endTime}${e.location ? ` · ${e.location}` : ''} · ${e.category}`,
          action: () => {
            onSelectScheduleDate(e.date);
            onClose();
          },
        });
      }
    }

    for (const w of workouts) {
      if (
        !q ||
        w.title.toLowerCase().includes(q) ||
        w.notes.toLowerCase().includes(q) ||
        (w.locationLabel && w.locationLabel.toLowerCase().includes(q))
      ) {
        list.push({
          id: `wrk-${w.id}`,
          kind: 'olahraga',
          title: w.title,
          subtitle: `${w.distanceKm.toFixed(2)} km · ${w.calories} kkal · ${formatDateShort(w.date)}`,
          action: () => {
            onSelectWorkout(w.id);
            onClose();
          },
        });
      }
    }

    return list.slice(0, q ? 18 : 8);
  }, [
    query,
    notes,
    tasks,
    schedule,
    workouts,
    onSelectNote,
    onSelectTask,
    onSelectScheduleDate,
    onSelectWorkout,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i + 1) % results.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        e.preventDefault();
        results[activeIndex].action();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, results, activeIndex, onClose]);

  if (!open) return null;

  const getKindIcon = (kind: SearchItem['kind']) => {
    switch (kind) {
      case 'catatan':
        return BookOpen;
      case 'tugas':
        return CheckSquare;
      case 'jadwal':
        return Calendar;
      case 'olahraga':
        return Footprints;
    }
  };

  const getKindLabel = (kind: SearchItem['kind']) => {
    switch (kind) {
      case 'catatan':
        return 'Catatan';
      case 'tugas':
        return 'Tugas';
      case 'jadwal':
        return 'Jadwal';
      case 'olahraga':
        return 'Olahraga';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 backdrop-blur-xs pt-12 sm:pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian cepat CatatKu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] shadow-2xl border border-[#2A261F]/10 dark:border-white/10 overflow-hidden">
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#2A261F]/8 dark:border-white/8 bg-white dark:bg-[#1E2421]">
          <Search className="w-5 h-5 text-[#356857] dark:text-[#88CBB1] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan, tugas, jadwal, atau riwayat olahraga..."
            className="flex-1 min-h-[40px] bg-transparent text-sm sm:text-base text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full flex items-center justify-center text-[#666E67] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Tutup pencarian"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Actions Strip when query is empty */}
        {!query.trim() && (
          <div className="px-4 py-2.5 bg-[#F1EDE4] dark:bg-[#161B18] border-b border-[#2A261F]/8 dark:border-white/8 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => {
                onClose();
                onQuickCreateNote();
              }}
              className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-[#222925] text-xs font-medium text-[#232824] dark:text-[#ECEFE9] inline-flex items-center gap-1.5 border border-[#2A261F]/8 dark:border-white/8 hover:border-[#356857] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
              <span>Catatan Baru</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenVoice();
              }}
              className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-[#222925] text-xs font-medium text-[#232824] dark:text-[#ECEFE9] inline-flex items-center gap-1.5 border border-[#2A261F]/8 dark:border-white/8 hover:border-[#356857] whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
              <span>Dikte Suara</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenScan();
              }}
              className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-[#222925] text-xs font-medium text-[#232824] dark:text-[#ECEFE9] inline-flex items-center gap-1.5 border border-[#2A261F]/8 dark:border-white/8 hover:border-[#356857] whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
              <span>Scan Foto</span>
            </button>
          </div>
        )}

        {/* Results */}
        <div className="max-h-[58vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                Tidak ada hasil untuk &ldquo;{query}&rdquo;
              </p>
              <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                Coba kata kunci lain untuk mencari di seluruh ruang belajar Anda.
              </p>
            </div>
          ) : (
            <ul className="space-y-1">
              {results.map((item, idx) => {
                const Icon = getKindIcon(item.kind);
                const selected = idx === activeIndex;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={item.action}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`w-full text-left rounded-2xl px-3.5 py-2.5 flex items-center gap-3 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#DFECE6] dark:bg-[#1E3E33]'
                          : 'hover:bg-black/4 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="h-9 w-9 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#356857] dark:text-[#88CBB1] flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9] truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#666E67] dark:text-[#99A39B] truncate">
                          {getKindLabel(item.kind)} · {item.subtitle}
                        </p>
                      </div>
                      <ArrowRight
                        className={`w-4 h-4 shrink-0 transition-opacity ${
                          selected ? 'opacity-90 text-[#356857] dark:text-[#88CBB1]' : 'opacity-25'
                        }`}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Keyboard hint footer */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2 border-t border-[#2A261F]/8 dark:border-white/8 text-[11px] text-[#666E67] dark:text-[#99A39B]">
          <span>Gunakan panah ↑↓ dan Enter untuk membuka</span>
          <span className="font-mono">Esc untuk tutup</span>
        </div>
      </div>
    </div>
  );
};
