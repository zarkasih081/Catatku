import React from 'react';
import { X } from 'lucide-react';
import type { WorkoutMood, WorkoutType } from '../types';

export interface WorkoutTypeOption {
  id: WorkoutType;
  label: string;
}

const MOOD_OPTIONS: { id: WorkoutMood; label: string }[] = [
  { id: 'segar', label: 'Segar' },
  { id: 'mantap', label: 'Mantap' },
  { id: 'lelah', label: 'Lelah' },
];

interface WorkoutSaveModalProps {
  open: boolean;
  isManualEntry: boolean;
  workoutTypes: WorkoutTypeOption[];
  formTitle: string;
  formType: WorkoutType;
  formDate: string;
  formDistanceKm: string;
  formDurationMin: string;
  formLocationLabel: string;
  formMood: WorkoutMood;
  formNotes: string;
  alsoScheduleNext: boolean;
  onChangeTitle: (value: string) => void;
  onChangeType: (value: WorkoutType) => void;
  onChangeDate: (value: string) => void;
  onChangeDistanceKm: (value: string) => void;
  onChangeDurationMin: (value: string) => void;
  onChangeLocationLabel: (value: string) => void;
  onChangeMood: (value: WorkoutMood) => void;
  onChangeNotes: (value: string) => void;
  onChangeAlsoScheduleNext: (value: boolean) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const WorkoutSaveModal: React.FC<WorkoutSaveModalProps> = ({
  open,
  isManualEntry,
  workoutTypes,
  formTitle,
  formType,
  formDate,
  formDistanceKm,
  formDurationMin,
  formLocationLabel,
  formMood,
  formNotes,
  alsoScheduleNext,
  onChangeTitle,
  onChangeType,
  onChangeDate,
  onChangeDistanceKm,
  onChangeDurationMin,
  onChangeLocationLabel,
  onChangeMood,
  onChangeNotes,
  onChangeAlsoScheduleNext,
  onClose,
  onSubmit,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Simpan Catatan Olahraga"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] border border-[#2A261F]/10 dark:border-white/10 p-5 sm:p-6 shadow-2xl">
        <div className="sm:hidden w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto mb-3" />
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-lg font-bold font-display text-[#232824] dark:text-[#ECEFE9]">
            {isManualEntry ? 'Catat Olahraga Manual' : 'Simpan Sesi Olahraga'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full flex items-center justify-center text-[#666E67] dark:text-[#99A39B] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 pb-safe">
          <div>
            <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
              Judul Aktivitas
            </label>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => onChangeTitle(e.target.value)}
              placeholder="Contoh: Lari Pagi 5K"
              className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
                Jenis Olahraga
              </label>
              <select
                value={formType}
                onChange={(e) => onChangeType(e.target.value as WorkoutType)}
                className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm text-[#232824] dark:text-[#ECEFE9]"
              >
                {workoutTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
                Tanggal
              </label>
              <input
                type="date"
                value={formDate}
                onChange={(e) => onChangeDate(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3 text-sm text-[#232824] dark:text-[#ECEFE9]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
                Jarak (km)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formDistanceKm}
                onChange={(e) => onChangeDistanceKm(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm font-mono text-[#232824] dark:text-[#ECEFE9]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
                Durasi (menit)
              </label>
              <input
                type="number"
                min="1"
                value={formDurationMin}
                onChange={(e) => onChangeDurationMin(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm font-mono text-[#232824] dark:text-[#ECEFE9]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
              Label Tempat / Rute (Opsional)
            </label>
            <input
              type="text"
              value={formLocationLabel}
              onChange={(e) => onChangeLocationLabel(e.target.value)}
              placeholder="Contoh: Taman Kota, Treadmill, Kompleks Rumah"
              className="w-full min-h-[44px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm text-[#232824] dark:text-[#ECEFE9]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
              Kondisi Tubuh Setelah Latihan
            </label>
            <div className="grid grid-cols-3 gap-2">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMood(m.id)}
                  className={`min-h-[40px] rounded-2xl text-xs font-semibold border transition-colors cursor-pointer ${
                    formMood === m.id
                      ? 'bg-[#DFECE6] dark:bg-[#1E3E33] border-[#356857] dark:border-[#88CBB1] text-[#163B2F] dark:text-[#DCEFE6]'
                      : 'bg-white dark:bg-[#141816] border-[#2A261F]/10 dark:border-white/10 text-[#666E67] dark:text-[#99A39B]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#555E57] dark:text-[#99A39B] mb-1.5">
              Catatan Singkat (Opsional)
            </label>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => onChangeNotes(e.target.value)}
              placeholder="Bagaimana ritme napas, rute, atau target sesi berikutnya?"
              className="w-full rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 p-3 text-sm text-[#232824] dark:text-[#ECEFE9] resize-none"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[#464F49] dark:text-[#C5CFC8] cursor-pointer">
            <input
              type="checkbox"
              checked={alsoScheduleNext}
              onChange={(e) => onChangeAlsoScheduleNext(e.target.checked)}
              className="h-4 w-4 rounded accent-[#356857]"
            />
            <span>Jadwalkan sesi olahraga berikutnya 2 hari lagi di tab Jadwal</span>
          </label>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-2xl bg-[#356857] hover:bg-[#295345] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Simpan Catatan Olahraga
          </button>
        </form>
      </div>
    </div>
  );
};
