import React from 'react';
import {
  CheckCircle2,
  Copy,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Note } from '../types';
import { formatRelativeTime } from '../utils/formatters';

interface NoteSummaryPanelProps {
  note: Note;
  isSummarizing: boolean;
  onGenerateSummary: () => void;
  onCopySummaryToNote: () => void;
}

export const NoteSummaryPanel: React.FC<NoteSummaryPanelProps> = ({
  note,
  isSummarizing,
  onGenerateSummary,
  onCopySummaryToNote,
}) => {
  return (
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
          onClick={onGenerateSummary}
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
              onClick={onCopySummaryToNote}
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
  );
};

interface NoteQuizPanelProps {
  note: Note;
  isGeneratingQuiz: boolean;
  answers: Record<string, number>;
  quizSubmitted: boolean;
  onGenerateQuiz: () => void;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onSubmitQuiz: () => void;
  onResetQuiz: () => void;
}

export const NoteQuizPanel: React.FC<NoteQuizPanelProps> = ({
  note,
  isGeneratingQuiz,
  answers,
  quizSubmitted,
  onGenerateQuiz,
  onSelectAnswer,
  onSubmitQuiz,
  onResetQuiz,
}) => {
  return (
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
          onClick={onGenerateQuiz}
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
                onClick={onResetQuiz}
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
                        onClick={() => onSelectAnswer(q.id, optIdx)}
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
              onClick={onSubmitQuiz}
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
  );
};
