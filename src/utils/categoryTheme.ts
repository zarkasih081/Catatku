import type { NoteCategory } from '../types';

export interface CategoryStyle {
  dot: string;
  softBg: string;
  text: string;
  subtleBorder: string;
}

export const CATEGORY_STYLES: Record<NoteCategory, CategoryStyle> = {
  Kuliah: {
    dot: 'bg-[#356857] dark:bg-[#88CBB1]',
    softBg: 'bg-[#E6F0EB] dark:bg-[#1D342C]',
    text: 'text-[#214B3D] dark:text-[#A5DFC8]',
    subtleBorder: 'border-[#356857]/18 dark:border-[#88CBB1]/20',
  },
  Belajar: {
    dot: 'bg-[#6B785F] dark:bg-[#A8B899]',
    softBg: 'bg-[#EEF1E8] dark:bg-[#262E22]',
    text: 'text-[#48533F] dark:text-[#C5D3B8]',
    subtleBorder: 'border-[#6B785F]/20 dark:border-[#A8B899]/22',
  },
  Harian: {
    dot: 'bg-[#9E733B] dark:bg-[#D9B47C]',
    softBg: 'bg-[#F6EFE2] dark:bg-[#2F271B]',
    text: 'text-[#735124] dark:text-[#E8CB9E]',
    subtleBorder: 'border-[#9E733B]/20 dark:border-[#D9B47C]/22',
  },
  Ide: {
    dot: 'bg-[#4E6E87] dark:bg-[#93B6D1]',
    softBg: 'bg-[#EAF1F6] dark:bg-[#1D2832]',
    text: 'text-[#325068] dark:text-[#B4D0E5]',
    subtleBorder: 'border-[#4E6E87]/20 dark:border-[#93B6D1]/22',
  },
};
