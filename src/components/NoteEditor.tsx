import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Pin,
  Trash2,
  Mic,
  Camera,
  Sparkles,
  ListChecks,
  Plus,
  Check,
  Clock,
  Timer,
  Loader2,
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Copy,
  Printer,
  Download,
  Heading2,
  List,
  CheckSquare,
  Maximize2,
  Minimize2,
  MoreHorizontal,
} from 'lucide-react';
import type { Note, NoteCategory, NoteTint } from '../types';
import { countWords, formatDateLong, formatRelativeTime } from '../utils/formatters';
import { requestNoteQuiz, requestNoteSummary } from '../utils/aiClient';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { FlashcardsPanel } from './FlashcardsPanel';
import { ConfirmDialog } from './ConfirmDialog';

interface NoteEditorProps {
  note: Note;
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  onUpdate: (updated: Note) => void;
  onDelete: (id: string) => void;
  onBack?: () => void;
  onOpenVoice: () => void;
  onOpenScan: () => void;
  onStartFocus: (label: string, noteId: string) => void;
  onPromoteChecklistToTask: (text: string, note: Note) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: NoteCategory[] = ['Kuliah', 'Belajar', 'Harian', 'Ide'];

const TINT_OPTIONS: { id: NoteTint; label: string; dotClass: string; surfaceClass: string }[] = [
  {
    id: 'netral',
    label: 'Gading',
    dotClass: 'bg-[#EDE8DD] dark:bg-[#2C342F]',
    surfaceClass: 'bg-white dark:bg-[#1E2421]',
  },
  {
    id: 'sage',
    label: 'Sage',
    dotClass: 'bg-[#D3E5DC] dark:bg-[#1E4035]',
    surfaceClass: 'bg-[#F3F8F5] dark:bg-[#18241F]',
  },
  {
    id: 'hangat',
    label: 'Krem',
    dotClass: 'bg-[#F1E2C6] dark:bg-[#41351F]',
    surfaceClass: 'bg-[#FCF7EE] dark:bg-[#221F18]',
  },
  {
    id: 'biru',
    label: 'Langit',
    dotClass: 'bg-[#D6E4F0] dark:bg-[#213346]',
    surfaceClass: 'bg-[#F3F7FA] dark:bg-[#182028]',
  },
  {
    id: 'plum',
    label: 'Beri',
    dotClass: 'bg-[#E9D7E3] dark:bg-[#3D2434]',
    surfaceClass: 'bg-[#FAF3F7] dark:bg-[#231A20]',
  },
];

export const NoteEditor: React.FC<NoteEditorProps> = ({
  note,
  focusMode = false,
  onToggleFocusMode,
  onUpdate,
  onDelete,
  onBack,
  onOpenVoice,
  onOpenScan,
  onStartFocus,
  onPromoteChecklistToTask,
  onToast,
}) => {
  const isOnline = useOnlineStatus();
  const [activeSubTab, setActiveSubTab] = useState<'editor' | 'ringkasan' | 'kuis' | 'flashcard'>('editor');
  const [newCheckText, setNewCheckText] = useState('');
  const [showChecklistInput, setShowChecklistInput] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  // Subtle auto-saved feedback indicator
  const [justSaved, setJustSaved] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  // AI states
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Quiz interactive attempt state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [moreMenuOpen]);

