import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  MapPin,
  Navigation,
  Settings,
  Signal,
  SignalLow,
  SignalMedium,
  WifiOff,
  X,
} from 'lucide-react';
import type { GpsSignalQuality, ReverseGeocodeResult } from '../../utils/geo';

interface MapHeaderProps {
  activityLabel: string;
  isTracking: boolean;
  isPaused: boolean;
  isViewingHistory: boolean;
  viewingTitle?: string;
  onExitHistoryView?: () => void;
  gpsSignal: GpsSignalQuality;
  gpsAccuracyMeters: number | null;
  gpsStatus: string;
  activeStreet: ReverseGeocodeResult | null;
  inspectedPoint: { lat: number; lng: number } | null;
  inspectingRoad: boolean;
  onClearInspected: () => void;
  onNavigateHome?: () => void;
  onOpenSettings?: () => void;
}

export const MapHeader = React.memo(function MapHeader({
  activityLabel,
  isTracking,
  isPaused,
  isViewingHistory,
  viewingTitle,
  onExitHistoryView,
  gpsSignal,
  gpsAccuracyMeters,
  gpsStatus,
  activeStreet,
  inspectedPoint,
  inspectingRoad,
  onClearInspected,
  onNavigateHome,
  onOpenSettings,
}: MapHeaderProps) {
  const signalMeta = (() => {
    switch (gpsSignal) {
      case 'strong':
        return {
          label: gpsAccuracyMeters !== null ? `±${gpsAccuracyMeters}m` : 'GPS Kuat',
          dotClass: 'bg-[#648675] dark:bg-[#7EC8A9]',
          textClass: 'text-[#344B40] dark:text-[#A4D8C1]',
          Icon: Signal,
        };
      case 'fair':
        return {
          label: gpsAccuracyMeters !== null ? `±${gpsAccuracyMeters}m` : 'GPS Cukup',
          dotClass: 'bg-[#B98541]',
          textClass: 'text-[#8C6531] dark:text-[#E2C28F]',
          Icon: SignalMedium,
        };
      case 'weak':
        return {
          label: gpsAccuracyMeters !== null ? `±${gpsAccuracyMeters}m` : 'GPS Lemah',
          dotClass: 'bg-[#D98D83]',
          textClass: 'text-[#B85A4F] dark:text-[#E5A39A]',
          Icon: SignalLow,
        };
      case 'lost':
        return {
          label: 'Sinyal Terputus',
          dotClass: 'bg-[#D98D83]',
          textClass: 'text-[#B85A4F] dark:text-[#E5A39A]',
          Icon: AlertTriangle,
        };
      case 'denied':
        return {
          label: 'GPS Nonaktif',
          dotClass: 'bg-[#D98D83]',
          textClass: 'text-[#B85A4F] dark:text-[#E5A39A]',
          Icon: WifiOff,
        };
      case 'searching':
        return {
          label: 'Mencari...',
          dotClass: 'bg-[#648675]',
          textClass: 'text-[#6B7069] dark:text-[#9AA49D]',
          Icon: SignalMedium,
        };
      default:
        return {
          label: 'Siaga',
          dotClass: 'bg-[#A6AEA7] dark:bg-[#5E6A63]',
          textClass: 'text-[#6B7069] dark:text-[#9AA49D]',
          Icon: Signal,
        };
    }
  })();

  const SignalIcon = signalMeta.Icon;
  const showSignalWarning =
    isTracking && !isPaused && (gpsSignal === 'lost' || gpsSignal === 'denied');

  const subtitleText = inspectingRoad
    ? 'Membaca nama jalan...'
    : activeStreet
    ? activeStreet.areaName
      ? `${activeStreet.streetName} · ${activeStreet.areaName}`
      : activeStreet.streetName
    : gpsStatus;

  return (
    <div className="absolute top-3 left-3 right-3 z-10 flex flex-col gap-2 pointer-events-none">
      <div className="flex items-start justify-between gap-2">
        {/* Main Floating Header Capsule */}
        <div className="pointer-events-auto flex items-center gap-2 min-w-0 max-w-full sm:max-w-[460px] rounded-2xl bg-white/93 dark:bg-[#181F1C]/93 backdrop-blur-md border border-[#344B40]/10 dark:border-white/10 shadow-[0_2px_12px_rgba(24,31,28,0.06)] px-2.5 py-2">
          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#344B40] dark:text-[#DCE4DF] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] transition-colors cursor-pointer shrink-0"
              aria-label="Kembali ke Beranda"
              title="Beranda"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="min-w-0 flex-1 pr-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`h-2 w-2 rounded-full shrink-0 ${signalMeta.dotClass}`} />
              <span className="text-xs sm:text-[13px] font-semibold font-display text-[#344B40] dark:text-[#ECEFE9] truncate">
                {isViewingHistory && viewingTitle
                  ? viewingTitle
                  : isTracking
                  ? isPaused
                    ? `${activityLabel} · Dijeda`
                    : `${activityLabel} · Aktif`
                  : activityLabel}
              </span>
              <span
                className={`hidden xs:inline-flex sm:inline-flex items-center gap-1 text-[11px] font-mono tabular-nums font-medium shrink-0 ${signalMeta.textClass}`}
                title={gpsStatus}
              >
                <SignalIcon className="w-3 h-3 shrink-0" />
                <span>{signalMeta.label}</span>
              </span>
            </div>

            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#6B7069] dark:text-[#9AA49D] min-w-0">
              {inspectingRoad ? (
                <Loader2 className="w-3 h-3 animate-spin text-[#648675] shrink-0" />
              ) : isViewingHistory ? (
                <Navigation className="w-3 h-3 text-[#648675] dark:text-[#7EC8A9] shrink-0" />
              ) : (
                <MapPin className="w-3 h-3 text-[#648675] dark:text-[#7EC8A9] shrink-0" />
              )}
              <span className="truncate">{subtitleText}</span>
            </div>
          </div>

          {inspectedPoint && (
            <button
              type="button"
              onClick={onClearInspected}
              className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#6B7069] dark:text-[#9AA49D] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] transition-colors cursor-pointer shrink-0"
              aria-label="Hapus titik jalan dipilih"
              title="Hapus pin jalan"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {isViewingHistory && onExitHistoryView ? (
            <button
              type="button"
              onClick={onExitHistoryView}
              className="min-h-[36px] px-3 rounded-xl bg-[#344B40] hover:bg-[#2A3D34] text-white text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap transition-colors"
            >
              Tutup
            </button>
          ) : onOpenSettings ? (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[#59625C] dark:text-[#B4BEB7] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] transition-colors cursor-pointer shrink-0"
              aria-label="Buka Pengaturan CatatKu"
              title="Pengaturan"
            >
              <Settings className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Subtle GPS Signal-Lost Warning Banner during Active Tracking */}
      {showSignalWarning && (
        <div
          role="status"
          className="pointer-events-auto self-start max-w-full sm:max-w-[460px] rounded-2xl bg-[#FDF4F2]/95 dark:bg-[#2F1F1D]/95 backdrop-blur-md border border-[#D98D83]/45 px-3.5 py-2 shadow-xs flex items-center gap-2 text-xs text-[#9C453B] dark:text-[#F0B4AC]"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#C46B60]" />
          <span className="truncate font-medium">
            {gpsSignal === 'denied'
              ? 'Izin GPS nonaktif — durasi tetap direkam'
              : 'Sinyal GPS terputus — mencari ulang tanpa menghentikan timer'}
          </span>
        </div>
      )}
    </div>
  );
});
