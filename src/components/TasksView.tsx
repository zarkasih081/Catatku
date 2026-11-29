import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  Check,
  Trash2,
  Timer,
  Flag,
  ChevronDown,
  ChevronUp,
  FileText,
  Calendar,
  CalendarPlus,
  Edit3,
  Search,
  X,
  CheckCircle2,
  ArrowUpDown,
} from 'lucide-react';
import type { Note, NoteCategory, Task, TaskPriority } from '../types';
import { getTodayISO } from '../data/seedData';
import { formatDateShort } from '../utils/formatters';
import { CATEGORY_STYLES } from '../utils/categoryTheme';
import { useModalKey } from '../hooks/useModalKey';

interface TasksViewProps {
  tasks: Task[];
  notes: Note[];
  highlightedTaskId?: string | null;
  onClearHighlight?: () => void;
  onAddTask: (task: Task) => void;
  onUpdateTask: (task: Task) => void;
  onDeleteTask: (id: string) => void;
  onStartFocus: (label: string, taskId: string) => void;
  onOpenLinkedNote: (noteId: string) => void;
  onScheduleTask: (task: Task) => void;
}

type TaskFilter = 'semua' | 'hari-ini' | 'tinggi' | 'selesai';
type TaskSort = 'tenggat' | 'prioritas';

