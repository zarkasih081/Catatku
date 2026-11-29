import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  Plus,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Trash2,
  BookMarked,
  AlertCircle,
  Eye,
} from 'lucide-react';
import type { Flashcard, FlashcardMastery, Note } from '../types';
import { requestNoteFlashcards } from '../utils/aiClient';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface FlashcardsPanelProps {
  note: Note;
  onUpdateFlashcards: (cards: Flashcard[]) => void;
  onToast: (msg: string) => void;
}

const MASTERY_PRIORITY: Record<FlashcardMastery, number> = {
  ulangi: 0,
  ragu: 1,
  baru: 2,
  hafal: 3,
};

const MASTERY_LABEL: Record<FlashcardMastery, { text: string; className: string }> = {
  ulangi: { text: 'Perlu Diulang', className: 'text-[#B04437] dark:text-[#F3A297]' },
  ragu: { text: 'Masih Ragu', className: 'text-[#8F5B14] dark:text-[#E8C07D]' },
  baru: { text: 'Kartu Baru', className: 'text-[#666E67] dark:text-[#99A39B]' },
  hafal: { text: 'Sudah Hafal', className: 'text-[#356857] dark:text-[#88CBB1]' },
};

export const FlashcardsPanel: React.FC<FlashcardsPanelProps> = ({
  note,
  onUpdateFlashcards,
  onToast,
}) => {
  const isOnline = useOnlineStatus();
  const cards = note.flashcards || [];

  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [onlyUnmastered, setOnlyUnmastered] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual add card state
  const [showAddForm, setShowAddForm] = useState(false);
  const [frontInput, setFrontInput] = useState('');
  const [backInput, setBackInput] = useState('');
  const [hintInput, setHintInput] = useState('');

  // Order cards by Spaced Repetition priority (ulangi -> ragu -> baru -> hafal)
  const studyQueue = useMemo(() => {
    const filtered = onlyUnmastered ? cards.filter((c) => c.mastery !== 'hafal') : cards;
    return [...filtered].sort((a, b) => MASTERY_PRIORITY[a.mastery] - MASTERY_PRIORITY[b.mastery]);
  }, [cards, onlyUnmastered]);

  const safeIndex = studyQueue.length > 0 ? Math.min(currentIndex, studyQueue.length - 1) : 0;
  const activeCard = studyQueue[safeIndex] || null;

  const masteredCount = cards.filter((c) => c.mastery === 'hafal').length;
  const reviewNeededCount = cards.filter((c) => c.mastery === 'ulangi' || c.mastery === 'ragu').length;
  const masteryPct = cards.length > 0 ? Math.round((masteredCount / cards.length) * 100) : 0;

  const handleGenerateAI = async () => {
    setErrorMsg(null);
    if (!isOnline) {
      setErrorMsg('Generator Flashcard AI memerlukan koneksi internet. Anda tetap bisa membuat kartu manual atau impor dari glosarium.');
      return;
    }
    setIsGenerating(true);
    try {
      const res = await requestNoteFlashcards(note.title, note.content, 6);
      if (res.cards.length === 0) {
        setErrorMsg('Belum berhasil menyusun kartu dari catatan ini. Tambahkan detail materi lalu coba lagi.');
        return;
      }
      onUpdateFlashcards([...res.cards, ...cards]);
      setCurrentIndex(0);
      setFlipped(false);
      setShowHint(false);
      onToast(`${res.cards.length} flashcard hafalan baru berhasil dibuat.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat flashcard AI.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImportFromGlossary = () => {
    const glossary = note.summary?.glossary || [];
    if (glossary.length === 0) return;
    const existingFronts = new Set(cards.map((c) => c.front.toLowerCase()));
    const fresh: Flashcard[] = glossary
      .filter((g) => !existingFronts.has(`apa yang dimaksud dengan ${g.term.toLowerCase()}?`))
      .map((g, idx) => ({
        id: `fc-glos-${Date.now()}-${idx}`,
        front: `Apa yang dimaksud dengan ${g.term}?`,
        back: g.definition,
        hint: `Istilah kunci dari ${note.category}`,
        mastery: 'baru',
        reviewCount: 0,
      }));
    if (fresh.length === 0) {
      onToast('Semua istilah glosarium sudah ada di daftar flashcard.');
      return;
    }
    onUpdateFlashcards([...fresh, ...cards]);
    setCurrentIndex(0);
    setFlipped(false);
    onToast(`${fresh.length} flashcard ditambahkan dari glosarium.`);
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    const front = frontInput.trim();
    const back = backInput.trim();
    if (!front || !back) return;
    const newCard: Flashcard = {
      id: `fc-manual-${Date.now()}`,
      front,
      back,
      hint: hintInput.trim() || undefined,
      mastery: 'baru',
      reviewCount: 0,
    };
    onUpdateFlashcards([newCard, ...cards]);
    setFrontInput('');
    setBackInput('');
    setHintInput('');
    setShowAddForm(false);
    setCurrentIndex(0);
    setFlipped(false);
    onToast('Kartu flashcard manual ditambahkan.');
  };

  const handleRateCard = (mastery: FlashcardMastery) => {
    if (!activeCard) return;
    const updated = cards.map((c) =>
      c.id === activeCard.id
        ? {
            ...c,
            mastery,
            reviewCount: c.reviewCount + 1,
            lastReviewedAt: new Date().toISOString(),
          }
        : c
    );
    onUpdateFlashcards(updated);
    setFlipped(false);
    setShowHint(false);
    setCurrentIndex((prev) => (studyQueue.length > 1 ? (prev + 1) % studyQueue.length : 0));
  };

  const handleDeleteCard = (id: string) => {
    onUpdateFlashcards(cards.filter((c) => c.id !== id));
    setFlipped(false);
    setShowHint(false);
    setCurrentIndex(0);
  };

  return (
    <div className="space-y-5">
      {/* Header & Generators */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#232824] dark:text-[#ECEFE9]">
            Mode Flashcard Hafalan
          </h3>
          <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
            Spaced repetition memprioritaskan kartu yang masih perlu diulang
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="min-h-[40px] px-3.5 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E6E0D3] dark:hover:bg-[#2F3A34] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Kartu Manual</span>
          </button>

          {note.summary && note.summary.glossary.length > 0 && (
            <button
              type="button"
              onClick={handleImportFromGlossary}
              className="min-h-[40px] px-3.5 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E6E0D3] dark:hover:bg-[#2F3A34] cursor-pointer whitespace-nowrap shrink-0"
            >
              <BookMarked className="w-4 h-4" />
              <span>Dari Glosarium</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleGenerateAI}
            disabled={isGenerating || note.content.trim().length < 25}
            className="min-h-[40px] px-4 rounded-2xl bg-[#356857] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#295345] disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Menyusun...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Buat Flashcard AI</span>
              </>
            )}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-[#FCECEB] dark:bg-[#381E1E] text-[#8E2A2A] dark:text-[#F5B4B4] px-4 py-3 text-xs leading-relaxed">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Manual Flashcard Creation Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddManual}
          className="rounded-2xl bg-[#FAF8F4] dark:bg-[#1E2421] border border-[#E6E0D4] dark:border-white/8 p-4 space-y-3"
        >
          <p className="text-xs font-semibold text-[#232824] dark:text-[#ECEFE9]">
            Tambah Kartu Hafalan Baru
          </p>
          <input
            type="text"
            required
            value={frontInput}
            onChange={(e) => setFrontInput(e.target.value)}
            placeholder="Sisi Depan (Pertanyaan atau istilah)..."
            className="w-full min-h-[42px] rounded-xl bg-white dark:bg-[#141816] border border-[#E6E0D4] dark:border-white/10 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] dark:focus:ring-[#88CBB1]"
          />
          <textarea
            rows={2}
            required
            value={backInput}
            onChange={(e) => setBackInput(e.target.value)}
            placeholder="Sisi Belakang (Jawaban singkat atau definisi)..."
            className="w-full rounded-xl bg-white dark:bg-[#141816] border border-[#E6E0D4] dark:border-white/10 p-3 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] dark:focus:ring-[#88CBB1] resize-none"
          />
          <input
            type="text"
            value={hintInput}
            onChange={(e) => setHintInput(e.target.value)}
            placeholder="Petunjuk singkat (opsional)..."
            className="w-full min-h-[40px] rounded-xl bg-white dark:bg-[#141816] border border-[#E6E0D4] dark:border-white/10 px-3.5 text-xs text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] dark:focus:ring-[#88CBB1]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-[38px] px-3.5 rounded-xl text-xs font-medium text-[#666E67] hover:bg-[#F1EDE4] dark:text-[#99A39B] dark:hover:bg-[#252D28] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-4 rounded-xl bg-[#356857] text-white text-xs font-medium hover:bg-[#295345] cursor-pointer"
            >
              Simpan Kartu
            </button>
          </div>
        </form>
      )}

      {/* Mastery Summary Strip */}
      {cards.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 py-2.5 border-y border-[#EAE5DA] dark:border-white/8 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[#666E67] dark:text-[#99A39B]">
            <span className="font-mono tabular-nums font-semibold text-[#356857] dark:text-[#88CBB1]">
              Penguasaan {masteryPct}%
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{masteredCount}/{cards.length} hafal</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{reviewNeededCount} perlu diulang</span>
          </div>

          <button
            type="button"
            onClick={() => {
              setOnlyUnmastered((v) => !v);
              setCurrentIndex(0);
              setFlipped(false);
            }}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              onlyUnmastered
                ? 'bg-[#356857] text-white'
                : 'bg-[#F1EDE4] dark:bg-[#252D28] text-[#4C5650] dark:text-[#C5CFC8]'
            }`}
          >
            {onlyUnmastered ? 'Tampilkan Semua Kartu' : 'Fokus Kartu Belum Hafal'}
          </button>
        </div>
      )}

      {/* Active Study Card */}
      {activeCard ? (
        <div className="space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setFlipped((f) => !f)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setFlipped((f) => !f);
              }
            }}
            className="w-full min-h-[220px] rounded-3xl bg-[#FAF8F4] dark:bg-[#141816] border border-[#E6E0D4] dark:border-white/10 p-6 flex flex-col justify-between text-left transition-transform active:scale-[0.99] cursor-pointer select-none"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#666E67] dark:text-[#99A39B]">
                {flipped ? 'Jawaban' : 'Pertanyaan'} ·{' '}
                <span className={MASTERY_LABEL[activeCard.mastery].className}>
                  {MASTERY_LABEL[activeCard.mastery].text}
                </span>
              </span>
              <span className="font-mono tabular-nums text-[#858D86] dark:text-[#8E9B93]">
                {safeIndex + 1} / {studyQueue.length}
              </span>
            </div>

            <div className="my-5 space-y-2.5">
              <p className="text-base sm:text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9] leading-relaxed">
                {flipped ? activeCard.back : activeCard.front}
              </p>

              {!flipped && activeCard.hint && (
                <div className="pt-1">
                  {showHint ? (
                    <p className="text-xs text-[#356857] dark:text-[#88CBB1]">
                      Petunjuk: {activeCard.hint}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowHint(true);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#666E67] hover:text-[#356857] dark:text-[#99A39B] dark:hover:text-[#88CBB1] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Lihat petunjuk</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-[#858D86] dark:text-[#8E9B93]">
              <span className="inline-flex items-center gap-1.5">
                <RotateCw className="w-3.5 h-3.5" />
                <span>Ketuk kartu untuk membalik</span>
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteCard(activeCard.id);
                }}
                className="p-1.5 rounded-lg hover:text-[#B04437] cursor-pointer"
                aria-label="Hapus kartu flashcard"
                title="Hapus kartu"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Spaced Repetition Rating Controls */}
          {flipped ? (
            <div className="space-y-2">
              <p className="text-xs text-center text-[#666E67] dark:text-[#99A39B]">
                Seberapa lancar Anda mengingat jawaban ini?
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleRateCard('ulangi')}
                  className="min-h-[46px] rounded-2xl bg-[#FCECEB] dark:bg-[#381E1E] text-[#8E2A2A] dark:text-[#F8C2BE] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Belum Hafal
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard('ragu')}
                  className="min-h-[46px] rounded-2xl bg-[#FAF0D7] dark:bg-[#382C16] text-[#8A5610] dark:text-[#F0CB85] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Masih Ragu
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard('hafal')}
                  className="min-h-[46px] rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#D6EFE4] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Sudah Hafal
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setShowHint(false);
                  setCurrentIndex((prev) => (prev - 1 + studyQueue.length) % studyQueue.length);
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E6E0D3] dark:hover:bg-[#2F3A34] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="min-h-[44px] px-5 rounded-2xl bg-[#356857] text-white text-xs font-medium hover:bg-[#295345] cursor-pointer"
              >
                Tampilkan Jawaban
              </button>

              <button
                type="button"
                onClick={() => {
                  setFlipped(false);
                  setShowHint(false);
                  setCurrentIndex((prev) => (prev + 1) % studyQueue.length);
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E6E0D3] dark:hover:bg-[#2F3A34] cursor-pointer"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#141816] border border-[#EAE5DA] dark:border-white/8 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
            {cards.length > 0 && onlyUnmastered
              ? 'Semua kartu pada catatan ini sudah hafal!'
              : 'Belum ada flashcard untuk catatan ini'}
          </p>
          <p className="text-xs text-[#666E67] dark:text-[#99A39B] max-w-sm mx-auto leading-relaxed">
            {cards.length > 0 && onlyUnmastered
              ? 'Matikan filter "Fokus Kartu Belum Hafal" untuk meninjau ulang semua kartu.'
              : 'Ketuk Buat Flashcard AI untuk menyusun kartu hafalan otomatis, atau tambahkan kartu manual sendiri.'}
          </p>
        </div>
      )}
    </div>
  );
};
