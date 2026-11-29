import React, { useState } from 'react';
import { Download, WifiOff, X, Share } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useModalKey } from '../hooks/useModalKey';

interface PWAInstallButtonProps {
  compact?: boolean;
  onInstalledToast?: (msg: string) => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  onInstalledToast,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useModalKey(showIOSGuide, () => setShowIOSGuide(false));

  if (isInstalled) return null;

  const handleInstall = async () => {
    const ok = await install();
    if (ok && onInstalledToast) {
      onInstalledToast('CatatKu berhasil dipasang ke layar utama perangkat.');
    }
  };

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={handleInstall}
        className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#356857] text-white font-medium transition-colors hover:bg-[#295345] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[44px] px-4 text-sm'
        }`}
        aria-label="Pasang aplikasi CatatKu"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Pasang Aplikasi</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#DFECE6] text-[#163B2F] dark:bg-[#1E3E33] dark:text-[#D6EFE4] font-medium transition-colors hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'min-h-[40px] px-3.5 text-xs' : 'min-h-[44px] px-4 text-sm'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Pasang di iOS</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Panduan pemasangan CatatKu di iOS"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
          >
            <div className="w-full max-w-sm rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] p-6 shadow-xl border border-[#2A261F]/10 dark:border-white/10">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-semibold text-[#232824] dark:text-[#ECEFE9]">
                  Pasang CatatKu di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full text-[#666E67] hover:bg-[#F1EDE4] dark:text-[#99A39B] dark:hover:bg-[#252D28] cursor-pointer"
                  aria-label="Tutup panduan"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[#4A534D] dark:text-[#B9C4BC]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#356857] dark:text-[#88CBB1] mt-0.5">1.</span>
                  <span>
                    Ketuk tombol <strong className="inline-flex items-center gap-1 font-semibold text-[#232824] dark:text-white"><Share className="w-3.5 h-3.5" /> Bagikan</strong> di bilah bawah Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#356857] dark:text-[#88CBB1] mt-0.5">2.</span>
                  <span>
                    Gulir ke bawah lalu pilih <strong className="font-semibold text-[#232824] dark:text-white">Tambah ke Layar Utama</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#356857] dark:text-[#88CBB1] mt-0.5">3.</span>
                  <span>Ketuk <strong className="font-semibold text-[#232824] dark:text-white">Tambah</strong> untuk membuka CatatKu seperti aplikasi asli.</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 w-full min-h-[44px] rounded-2xl bg-[#356857] text-white text-sm font-medium hover:bg-[#295345] transition-colors cursor-pointer"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-sm z-40 flex items-center gap-2.5 rounded-2xl bg-[#3D2E14] text-[#FDECC8] px-4 py-2.5 text-xs font-medium shadow-lg border border-[#6E5322]"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Mode Offline aktif — Catatan, tugas, jadwal, dan Pomodoro tetap tersimpan lokal.</span>
    </div>
  );
};