const CATEGORIES: NoteCategory[] = ['Kuliah', 'Belajar', 'Harian', 'Ide'];

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; textClass: string; iconClass: string }
> = {
  tinggi: {
    label: 'Prioritas Tinggi',
    textClass: 'text-[#B04437] dark:text-[#F09E93]',
    iconClass: 'text-[#B04437] dark:text-[#F09E93]',
  },
  sedang: {
    label: 'Prioritas Sedang',
    textClass: 'text-[#9E733B] dark:text-[#E5C185]',
    iconClass: 'text-[#9E733B] dark:text-[#E5C185]',
  },
  rendah: {
    label: 'Prioritas Rendah',
    textClass: 'text-[#6B785F] dark:text-[#A8B899]',
    iconClass: 'text-[#6B785F] dark:text-[#A8B899]',
  },
};

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  notes,
  highlightedTaskId,
  onClearHighlight,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onStartFocus,
  onOpenLinkedNote,
  onScheduleTask,
}) => {
  const today = getTodayISO();
  const [filter, setFilter] = useState<TaskFilter>('semua');
  const [sortBy, setSortBy] = useState<TaskSort>('tenggat');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [notesText, setNotesText] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('sedang');
  const [dueDate, setDueDate] = useState(today);
  const [category, setCategory] = useState<NoteCategory>('Kuliah');
  const [linkedNoteId, setLinkedNoteId] = useState<string>('');

  useModalKey(showAddSheet, () => setShowAddSheet(false));

  useEffect(() => {
    if (!highlightedTaskId) return;
    setFilter('semua');
    setSearchQuery('');
    setExpandedTaskId(highlightedTaskId);
    setActiveHighlightId(highlightedTaskId);
    onClearHighlight?.();
    const timer = window.setTimeout(() => setActiveHighlightId(null), 2800);
    return () => window.clearTimeout(timer);
  }, [highlightedTaskId, onClearHighlight]);

  const completedCount = tasks.filter((t) => t.completed).length;
  const totalCount = tasks.length;
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  const todayPendingCount = tasks.filter((t) => !t.completed && t.dueDate <= today).length;

  const filteredTasks = useMemo(() => {
    const priorityRank: Record<TaskPriority, number> = { tinggi: 0, sedang: 1, rendah: 2 };
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (filter === 'hari-ini') return t.dueDate <= today && !t.completed;
        if (filter === 'tinggi') return t.priority === 'tinggi' && !t.completed;
        if (filter === 'selesai') return t.completed;
        return true;
      })
      .filter(
        (t) =>
          !q ||
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortBy === 'prioritas') {
          if (priorityRank[a.priority] !== priorityRank[b.priority]) {
            return priorityRank[a.priority] - priorityRank[b.priority];
          }
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
        return priorityRank[a.priority] - priorityRank[b.priority];
      });
  }, [tasks, filter, sortBy, searchQuery, today]);

  const openNewTaskSheet = () => {
    setEditingTaskId(null);
    setTitle('');
    setNotesText('');
    setPriority('sedang');
    setDueDate(today);
    setCategory('Kuliah');
    setLinkedNoteId('');
    setShowAddSheet(true);
  };

  const openEditTaskSheet = (task: Task) => {
    setEditingTaskId(task.id);
    setTitle(task.title);
    setNotesText(task.notes);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setCategory(task.category);
    setLinkedNoteId(task.linkedNoteId || '');
    setShowAddSheet(true);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    onAddTask({
      id: `task-${Date.now()}`,
      title: clean,
      notes: '',
      priority: 'sedang',
      dueDate: today,
      category: 'Belajar',
      completed: false,
      subtasks: [],
      createdAt: new Date().toISOString(),
    });
    setQuickTitle('');
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    if (editingTaskId) {
      const existing = tasks.find((t) => t.id === editingTaskId);
      if (existing) {
        onUpdateTask({
          ...existing,
          title: cleanTitle,
          notes: notesText.trim(),
          priority,
          dueDate: dueDate || today,
          category,
          linkedNoteId: linkedNoteId || undefined,
        });
      }
    } else {
      onAddTask({
        id: `task-${Date.now()}`,
        title: cleanTitle,
        notes: notesText.trim(),
        priority,
        dueDate: dueDate || today,
        category,
        completed: false,
        subtasks: [],
        linkedNoteId: linkedNoteId || undefined,
        createdAt: new Date().toISOString(),
      });
    }

    setEditingTaskId(null);
    setTitle('');
    setNotesText('');
    setPriority('sedang');
    setDueDate(today);
    setLinkedNoteId('');
    setShowAddSheet(false);
  };

  const handleToggleSubtask = (task: Task, subId: string) => {
    onUpdateTask({
      ...task,
      subtasks: task.subtasks.map((s) => (s.id === subId ? { ...s, done: !s.done } : s)),
    });
  };

  const handleDeleteSubtask = (task: Task, subId: string) => {
    onUpdateTask({
      ...task,
      subtasks: task.subtasks.filter((s) => s.id !== subId),
    });
  };

  const handleAddSubtask = (task: Task, e: React.FormEvent) => {
    e.preventDefault();
    const text = (subtaskDrafts[task.id] || '').trim();
    if (!text) return;
    onUpdateTask({
      ...task,
      subtasks: [...task.subtasks, { id: `sub-${Date.now()}`, text, done: false }],
    });
    setSubtaskDrafts((prev) => ({ ...prev, [task.id]: '' }));
  };

  const circumference = 2 * Math.PI * 26;
  const strokeDashoffset = circumference - (progressPct / 100) * circumference;

  return (
    <div className="max-w-5xl mx-auto space-y-5 pb-24 lg:pb-10">
      {/* Header + Progress Summary */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-stretch">
        <div className="rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-5 sm:p-6 flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9]">
              Tugas Harian
            </h1>
            <p className="text-sm text-[#666E67] dark:text-[#99A39B]">
              {todayPendingCount > 0
                ? `${todayPendingCount} tugas perlu diselesaikan hari ini`
                : 'Semua tugas hari ini sudah beres — kerja bagus!'}
            </p>
            <div className="pt-0.5 flex items-center gap-2 text-xs text-[#666E67] dark:text-[#99A39B]">
              <span className="font-mono tabular-nums font-semibold text-[#232824] dark:text-[#ECEFE9]">
                {completedCount}/{totalCount} selesai
              </span>
              <span aria-hidden="true">·</span>
              <span>Terhubung ke jadwal & timer fokus</span>
            </div>
          </div>

          <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                className="text-[#E2DCD0] dark:text-[#2A342F]"
              />
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="text-[#356857] dark:text-[#88CBB1] transition-all duration-300"
              />
            </svg>
            <span className="absolute text-xs font-bold font-mono tabular-nums text-[#232824] dark:text-[#ECEFE9]">
              {progressPct}%
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={openNewTaskSheet}
          className="min-h-[56px] md:min-w-[180px] rounded-3xl bg-[#356857] text-white px-6 font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#295345] active:scale-[0.98] transition-all shadow-xs cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>Tambah Tugas</span>
        </button>
      </div>

      {/* Quick Inline Capture + Search */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-2.5">
        <form onSubmit={handleQuickAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Tambah tugas cepat untuk hari ini, lalu tekan Enter..."
            className="flex-1 min-h-[44px] rounded-2xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/10 dark:border-white/10 px-4 text-sm text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857]"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            className="min-h-[44px] px-4 rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-semibold hover:opacity-90 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            Tambah Cepat
          </button>
        </form>

        <div className="relative">
          <Search className="w-4 h-4 text-[#858D86] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari tugas..."
            className="w-full min-h-[44px] rounded-2xl bg-[#F1EDE4] dark:bg-[#1B221F] pl-10 pr-4 text-sm text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857]"
          />
        </div>
      </div>

      {/* Interactive Filter Segmented Tabs + Sort Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'hari-ini', label: 'Hari Ini' },
              { id: 'tinggi', label: 'Prioritas Tinggi' },
              { id: 'selesai', label: 'Selesai' },
            ] as { id: TaskFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`min-h-[40px] px-4 rounded-2xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#232824] text-[#FAF8F4] dark:bg-[#ECEFE9] dark:text-[#141816]'
                  : 'bg-[#F1EDE4] dark:bg-[#1B221F] text-[#555E57] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSortBy((s) => (s === 'tenggat' ? 'prioritas' : 'tenggat'))}
          className="min-h-[40px] px-3.5 rounded-2xl bg-[#F1EDE4] dark:bg-[#1B221F] text-xs font-medium text-[#555E57] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          title="Ubah urutan daftar tugas"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
          <span>Urut: {sortBy === 'tenggat' ? 'Tenggat' : 'Prioritas'}</span>
        </button>
      </div>

      {/* Tasks List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-10 text-center space-y-2.5">
          <CheckCircle2 className="w-8 h-8 text-[#858D86] mx-auto" />
          <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
            Belum ada tugas pada filter ini
          </p>
          <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
            Tambahkan tugas harian baru agar prioritas belajar Anda selalu terjaga.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 divide-y divide-[#2A261F]/6 dark:divide-white/6 overflow-hidden shadow-[0_1px_2px_rgba(35,40,36,0.03)]">
          {filteredTasks.map((task) => {
            const pMeta = PRIORITY_META[task.priority];
            const catStyle = CATEGORY_STYLES[task.category];
            const isExpanded = expandedTaskId === task.id;
            const linkedNote = task.linkedNoteId
              ? notes.find((n) => n.id === task.linkedNoteId)
              : undefined;
            const isOverdue = !task.completed && task.dueDate < today;
            const doneSub = task.subtasks.filter((s) => s.done).length;
            const subPct =
              task.subtasks.length > 0 ? Math.round((doneSub / task.subtasks.length) * 100) : 0;

            return (
              <motion.div
                key={task.id}
                layout="position"
                transition={{ duration: 0.18 }}
                className={`p-4 sm:px-5 transition-colors hover:bg-[#FAF8F4]/60 dark:hover:bg-[#232A26]/60 ${
                  task.completed ? 'opacity-75' : ''
                } ${
                  activeHighlightId === task.id
                    ? 'bg-[#E6F0EB]/60 dark:bg-[#1D342C]/50'
                    : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() => onUpdateTask({ ...task, completed: !task.completed })}
                    className="-m-2 p-2.5 flex items-center justify-center shrink-0 cursor-pointer"
                    aria-label={task.completed ? 'Tandai belum selesai' : 'Tandai selesai'}
                  >
                    <span
                      className={`h-6 w-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                        task.completed
                          ? 'bg-[#356857] border-[#356857] dark:bg-[#88CBB1] dark:border-[#88CBB1] text-white dark:text-[#141816]'
                          : 'border-[#A7AEA8] dark:border-[#5D6A62] hover:border-[#356857]'
                      }`}
                    >
                      {task.completed && (
                        <motion.span
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ duration: 0.16 }}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                        </motion.span>
                      )}
                    </span>
                  </motion.button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                        className="text-left flex-1 min-w-0 cursor-pointer"
                      >
                        <h3
                          className={`text-[15px] font-medium leading-snug transition-colors ${
                            task.completed
                              ? 'line-through text-[#858D86] dark:text-[#76827A]'
                              : 'text-[#232824] dark:text-[#ECEFE9]'
                          }`}
                        >
                          {task.title}
                        </h3>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {!task.completed && (
                          <button
                            type="button"
                            onClick={() => onStartFocus(task.title, task.id)}
                            className="min-h-[38px] px-2.5 rounded-xl text-xs font-medium text-[#356857] dark:text-[#88CBB1] hover:bg-[#DFECE6]/70 dark:hover:bg-[#1E3E33]/70 inline-flex items-center gap-1 cursor-pointer"
                            title="Mulai sesi fokus Pomodoro"
                          >
                            <Timer className="w-4 h-4" />
                            <span className="hidden sm:inline">Fokus</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#666E67] hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
                          aria-label="Lihat detail tugas"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Clean Unboxed Metadata */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#666E67] dark:text-[#99A39B]">
                      <span className={`inline-flex items-center gap-1 font-medium ${pMeta.textClass}`}>
                        <Flag className={`w-3.5 h-3.5 ${pMeta.iconClass}`} />
                        {pMeta.label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isOverdue ? 'text-[#B04437] dark:text-[#F09E93] font-medium' : ''}>
                        <Calendar className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                        {task.dueDate === today ? 'Hari ini' : formatDateShort(task.dueDate)}
                        {isOverdue ? ' (Terlewat)' : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-2 w-2 rounded-full ${catStyle.dot}`} />
                        <span>{task.category}</span>
                      </span>
                      {task.subtasks.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            Sub-tugas {doneSub}/{task.subtasks.length}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Subtle Subtask Progress Indicator */}
                    {task.subtasks.length > 0 && (
                      <div className="mt-2 max-w-[200px] h-1 rounded-full bg-[#F1EDE4] dark:bg-[#252D28] overflow-hidden">
                        <div
                          style={{ width: `${subPct}%` }}
                          className="h-full rounded-full bg-[#356857] dark:bg-[#88CBB1] transition-all duration-300"
                        />
                      </div>
                    )}

                    {/* Expanded Details & Subtasks */}
                    {isExpanded && (
                      <div className="mt-3.5 pt-3.5 border-t border-[#2A261F]/6 dark:border-white/8 space-y-3">
                        {task.notes && (
                          <p className="text-sm text-[#555E57] dark:text-[#B9C4BC] leading-relaxed">
                            {task.notes}
                          </p>
                        )}

                        {linkedNote && (
                          <button
                            type="button"
                            onClick={() => onOpenLinkedNote(linkedNote.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#356857] dark:text-[#88CBB1] hover:underline cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Buka catatan terkait: {linkedNote.title}</span>
                          </button>
                        )}

                        <div className="space-y-1.5">
                          {task.subtasks.map((sub) => (
                            <div key={sub.id} className="flex items-center gap-2 group">
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.85 }}
                                onClick={() => handleToggleSubtask(task, sub.id)}
                                className="-m-2 p-2.5 flex items-center justify-center shrink-0 cursor-pointer"
                                aria-label="Ubah status sub-tugas"
                              >
                                <span
                                  className={`h-5 w-5 rounded-md border flex items-center justify-center transition-colors ${
                                    sub.done
                                      ? 'bg-[#356857] border-[#356857] dark:bg-[#88CBB1] dark:border-[#88CBB1] text-white dark:text-[#141816]'
                                      : 'border-[#A7AEA8] dark:border-[#5D6A62]'
                                  }`}
                                >
                                  {sub.done && <Check className="w-3 h-3 stroke-[2.5]" />}
                                </span>
                              </motion.button>
                              <span
                                className={`flex-1 text-sm ${
                                  sub.done
                                    ? 'line-through text-[#858D86]'
                                    : 'text-[#232824] dark:text-[#ECEFE9]'
                                }`}
                              >
                                {sub.text}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteSubtask(task, sub.id)}
                                className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#858D86] hover:text-[#B04437] hover:bg-[#FBECE9] dark:hover:bg-[#3A201E] cursor-pointer transition-colors"
                                aria-label={`Hapus sub-tugas ${sub.text}`}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}

                          <form
                            onSubmit={(e) => handleAddSubtask(task, e)}
                            className="flex items-center gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={subtaskDrafts[task.id] || ''}
                              onChange={(e) =>
                                setSubtaskDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                              }
                              placeholder="Tambah langkah kecil (sub-tugas)..."
                              className="flex-1 min-h-[40px] rounded-xl bg-[#FAF8F4] dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/10 px-3 text-xs text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                            />
                            <button
                              type="submit"
                              className="min-h-[40px] px-3 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium hover:bg-[#E7E1D4] cursor-pointer"
                            >
                              Tambah
                            </button>
                          </form>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditTaskSheet(task)}
                              className="min-h-[36px] px-3 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#353D37] dark:text-[#D5DED8] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E7E1D4] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Ubah</span>
                            </button>
                            {!task.completed && (
                              <button
                                type="button"
                                onClick={() => onScheduleTask(task)}
                                className="min-h-[36px] px-3 rounded-xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" />
                                <span>Jadwalkan</span>
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task.id)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B04437] dark:text-[#F09E93] hover:underline cursor-pointer py-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus Tugas</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Task Bottom Sheet / Modal */}
      {showAddSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddSheet(false);
          }}
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] shadow-2xl border border-[#2A261F]/10 dark:border-white/10 overflow-hidden">
            <div className="sm:hidden w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto mt-3" />
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#2A261F]/8 dark:border-white/8">
              <h2 className="text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                {editingTaskId ? 'Ubah Tugas Harian' : 'Tugas Harian Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#666E67] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Tutup form tugas"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="p-5 space-y-4 pb-safe">
              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                  Nama Tugas
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Kerjakan latihan soal Kalkulus bab 3"
                  className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                    Tenggat Tanggal
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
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

              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1.5">
                  Prioritas
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['tinggi', 'sedang', 'rendah'] as TaskPriority[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={`min-h-[40px] rounded-xl text-xs font-medium capitalize border transition-colors cursor-pointer ${
                        priority === p
                          ? 'bg-[#DFECE6] dark:bg-[#1E3E33] border-[#356857] dark:border-[#88CBB1] text-[#163B2F] dark:text-[#DCEFE6]'
                          : 'bg-white dark:bg-[#141816] border-transparent text-[#666E67] dark:text-[#99A39B]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {notes.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                    Tautkan ke Catatan (Opsional)
                  </label>
                  <select
                    value={linkedNoteId}
                    onChange={(e) => setLinkedNoteId(e.target.value)}
                    className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                  >
                    <option value="">Tidak ditautkan</option>
                    {notes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title || 'Catatan Tanpa Judul'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#555E57] dark:text-[#99A39B] mb-1">
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={notesText}
                  onChange={(e) => setNotesText(e.target.value)}
                  placeholder="Detail singkat atau pengingat..."
                  className="w-full rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 p-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-2xl bg-[#356857] text-white text-sm font-medium hover:bg-[#295345] transition-colors cursor-pointer"
              >
                {editingTaskId ? 'Simpan Perubahan' : 'Simpan Tugas'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
