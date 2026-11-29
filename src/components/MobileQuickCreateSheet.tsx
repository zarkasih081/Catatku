import React from 'react';
import { BookOpen, Calendar, Camera, CheckSquare, Mic, X } from 'lucide-react';
import type { TabId } from '../types';

interface MobileQuickCreateSheetProps {
  open: boolean;
  onClose: () => void;
  onCreateNote: () => void;
  onOpenVoice: () => void;
  onOpenScan: () => void;
  onSwitchTab: (tab: TabId) => void;
}

export const MobileQuickCreateSheet: React.FC<MobileQuickCreateSheetProps> = ({
  open,
  onClose,
  onCreateNote,
  onOpenVoice,
  onOpenScan,
  onSwitchTab,
}) => {
  if (!open) return null;

  return (
    <div
      className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Buat cepat"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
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
            onClick={onClose}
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
              onClose();
              onCreateNote();
            }}
            className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
            <span>Catatan Baru</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVoice();
            }}
            className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
          >
            <Mic className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
            <span>Dikte Suara</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenScan();
            }}
            className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
            <span>Scan Foto</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSwitchTab('tugas');
            }}
            className="min-h-[54px] rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 px-3.5 flex items-center gap-2.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
          >
            <CheckSquare className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
            <span>Kelola Tugas</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSwitchTab('jadwal');
            }}
            className="col-span-2 min-h-[48px] rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] px-3.5 flex items-center justify-center gap-2 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-[#356857] dark:text-[#88CBB1] shrink-0" />
            <span>Buka Jadwal & Agenda</span>
          </button>
        </div>
      </div>
    </div>
  );
};
