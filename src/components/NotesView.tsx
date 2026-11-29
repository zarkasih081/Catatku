import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Mic,
  Camera,
  Pin,
  FileText,
  ArrowUpDown,
  Star,
} from 'lucide-react';
import type { Note, NoteCategory, NoteTint, TabId } from '../types';
import { countWords, formatRelativeTime } from '../utils/formatters';
import { CATEGORY_STYLES } from '../utils/categoryTheme';
import { NoteEditor } from './NoteEditor';

type NoteSortMode = 'updated' | 'created' | 'title';
type NoteFilterOption = 'Semua' | 'Favorit' | NoteCategory;

interface NotesViewProps {
  notes: Note[];
  selectedNoteId: string | null;
  onSelectNote: (id: string | null) => void;
  onCreateNote: () => void;
  onUpdateNote: (updated: Note) => void;
  onDeleteNote: (id: string) => void;
  onOpenVoice: () => void;
  onOpenScan: () => void;
  onStartFocus: (label: string, noteId: string) => void;
  onPromoteChecklistToTask: (text: string, note: Note) => void;
  onSwitchTab: (tab: TabId) => void;
  todayStats: {
    pendingTasks: number;
    nextEventTitle: string | null;
    nextEventTime: string | null;
    focusMinutesToday: number;
  };
  onToast: (msg: string) => void;
}

const FILTER_CATEGORIES: NoteFilterOption[] = [
  'Semua',
  'Favorit',
  'Kuliah',
  'Belajar',
  'Harian',
  'Ide',
];

