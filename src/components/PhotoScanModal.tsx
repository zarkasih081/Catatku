import React, { useCallback, useState } from 'react';
import { Camera, ImagePlus, X, Loader2, Check, Sparkles, AlertCircle } from 'lucide-react';
import type { NoteCategory } from '../types';
import { compressImageToBase64, requestPhotoScan } from '../utils/aiClient';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useModalKey } from '../hooks/useModalKey';

interface PhotoScanResult {
  title: string;
  category: NoteCategory;
  content: string;
  checklistSuggestions: string[];
}

interface PhotoScanModalProps {
  open: boolean;
  hasActiveNote: boolean;
  onClose: () => void;
  onSaveScannedNote: (result: PhotoScanResult, appendToActive: boolean) => void;
}

export const PhotoScanModal: React.FC<PhotoScanModalProps> = ({
  open,
  hasActiveNote,
  onClose,
  onSaveScannedNote,
}) => {
  const isOnline = useOnlineStatus();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<PhotoScanResult | null>(null);

  const resetAll = useCallback(() => {
    setPreviewUrl(null);
    setImagePayload(null);
    setScanResult(null);
    setErrorMsg(null);
  }, []);

  const handleClose = useCallback(() => {
    resetAll();
    onClose();
  }, [resetAll, onClose]);

  useModalKey(open, handleClose);

  if (!open) return null;

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setScanResult(null);
    try {
      const compressed = await compressImageToBase64(file);
      setPreviewUrl(compressed.previewUrl);
      setImagePayload({ base64: compressed.base64, mimeType: compressed.mimeType });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat foto.');
    }
  };

  const handleRunScan = async () => {
    if (!imagePayload) return;
    if (!isOnline) {
      setErrorMsg('Pemindaian foto catatan AI memerlukan koneksi internet.');
      return;
    }

    setIsScanning(true);
    setErrorMsg(null);
    try {
      const res = await requestPhotoScan(imagePayload.base64, imagePayload.mimeType);
      setScanResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memindai foto catatan.');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scan Foto Catatan"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] shadow-2xl border border-[#2A261F]/10 dark:border-white/10 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 border-b border-[#2A261F]/8 dark:border-white/8">
          <div>
            <h2 className="text-lg font-semibold text-[#232824] dark:text-[#ECEFE9]">
              Scan Foto Catatan
            </h2>
            <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
              Ubah foto papan tulis, buku tulis, atau halaman buku menjadi teks rapi
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#666E67] hover:bg-[#F1EDE4] dark:text-[#99A39B] dark:hover:bg-[#252D28] cursor-pointer"
            aria-label="Tutup jendela scan foto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[#FCECEB] dark:bg-[#381E1E] text-[#8E2A2A] dark:text-[#F5B4B4] px-4 py-3 text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Upload / Camera Triggers */}
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] hover:bg-[#E6E0D3] dark:hover:bg-[#2E3832] p-4 min-h-[88px] text-center transition-colors cursor-pointer">
              <Camera className="w-6 h-6 text-[#356857] dark:text-[#88CBB1]" />
              <span className="text-xs font-medium text-[#232824] dark:text-[#ECEFE9]">
                Ambil Foto Kamera
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileSelected}
                className="hidden"
              />
            </label>

            <label className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] hover:bg-[#E6E0D3] dark:hover:bg-[#2E3832] p-4 min-h-[88px] text-center transition-colors cursor-pointer">
              <ImagePlus className="w-6 h-6 text-[#356857] dark:text-[#88CBB1]" />
              <span className="text-xs font-medium text-[#232824] dark:text-[#ECEFE9]">
                Pilih dari Galeri
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileSelected}
                className="hidden"
              />
            </label>
          </div>

          {previewUrl && (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-2xl bg-[#141816] border border-[#E6E0D4] dark:border-white/10">
                <img
                  src={previewUrl}
                  alt="Pratinjau foto catatan yang akan dipindai"
                  referrerPolicy="no-referrer"
                  className="w-full max-h-56 object-contain"
                />
              </div>

              {!scanResult && (
                <button
                  type="button"
                  onClick={handleRunScan}
                  disabled={isScanning}
                  className="w-full min-h-[46px] rounded-2xl bg-[#356857] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#295345] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {isScanning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Membaca tulisan dari foto...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Ekstrak Teks dari Foto</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {scanResult && (
            <div className="space-y-3 pt-2 border-t border-[#EAE5DA] dark:border-white/8">
              <div>
                <label className="block text-xs font-medium text-[#666E67] dark:text-[#99A39B] mb-1">
                  Judul Catatan
                </label>
                <input
                  type="text"
                  value={scanResult.title}
                  onChange={(e) => setScanResult({ ...scanResult, title: e.target.value })}
                  className="w-full min-h-[42px] rounded-xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 px-3.5 text-sm font-medium text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] dark:focus:ring-[#88CBB1]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#666E67] dark:text-[#99A39B] mb-1">
                  Hasil Ekstraksi Teks ({scanResult.category})
                </label>
                <textarea
                  rows={6}
                  value={scanResult.content}
                  onChange={(e) => setScanResult({ ...scanResult, content: e.target.value })}
                  className="w-full rounded-xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 p-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] focus:outline-none focus:ring-2 focus:ring-[#356857] dark:focus:ring-[#88CBB1] leading-relaxed"
                />
              </div>
            </div>
          )}
        </div>

        {scanResult && (
          <div className="px-5 py-4 border-t border-[#2A261F]/8 dark:border-white/8 bg-[#FAF8F4] dark:bg-[#1B221F] flex flex-wrap items-center justify-end gap-2.5 pb-safe">
            {hasActiveNote && (
              <button
                type="button"
                onClick={() => {
                  onSaveScannedNote(scanResult, true);
                  resetAll();
                  onClose();
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-sm font-medium hover:bg-[#E6E0D3] dark:hover:bg-[#2F3A34] transition-colors cursor-pointer"
              >
                Sisipkan ke Catatan Aktif
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onSaveScannedNote(scanResult, false);
                resetAll();
                onClose();
              }}
              className="min-h-[44px] px-5 rounded-2xl bg-[#356857] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#295345] transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Simpan Catatan Baru</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
