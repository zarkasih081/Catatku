import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useModalKey } from '../hooks/useModalKey';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'primary',
  onConfirm,
  onCancel,
}) => {
  useModalKey(open, onCancel);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1E2421] border border-[#2A261F]/10 dark:border-white/10 p-6 shadow-2xl space-y-4 pb-safe">
        <div className="flex items-start gap-3">
          <div
            className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 ${
              tone === 'danger'
                ? 'bg-[#FBECE9] dark:bg-[#3A201E] text-[#B04437] dark:text-[#F09E93]'
                : 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#356857] dark:text-[#88CBB1]'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
              {title}
            </h3>
            <p className="text-xs sm:text-sm text-[#666E67] dark:text-[#99A39B] leading-relaxed">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-2xl bg-[#EBE6DB] dark:bg-[#28312C] text-[#232824] dark:text-[#ECEFE9] text-xs sm:text-sm font-medium hover:opacity-90 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[42px] px-5 rounded-2xl text-white text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              tone === 'danger'
                ? 'bg-[#B04437] hover:bg-[#94372C]'
                : 'bg-[#356857] hover:bg-[#295345]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