const CARD_TINT_MAP: Record<NoteTint, string> = {
  netral: 'bg-white dark:bg-[#1E2421]',
  sage: 'bg-[#EEF5F1] dark:bg-[#192822]',
  hangat: 'bg-[#FAF3E6] dark:bg-[#252119]',
  biru: 'bg-[#EFF4F9] dark:bg-[#19222B]',
  plum: 'bg-[#F8EFF4] dark:bg-[#261C23]',
};

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onOpenVoice,
  onOpenScan,
  onStartFocus,
  onPromoteChecklistToTask,
  onToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<NoteFilterOption>('Semua');
  const [sortBy, setSortBy] = useState<NoteSortMode>('updated');
  const [focusWritingMode, setFocusWritingMode] = useState(false);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (categoryFilter === 'Semua') return true;
        if (categoryFilter === 'Favorit') return n.pinned;
        return n.category === categoryFilter;
      })
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.category.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortBy === 'title') {
          return (a.title || 'Catatan Tanpa Judul').localeCompare(
            b.title || 'Catatan Tanpa Judul',
            'id'
          );
        }
        if (sortBy === 'created') {
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, searchQuery, categoryFilter, sortBy]);

  const pinnedNotes = filteredNotes.filter((n) => n.pinned);
  const regularNotes = filteredNotes.filter((n) => !n.pinned);

  const activeNote = notes.find((n) => n.id === selectedNoteId) || null;

  const renderNoteCard = (n: Note) => {
    const isSelected = n.id === selectedNoteId;
    const words = countWords(n.content);
    const doneChecks = n.checklistItems.filter((c) => c.checked).length;
    const catStyle = CATEGORY_STYLES[n.category];

    return (
      <button
        key={n.id}
        type="button"
        onClick={() => onSelectNote(n.id)}
        className={`w-full text-left rounded-2xl p-4 transition-all border cursor-pointer ${
          CARD_TINT_MAP[n.tint]
        } ${
          isSelected
            ? 'border-[#356857] dark:border-[#88CBB1] ring-1 ring-[#356857]/25 shadow-xs'
            : 'border-[#2A261F]/8 dark:border-white/8 hover:border-[#356857]/35 dark:hover:border-[#88CBB1]/35'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`h-2 w-2 rounded-full shrink-0 ${catStyle.dot}`} />
            <h3 className="text-[15px] font-semibold font-display text-[#232824] dark:text-[#ECEFE9] line-clamp-1">
              {n.title || 'Catatan Tanpa Judul'}
            </h3>
          </div>
          {n.pinned && (
            <Pin className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1] shrink-0 mt-1" />
          )}
        </div>

        <p className="mt-1.5 text-[13px] text-[#555E57] dark:text-[#B0BCB4] line-clamp-2 leading-relaxed">
          {n.content || 'Ketuk untuk mulai menulis catatan...'}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#666E67] dark:text-[#99A39B]">
          <span>{n.category}</span>
          <span aria-hidden="true">·</span>
          <span>{formatRelativeTime(n.updatedAt)}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{words} kata</span>
          {n.checklistItems.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Ceklis {doneChecks}/{n.checklistItems.length}
              </span>
            </>
          )}
          {n.summary && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#356857] dark:text-[#88CBB1] font-medium">Ringkasan AI</span>
            </>
          )}
          {n.flashcards && n.flashcards.length > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{n.flashcards.length} flashcard</span>
            </>
          )}
          {typeof n.quiz?.lastScore === 'number' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#356857] dark:text-[#88CBB1]">
                Kuis {n.quiz.lastScore}%
              </span>
            </>
          )}
        </div>
      </button>
    );
  };

  return (
    <div
      className={`h-full ${
        focusWritingMode && activeNote
          ? 'max-w-4xl mx-auto'
          : 'lg:grid lg:grid-cols-[360px_1fr] xl:grid-cols-[390px_1fr] lg:gap-5'
      }`}
    >
      {/* Left List Column (hidden on mobile when a note is open, or on desktop when focusWritingMode is on) */}
      <div
        className={`flex flex-col h-full space-y-3.5 ${
          activeNote
            ? focusWritingMode
              ? 'hidden'
              : 'hidden lg:flex'
            : 'flex'
        }`}
      >
        {/* Clean Header + Quick Capture */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div>
              <h1 className="text-xl font-bold font-display tracking-tight text-[#232824] dark:text-[#ECEFE9]">
                Catatan
              </h1>
              <p className="text-xs text-[#666E67] dark:text-[#99A39B] tabular-nums">
                {notes.length} catatan tersimpan · {notes.filter((n) => n.pinned).length} favorit
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#858D86] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul atau isi catatan..."
              className="w-full min-h-[44px] rounded-2xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/6 pl-10 pr-4 text-sm text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={onCreateNote}
              className="min-h-[42px] rounded-2xl bg-[#356857] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#295345] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Baru</span>
            </button>
            <button
              type="button"
              onClick={onOpenVoice}
              className="min-h-[42px] rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-medium flex items-center justify-center gap-1.5 hover:opacity-90 active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>Suara</span>
            </button>
            <button
              type="button"
              onClick={onOpenScan}
              className="min-h-[42px] rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#E7E1D4] dark:hover:bg-[#2E3832] active:scale-[0.98] transition-all whitespace-nowrap cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Scan</span>
            </button>
          </div>

          {/* Category + Favorit Filter & Sort Control */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1">
              {FILTER_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[36px] px-3 rounded-xl text-xs font-medium whitespace-nowrap inline-flex items-center gap-1 transition-colors cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[#232824] text-[#FAF8F4] dark:bg-[#ECEFE9] dark:text-[#141816]'
                      : 'bg-[#F1EDE4] dark:bg-[#1B221F] text-[#555E57] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                  }`}
                >
                  {cat === 'Favorit' && <Star className="w-3 h-3" />}
                  <span>{cat}</span>
                </button>
              ))}
            </div>
            <label className="relative flex items-center shrink-0" title="Urutkan catatan">
              <ArrowUpDown className="w-3.5 h-3.5 text-[#666E67] dark:text-[#99A39B] absolute left-2.5 pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as NoteSortMode)}
                aria-label="Urutkan catatan"
                className="min-h-[36px] pl-7 pr-2.5 rounded-xl bg-[#F1EDE4] dark:bg-[#1B221F] text-[11px] font-medium text-[#353D37] dark:text-[#D5DED8] focus:outline-none focus:ring-2 focus:ring-[#356857] cursor-pointer"
              >
                <option value="updated">Diubah</option>
                <option value="created">Terbaru</option>
                <option value="title">Judul A–Z</option>
              </select>
            </label>
          </div>
        </div>

        {/* Scrollable Notes Feed */}
        <div className="flex-1 overflow-y-auto space-y-5 pb-24 lg:pb-6 pr-0.5">
          {filteredNotes.length === 0 ? (
            <div className="rounded-3xl bg-[#F1EDE4]/70 dark:bg-[#1B221F] border border-dashed border-[#2A261F]/10 dark:border-white/10 p-8 text-center space-y-2.5">
              <FileText className="w-8 h-8 text-[#858D86] mx-auto" />
              <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
                Tidak ada catatan ditemukan
              </p>
              <p className="text-xs text-[#666E67] dark:text-[#99A39B] leading-relaxed">
                Buat catatan baru dengan mengetik, dikte suara, atau scan foto materi belajar Anda.
              </p>
            </div>
          ) : (
            <>
              {pinnedNotes.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-xs font-semibold text-[#666E67] dark:text-[#99A39B] px-1">
                    Favorit & Disematkan
                  </h2>
                  <div className="space-y-2.5">{pinnedNotes.map(renderNoteCard)}</div>
                </section>
              )}
              {regularNotes.length > 0 && (
                <section className="space-y-2.5">
                  {pinnedNotes.length > 0 && (
                    <h2 className="text-xs font-semibold text-[#666E67] dark:text-[#99A39B] px-1">
                      Semua Catatan
                    </h2>
                  )}
                  <div className="space-y-2.5">{regularNotes.map(renderNoteCard)}</div>
                </section>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right Editor Pane */}
      <div
        className={`${
          activeNote ? 'block h-full' : 'hidden lg:flex lg:items-center lg:justify-center'
        }`}
      >
        {activeNote ? (
          <NoteEditor
            key={activeNote.id}
            note={activeNote}
            focusMode={focusWritingMode}
            onToggleFocusMode={() => setFocusWritingMode((v) => !v)}
            onUpdate={onUpdateNote}
            onDelete={(id) => {
              onDeleteNote(id);
              onSelectNote(null);
            }}
            onBack={() => {
              setFocusWritingMode(false);
              onSelectNote(null);
            }}
            onOpenVoice={onOpenVoice}
            onOpenScan={onOpenScan}
            onStartFocus={onStartFocus}
            onPromoteChecklistToTask={onPromoteChecklistToTask}
            onToast={onToast}
          />
        ) : (
          <div className="w-full h-full rounded-3xl bg-[#F1EDE4]/55 dark:bg-[#191F1C] border border-dashed border-[#2A261F]/12 dark:border-white/10 flex flex-col items-center justify-center p-10 text-center space-y-4">
            <div className="h-14 w-14 rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] flex items-center justify-center text-[#356857] dark:text-[#88CBB1]">
              <FileText className="w-7 h-7" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h3 className="text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
                Ruang Menulis yang Tenang
              </h3>
              <p className="text-sm text-[#666E67] dark:text-[#99A39B] leading-relaxed">
                Pilih catatan di samping untuk melanjutkan belajar, atau mulai catatan baru melalui teks, suara, dan scan foto.
              </p>
            </div>
            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onCreateNote}
                className="min-h-[44px] px-5 rounded-2xl bg-[#356857] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#295345] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Catatan Baru</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