  const activeTint = TINT_OPTIONS.find((t) => t.id === note.tint) || TINT_OPTIONS[0];
  const wordCount = countWords(note.content);
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));

  const patchNote = (partial: Partial<Note>) => {
    onUpdate({
      ...note,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
    setJustSaved(true);
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setJustSaved(false), 2200);
  };

  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newCheckText.trim();
    if (!text) return;
    patchNote({
      checklistItems: [
        ...note.checklistItems,
        { id: `chk-${Date.now()}`, text, checked: false },
      ],
    });
    setNewCheckText('');
  };

  const handleToggleCheck = (id: string) => {
    patchNote({
      checklistItems: note.checklistItems.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      ),
    });
  };

  const handleDeleteCheck = (id: string) => {
    patchNote({
      checklistItems: note.checklistItems.filter((item) => item.id !== id),
    });
  };

  const handleInsertTimestamp = () => {
    const now = new Date();
    const stamp = `[${now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}] `;
    patchNote({
      content: note.content ? `${note.content}\n${stamp}` : stamp,
    });
  };

  const handleInsertSnippet = (prefix: string) => {
    patchNote({
      content: note.content ? `${note.content}\n${prefix}` : prefix,
    });
  };

  const handleCopyFullNote = async () => {
    const checklistBlock =
      note.checklistItems.length > 0
        ? `\n\nDaftar Ceklis:\n${note.checklistItems
            .map((c) => `- [${c.checked ? 'x' : ' '}] ${c.text}`)
            .join('\n')}`
        : '';
    const fullText = `${note.title || 'Catatan Tanpa Judul'}\n\n${note.content}${checklistBlock}`;
    try {
      await navigator.clipboard.writeText(fullText);
      onToast('Isi catatan disalin ke papan klip.');
    } catch {
      onToast('Gagal menyalin otomatis. Anda dapat menyalin langsung dari teks.');
    }
  };

  const handleExportMarkdown = () => {
    const slug = (note.title || 'catatan-catatku')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const sections = [
      `# ${note.title || 'Catatan Tanpa Judul'}`,
      `> Kategori: ${note.category} · Diubah: ${formatDateLong(note.updatedAt.slice(0, 10))}`,
      '',
      note.content,
    ];
    if (note.checklistItems.length > 0) {
      sections.push(
        '',
        '## Daftar Ceklis',
        ...note.checklistItems.map((c) => `- [${c.checked ? 'x' : ' '}] ${c.text}`)
      );
    }
    if (note.summary) {
      sections.push(
        '',
        '## Ringkasan AI',
        note.summary.overview,
        '',
        ...note.summary.keyPoints.map((pt) => `- ${pt}`)
      );
    }
    const blob = new Blob([sections.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'catatan'}.md`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Catatan berhasil diunduh sebagai berkas Markdown (.md).');
  };

  const handleGenerateSummary = async () => {
    setAiError(null);
    if (!isOnline) {
      setAiError('Ringkasan AI memerlukan koneksi internet. Catatan Anda tetap aman tersimpan secara lokal.');
      return;
    }
    setIsSummarizing(true);
    try {
      const summary = await requestNoteSummary(note.title, note.content);
      patchNote({ summary });
      onToast('Ringkasan catatan AI berhasil dibuat.');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal membuat ringkasan.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleGenerateQuiz = async () => {
    setAiError(null);
    if (!isOnline) {
      setAiError('Pembuatan Kuis AI memerlukan koneksi internet.');
      return;
    }
    setIsGeneratingQuiz(true);
    try {
      const res = await requestNoteQuiz(note.title, note.content, 5);
      setAnswers({});
      setQuizSubmitted(false);
      patchNote({
        quiz: {
          questions: res.questions,
          generatedAt: res.generatedAt,
        },
      });
      onToast(`${res.questions.length} soal latihan AI siap dikerjakan.`);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal membuat kuis latihan.');
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const handleSubmitQuiz = () => {
    if (!note.quiz) return;
    const total = note.quiz.questions.length;
    const correct = note.quiz.questions.reduce(
      (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    setQuizSubmitted(true);
    patchNote({
      quiz: {
        ...note.quiz,
        lastScore: score,
        lastAttemptAt: new Date().toISOString(),
      },
    });
  };

  const handleCopySummaryToNote = () => {
    if (!note.summary) return;
    const block = `\n\n--- Ringkasan Intisari ---\n${note.summary.overview}\n${note.summary.keyPoints
      .map((p) => `• ${p}`)
      .join('\n')}`;
    patchNote({ content: `${note.content}${block}` });
    setActiveSubTab('editor');
    onToast('Ringkasan ditambahkan ke akhir catatan.');
  };

  const sourceLabel =
    note.sourceType === 'voice' ? 'Suara' : note.sourceType === 'scan' ? 'Scan Foto' : 'Teks';

  return (
    <div
      className={`flex flex-col h-full rounded-none lg:rounded-3xl ${activeTint.surfaceClass} lg:border lg:border-[#2A261F]/8 lg:dark:border-white/8 lg:shadow-[0_1px_3px_rgba(35,40,36,0.03)] overflow-hidden transition-colors`}
    >
      {/* Editor Top Action Bar — Clean 2-Row on Mobile, Unified Single Row on Desktop */}
      <div className="px-4 sm:px-6 py-2.5 border-b border-[#2A261F]/8 dark:border-white/8 shrink-0 space-y-2 md:space-y-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="lg:hidden min-h-[42px] px-2 -ml-2 inline-flex items-center gap-1 rounded-xl text-[#353D37] dark:text-[#D5DED8] hover:bg-black/5 dark:hover:bg-white/10 text-xs font-medium cursor-pointer shrink-0"
                aria-label="Kembali ke daftar catatan"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="md:hidden">Catatan</span>
              </button>
            )}

            {/* Inline Sub-Tabs on md+ */}
            <div className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-black/4 dark:bg-white/6 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'editor', label: 'Catatan' },
                  { id: 'ringkasan', label: 'Ringkasan AI' },
                  { id: 'kuis', label: 'Kuis AI' },
                  { id: 'flashcard', label: 'Flashcard' },
                ] as const
              ).map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setActiveSubTab(sub.id);
                    setAiError(null);
                  }}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    activeSubTab === sub.id
                      ? 'bg-white dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] shadow-xs'
                      : 'text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          </div>

          {/* Clean Primary Actions + Overflow Menu */}
          <div className="flex items-center gap-1 shrink-0">
            {onToggleFocusMode && (
              <button
                type="button"
                onClick={onToggleFocusMode}
                className="hidden lg:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[#555E57] dark:text-[#B0BCB4] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label={focusMode ? 'Keluar dari mode fokus menulis' : 'Mode fokus menulis'}
                title={focusMode ? 'Tampilkan daftar catatan' : 'Mode fokus menulis'}
              >
                {focusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartFocus(note.title || 'Belajar Catatan', note.id)}
              className="min-h-[40px] px-3 rounded-full text-xs font-medium text-[#356857] dark:text-[#88CBB1] hover:bg-[#DFECE6]/60 dark:hover:bg-[#1E3E33]/60 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Mulai sesi fokus Pomodoro untuk catatan ini"
            >
              <Timer className="w-4 h-4" />
              <span>Fokus</span>
            </button>
            <button
              type="button"
              onClick={() => patchNote({ pinned: !note.pinned })}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                note.pinned
                  ? 'bg-[#DFECE6] text-[#163B2F] dark:bg-[#1E3E33] dark:text-[#DCEFE6]'
                  : 'text-[#666E67] hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              aria-label={note.pinned ? 'Lepas favorit' : 'Sematkan catatan'}
              title={note.pinned ? 'Lepas favorit' : 'Sematkan sebagai favorit'}
            >
              <Pin className="w-4 h-4" />
            </button>

            {/* Overflow Menu (Salin, Ekspor MD, PDF, Hapus) */}
            <div className="relative" ref={moreMenuRef}>
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-[#555E57] dark:text-[#B0BCB4] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Opsi lainnya untuk catatan"
                aria-expanded={moreMenuOpen}
                title="Opsi lainnya"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-[#FAF8F4] dark:bg-[#1B221F] border border-[#2A261F]/10 dark:border-white/10 shadow-xl p-1.5 z-30 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void handleCopyFullNote();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#252D28] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Copy className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
                    <span>Salin Teks Catatan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      handleExportMarkdown();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#252D28] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
                    <span>Unduh Markdown (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      window.print();
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#232824] dark:text-[#ECEFE9] hover:bg-[#F1EDE4] dark:hover:bg-[#252D28] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
                    <span>Cetak / Simpan PDF</span>
                  </button>
                  <div className="my-1 border-t border-[#2A261F]/8 dark:border-white/8" />
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      setConfirmDeleteOpen(true);
                    }}
                    className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#B04437] dark:text-[#F09E93] hover:bg-[#FBECE9] dark:hover:bg-[#3A201E] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Hapus Catatan</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2 on Mobile (< md): Dedicated Scrollable Sub-Tabs with Zero Crowding */}
        <div className="flex md:hidden items-center gap-1 p-1 rounded-2xl bg-black/4 dark:bg-white/6 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'editor', label: 'Catatan' },
              { id: 'ringkasan', label: 'Ringkasan AI' },
              { id: 'kuis', label: 'Kuis AI' },
              { id: 'flashcard', label: 'Flashcard' },
            ] as const
          ).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                setActiveSubTab(sub.id);
                setAiError(null);
              }}
              className={`flex-1 min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeSubTab === sub.id
                  ? 'bg-white dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] shadow-xs'
                  : 'text-[#666E67] dark:text-[#99A39B]'
              }`}
            >
              {sub.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-5">
        {aiError && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-[#FBECE9] dark:bg-[#3A201E] text-[#8E2A2A] dark:text-[#F5B4B4] px-4 py-3 text-xs leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{aiError}</span>
          </div>
        )}

        {activeSubTab === 'editor' && (
          <div className="max-w-3xl mx-auto space-y-5">
            {/* Title + Unboxed Metadata + Subtle Auto-Save Feedback */}
            <div className="space-y-2">
              <input
                type="text"
                value={note.title}
                onChange={(e) => patchNote({ title: e.target.value })}
                placeholder="Judul catatan..."
                className="w-full bg-transparent text-2xl sm:text-[28px] font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#98A099] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#666E67] dark:text-[#99A39B]">
                <span className="inline-flex items-center gap-1 font-medium text-[#356857] dark:text-[#88CBB1]">
                  <Check className="w-3.5 h-3.5" />
                  <span>{justSaved ? 'Tersimpan otomatis' : `Diubah ${formatRelativeTime(note.updatedAt)}`}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{note.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{wordCount} kata</span>
                {wordCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">~{readingMinutes} mnt baca</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span>Sumber {sourceLabel}</span>
              </div>
            </div>

            {/* Category & Tint Selector Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-[#2A261F]/8 dark:border-white/8">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => patchNote({ category: cat })}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      note.category === cat
                        ? 'bg-[#356857] text-white dark:bg-[#88CBB1] dark:text-[#141816]'
                        : 'text-[#666E67] dark:text-[#99A39B] hover:bg-black/5 dark:hover:bg-white/8'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-0.5" role="radiogroup" aria-label="Warna latar catatan">
                {TINT_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => patchNote({ tint: t.id })}
                    title={`Nuansa ${t.label}`}
                    aria-label={`Nuansa ${t.label}`}
                    className="min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/8 cursor-pointer"
                  >
                    <span
                      className={`h-5 w-5 rounded-full ${t.dotClass} border transition-transform ${
                        note.tint === t.id
                          ? 'border-[#356857] dark:border-[#88CBB1] scale-110 ring-2 ring-[#356857]/25'
                          : 'border-black/15 dark:border-white/15'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Smart Capture Toolbar */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={onOpenVoice}
                className="min-h-[38px] px-3.5 rounded-2xl bg-[#DFECE6]/80 dark:bg-[#1E3E33]/80 text-[#163B2F] dark:text-[#DCEFE6] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-[#DFECE6] dark:hover:bg-[#1E3E33] transition-colors cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Dikte Suara</span>
              </button>
              <button
                type="button"
                onClick={onOpenScan}
                className="min-h-[38px] px-3.5 rounded-2xl bg-black/4 dark:bg-white/7 text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-black/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scan Foto</span>
              </button>
              <button
                type="button"
                onClick={() => setShowChecklistInput((v) => !v)}
                className="min-h-[38px] px-3.5 rounded-2xl bg-black/4 dark:bg-white/7 text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-black/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
              >
                <ListChecks className="w-3.5 h-3.5" />
                <span>Ceklis</span>
              </button>
              <button
                type="button"
                onClick={handleInsertTimestamp}
                className="min-h-[38px] px-3.5 rounded-2xl bg-black/4 dark:bg-white/7 text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-black/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Waktu</span>
              </button>
              <button
                type="button"
                onClick={() => handleInsertSnippet('• ')}
                className="min-h-[38px] px-3.5 rounded-2xl bg-black/4 dark:bg-white/7 text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-black/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
              >
                <List className="w-3.5 h-3.5" />
                <span>Poin</span>
              </button>
              <button
                type="button"
                onClick={() => handleInsertSnippet('## ')}
                className="min-h-[38px] px-3.5 rounded-2xl bg-black/4 dark:bg-white/7 text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:bg-black/8 dark:hover:bg-white/12 transition-colors cursor-pointer"
              >
                <Heading2 className="w-3.5 h-3.5" />
                <span>Subjudul</span>
              </button>
            </div>

            {/* Editorial Prose Textarea */}
            <textarea
              value={note.content}
              onChange={(e) => patchNote({ content: e.target.value })}
              placeholder="Mulai mengetik materi belajar, gagasan, atau gunakan tombol Dikte Suara dan Scan Foto di atas..."
              rows={13}
              className="w-full bg-transparent text-[15px] sm:text-[16px] text-[#262C27] dark:text-[#E4EAE5] placeholder:text-[#8E9690] focus:outline-none leading-[1.78] resize-y min-h-[260px]"
            />

            {/* Embedded Checklist Section */}
            {(note.checklistItems.length > 0 || showChecklistInput) && (
              <div className="pt-4 border-t border-[#2A261F]/8 dark:border-white/8 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
                    Daftar Ceklis Catatan
                  </h3>
                  <span className="text-xs font-mono tabular-nums text-[#666E67] dark:text-[#99A39B]">
                    {note.checklistItems.filter((c) => c.checked).length}/{note.checklistItems.length} selesai
                  </span>
                </div>

                <ul className="space-y-1.5">
                  {note.checklistItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-black/4 dark:hover:bg-white/5 group"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleCheck(item.id)}
                        className="-m-2 p-2 flex items-center justify-center shrink-0 cursor-pointer"
                        aria-label={item.checked ? 'Tandai belum selesai' : 'Tandai selesai'}
                      >
                        <span
                          className={`h-5 w-5 rounded-md border flex items-center justify-center transition-colors ${
                            item.checked
                              ? 'bg-[#356857] border-[#356857] dark:bg-[#88CBB1] dark:border-[#88CBB1] text-white dark:text-[#141816]'
                              : 'border-[#A7AEA8] dark:border-[#5D6A62]'
                          }`}
                        >
                          {item.checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </span>
                      </button>
                      <span
                        className={`flex-1 text-sm ${
                          item.checked
                            ? 'line-through text-[#858D86]'
                            : 'text-[#232824] dark:text-[#ECEFE9]'
                        }`}
                      >
                        {item.text}
                      </span>
                      {!item.checked && (
                        <button
                          type="button"
                          onClick={() => onPromoteChecklistToTask(item.text, note)}
                          className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#356857] dark:text-[#88CBB1] hover:bg-[#DFECE6]/60 dark:hover:bg-[#1E3E33]/60 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer transition-opacity"
                          title="Tambahkan item ini ke daftar Tugas Harian"
                        >
                          <CheckSquare className="w-3.5 h-3.5" />
                          <span>Jadikan Tugas</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteCheck(item.id)}
                        className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#858D86] hover:text-[#B04437] cursor-pointer transition-opacity"
                        aria-label="Hapus item ceklis"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleAddChecklistItem} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    placeholder="Tambah poin ceklis belajar..."
                    className="flex-1 min-h-[42px] rounded-xl bg-black/4 dark:bg-white/6 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857]"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#356857] text-white text-xs font-medium inline-flex items-center gap-1 hover:bg-[#295345] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'ringkasan' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                  Ringkasan Cerdas AI
                </h3>
                <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                  Intisari, poin penting, dan glosarium otomatis tersimpan lokal untuk dibaca offline
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateSummary}
                disabled={isSummarizing || note.content.trim().length < 20}
                className="min-h-[44px] px-4 rounded-2xl bg-[#356857] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#295345] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
              >
                {isSummarizing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Meringkas...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{note.summary ? 'Perbarui Ringkasan' : 'Buat Ringkasan AI'}</span>
                  </>
                )}
              </button>
            </div>

            {note.summary ? (
              <div className="space-y-6">
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#356857] dark:text-[#88CBB1]">
                      Intisari Utama
                    </h4>
                    <span className="text-xs text-[#666E67] dark:text-[#99A39B]">
                      Dibuat {formatRelativeTime(note.summary.generatedAt)}
                    </span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-[#262C27] dark:text-[#E4EAE5]">
                    {note.summary.overview}
                  </p>
                </section>

                <section className="pt-4 border-t border-[#2A261F]/8 dark:border-white/8 space-y-3">
                  <h4 className="text-sm font-semibold text-[#356857] dark:text-[#88CBB1]">
                    Poin Penting
                  </h4>
                  <ul className="space-y-2.5">
                    {note.summary.keyPoints.map((point, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 text-sm leading-relaxed text-[#262C27] dark:text-[#DCE3DE]"
                      >
                        <span className="font-mono text-xs font-semibold text-[#356857] dark:text-[#88CBB1] mt-1 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {note.summary.glossary.length > 0 && (
                  <section className="pt-4 border-t border-[#2A261F]/8 dark:border-white/8 space-y-3">
                    <h4 className="text-sm font-semibold text-[#356857] dark:text-[#88CBB1]">
                      Istilah Kunci
                    </h4>
                    <dl className="divide-y divide-[#2A261F]/8 dark:divide-white/8">
                      {note.summary.glossary.map((g, idx) => (
                        <div key={idx} className="py-2.5 first:pt-0">
                          <dt className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
                            {g.term}
                          </dt>
                          <dd className="mt-0.5 text-sm text-[#555E57] dark:text-[#B4BFB8] leading-relaxed">
                            {g.definition}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleCopySummaryToNote}
                    className="min-h-[42px] px-4 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-2 hover:bg-[#E7E1D4] dark:hover:bg-[#2E3832] transition-colors cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Sisipkan Ringkasan ke Catatan</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-black/3 dark:bg-white/4 p-8 text-center space-y-2">
                <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                  Belum ada ringkasan untuk catatan ini
                </p>
                <p className="text-xs text-[#666E67] dark:text-[#99A39B] max-w-sm mx-auto leading-relaxed">
                  {note.content.trim().length < 20
                    ? 'Tulis minimal 20 karakter pada catatan terlebih dahulu agar AI dapat merangkum materinya.'
                    : 'Ketuk tombol Buat Ringkasan AI di atas untuk mengekstrak intisari dan istilah penting secara instan.'}
                </p>
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'kuis' && (
          <div className="max-w-3xl mx-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                  Kuis Latihan Belajar AI
                </h3>
                <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                  Uji pemahaman materi catatan dengan soal pilihan ganda & pembahasan
                </p>
              </div>
              <button
                type="button"
                onClick={handleGenerateQuiz}
                disabled={isGeneratingQuiz || note.content.trim().length < 30}
                className="min-h-[44px] px-4 rounded-2xl bg-[#356857] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#295345] disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
              >
                {isGeneratingQuiz ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyusun Soal...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>{note.quiz ? 'Buat Soal Baru' : 'Buat 5 Soal Kuis'}</span>
                  </>
                )}
              </button>
            </div>

            {note.quiz && note.quiz.questions.length > 0 ? (
              <div className="space-y-5">
                {quizSubmitted && typeof note.quiz.lastScore === 'number' && (
                  <div className="rounded-2xl bg-[#DFECE6]/80 dark:bg-[#1E3E33]/80 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-[#1F4A3B] dark:text-[#B8E6D2]">
                        Skor Latihan Anda
                      </p>
                      <p className="text-2xl font-bold font-mono tabular-nums text-[#163B2F] dark:text-[#ECF7F2]">
                        {note.quiz.lastScore}%
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAnswers({});
                        setQuizSubmitted(false);
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#18241F] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Coba Ulang</span>
                    </button>
                  </div>
                )}

                {note.quiz.questions.map((q, qIdx) => {
                  const chosen = answers[q.id];
                  const isCorrect = chosen === q.correctIndex;
                  return (
                    <div
                      key={q.id}
                      className="pt-4 first:pt-0 border-t first:border-t-0 border-[#2A261F]/8 dark:border-white/8 space-y-3"
                    >
                      <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9] leading-relaxed">
                        <span className="font-mono text-[#356857] dark:text-[#88CBB1] mr-2 tabular-nums">
                          {qIdx + 1}.
                        </span>
                        {q.question}
                      </p>
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const selected = chosen === optIdx;
                          let optionStyle =
                            'bg-black/3 dark:bg-white/5 border-transparent text-[#262C27] dark:text-[#DCE3DE] hover:bg-black/6 dark:hover:bg-white/10';
                          if (quizSubmitted) {
                            if (optIdx === q.correctIndex) {
                              optionStyle =
                                'bg-[#DFECE6] dark:bg-[#1E3E33] border-[#356857] text-[#163B2F] dark:text-[#DCEFE6]';
                            } else if (selected && optIdx !== q.correctIndex) {
                              optionStyle =
                                'bg-[#FBECE9] dark:bg-[#3A201E] border-[#B04437] text-[#7D1E17] dark:text-[#F8C2BE]';
                            }
                          } else if (selected) {
                            optionStyle =
                              'bg-[#DFECE6] dark:bg-[#1E3E33] border-[#356857] dark:border-[#88CBB1] text-[#163B2F] dark:text-[#ECF7F2]';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                              className={`w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-2xl border text-sm transition-colors flex items-center gap-3 cursor-pointer disabled:cursor-default ${optionStyle}`}
                            >
                              <span className="font-mono text-xs font-semibold opacity-75">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <span className="flex-1">{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      {quizSubmitted && (
                        <div className="rounded-xl bg-black/4 dark:bg-white/5 px-3.5 py-2.5 text-xs leading-relaxed space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold">
                            {isCorrect ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
                                <span className="text-[#356857] dark:text-[#88CBB1]">Jawaban Benar</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4 text-[#B04437] dark:text-[#F09E93]" />
                                <span className="text-[#B04437] dark:text-[#F09E93]">
                                  Kurang Tepat — Jawaban benar: {String.fromCharCode(65 + q.correctIndex)}
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-[#555E57] dark:text-[#B9C4BC]">{q.explanation}</p>
                        </div>
                      )}
                    </div>
                  );
                })}

                {!quizSubmitted && (
                  <button
                    type="button"
                    disabled={Object.keys(answers).length < note.quiz.questions.length}
                    onClick={handleSubmitQuiz}
                    className="w-full min-h-[46px] rounded-2xl bg-[#356857] text-white text-sm font-medium hover:bg-[#295345] disabled:opacity-45 transition-colors cursor-pointer"
                  >
                    Periksa Jawaban ({Object.keys(answers).length}/{note.quiz.questions.length} terjawab)
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-black/3 dark:bg-white/4 p-8 text-center space-y-2">
                <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                  Uji ingatanmu lewat kuis interaktif
                </p>
                <p className="text-xs text-[#666E67] dark:text-[#99A39B] max-w-sm mx-auto leading-relaxed">
                  {note.content.trim().length < 30
                    ? 'Tulis minimal 30 karakter catatan agar AI dapat menyusun pertanyaan yang relevan.'
                    : 'Ketuk Buat 5 Soal Kuis untuk latihan active recall langsung dari catatan ini.'}
                </p>
              </div>
            )}
          </div>
        )}

        {activeSubTab === 'flashcard' && (
          <div className="max-w-3xl mx-auto">
            <FlashcardsPanel
              note={note}
              onUpdateFlashcards={(flashcards) => patchNote({ flashcards })}
              onToast={onToast}
            />
          </div>
        )}
      </div>

      {/* Print / PDF Export Sheet (visible only when printing) */}
      <article id="printable-note-sheet" className="hidden print:block text-black bg-white">
        <header className="pb-4 border-b border-neutral-300">
          <p className="text-xs text-neutral-600">
            CatatKu · {note.category} · {formatDateLong(note.updatedAt.slice(0, 10))}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-black">
            {note.title || 'Catatan Tanpa Judul'}
          </h1>
        </header>

        <section className="mt-5 whitespace-pre-wrap text-sm leading-relaxed text-neutral-900">
          {note.content || '(Catatan belum memiliki isi teks)'}
        </section>

        {note.checklistItems.length > 0 && (
          <section className="mt-6 pt-4 border-t border-neutral-200">
            <h2 className="text-sm font-bold text-black mb-2">Daftar Ceklis</h2>
            <ul className="space-y-1 text-sm">
              {note.checklistItems.map((c) => (
                <li key={c.id}>
                  [{c.checked ? 'x' : ' '}] {c.text}
                </li>
              ))}
            </ul>
          </section>
        )}

        {note.summary && (
          <section className="mt-6 pt-4 border-t border-neutral-200 space-y-3">
            <h2 className="text-sm font-bold text-black">Ringkasan AI</h2>
            <p className="text-sm leading-relaxed">{note.summary.overview}</p>
            {note.summary.keyPoints.length > 0 && (
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {note.summary.keyPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            )}
            {note.summary.glossary.length > 0 && (
              <div className="pt-2">
                <h3 className="text-xs font-bold text-neutral-700 mb-1">Istilah Kunci</h3>
                <ul className="space-y-1 text-sm">
                  {note.summary.glossary.map((g, i) => (
                    <li key={i}>
                      <strong>{g.term}:</strong> {g.definition}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </article>
      {/* Confirm Delete Note Dialog */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`Hapus catatan "${note.title || 'Tanpa Judul'}"?`}
        description="Isi catatan, daftar ceklis, ringkasan AI, dan flashcard di dalamnya akan dihapus permanen."
        confirmLabel="Hapus Catatan"
        cancelLabel="Batal"
        tone="danger"
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete(note.id);
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
