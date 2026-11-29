import React from 'react';
import {
  Compass,
  Crosshair,
  Layers,
  Loader2,
  LocateFixed,
  Maximize2,
  Minus,
  Plus,
} from 'lucide-react';

interface MapControlsProps {
  mapType: 'roadmap' | 'hybrid';
  onToggleMapType: () => void;
  mapHeading: number;
  onResetCompass: () => void;
  followGps: boolean;
  onToggleFollowGps: () => void;
  hasRoute: boolean;
  locatingGps: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitRoute: () => void;
  onLocateMe: () => void;
}

export const MapControls = React.memo(function MapControls({
  mapType,
  onToggleMapType,
  mapHeading,
  onResetCompass,
  followGps,
  onToggleFollowGps,
  hasRoute,
  locatingGps,
  onZoomIn,
  onZoomOut,
  onFitRoute,
  onLocateMe,
}: MapControlsProps) {
  const glassButton =
    'bg-white/93 dark:bg-[#181F1C]/93 backdrop-blur-md border border-[#344B40]/10 dark:border-white/10 shadow-[0_2px_10px_rgba(24,31,28,0.06)] text-[#344B40] dark:text-[#DCE4DF] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] active:scale-95 transition-all cursor-pointer';

  return (
    <div
      className="absolute right-3 top-[74px] sm:top-3 bottom-8 z-10 flex flex-col justify-between items-end pointer-events-none"
      aria-label="Kontrol peta interaktif"
    >
      {/* Top-Right Group: Map Type + Compass */}
      <div className="flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={onToggleMapType}
          className={`pointer-events-auto min-h-[40px] px-3 rounded-2xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${glassButton}`}
          aria-label={mapType === 'roadmap' ? 'Ubah ke tampilan satelit' : 'Ubah ke tampilan peta'}
          title={mapType === 'roadmap' ? 'Ganti ke Satelit' : 'Ganti ke Peta'}
        >
          <Layers className="w-3.5 h-3.5 text-[#648675] dark:text-[#7EC8A9]" />
          <span>{mapType === 'roadmap' ? 'Satelit' : 'Peta'}</span>
        </button>

        <button
          type="button"
          onClick={onResetCompass}
          className={`pointer-events-auto h-10 w-10 sm:h-11 sm:w-11 rounded-full flex items-center justify-center ${glassButton}`}
          aria-label="Arahkan kompas ke utara"
          title="Kompas · Reset arah ke Utara"
        >
          <Compass
            className="w-4 h-4 text-[#344B40] dark:text-[#DCE4DF] transition-transform duration-200"
            style={{ transform: `rotate(${-mapHeading}deg)` }}
          />
        </button>
      </div>

      {/* Bottom-Right Group: Follow GPS, My Location, Fit Route, Zoom In/Out */}
      <div className="flex flex-col items-end gap-2">
        {/* Follow GPS Toggle */}
        <button
          type="button"
          onClick={onToggleFollowGps}
          className={`pointer-events-auto h-10 w-10 sm:h-11 sm:w-11 rounded-full flex items-center justify-center backdrop-blur-md border shadow-[0_2px_10px_rgba(24,31,28,0.06)] active:scale-95 transition-all cursor-pointer ${
            followGps
              ? 'bg-[#344B40] border-[#344B40] text-white hover:bg-[#2A3D34]'
              : 'bg-white/93 dark:bg-[#181F1C]/93 border-[#344B40]/10 dark:border-white/10 text-[#344B40] dark:text-[#DCE4DF] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28]'
          }`}
          aria-pressed={followGps}
          aria-label={followGps ? 'Nonaktifkan Ikuti GPS' : 'Aktifkan Ikuti GPS'}
          title={followGps ? 'Ikuti GPS: Aktif' : 'Ikuti GPS: Nonaktif'}
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        {/* My Location */}
        <button
          type="button"
          onClick={onLocateMe}
          disabled={locatingGps}
          className={`pointer-events-auto h-10 w-10 sm:h-11 sm:w-11 rounded-full flex items-center justify-center disabled:opacity-60 ${glassButton}`}
          aria-label="Pusatkan ke lokasi saya"
          title="Lokasi Saya"
        >
          {locatingGps ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#648675] dark:text-[#7EC8A9]" />
          ) : (
            <Crosshair className="w-4 h-4 text-[#648675] dark:text-[#7EC8A9]" />
          )}
        </button>

        {/* Fit Route (shown when route exists) */}
        {hasRoute && (
          <button
            type="button"
            onClick={onFitRoute}
            className={`pointer-events-auto h-10 w-10 sm:h-11 sm:w-11 rounded-full flex items-center justify-center ${glassButton}`}
            aria-label="Tampilkan seluruh rute"
            title="Sesuaikan seluruh rute"
          >
            <Maximize2 className="w-4 h-4 text-[#648675] dark:text-[#7EC8A9]" />
          </button>
        )}

        {/* Zoom In / Zoom Out Stack */}
        <div
          className="pointer-events-auto flex flex-col rounded-2xl overflow-hidden bg-white/93 dark:bg-[#181F1C]/93 backdrop-blur-md border border-[#344B40]/10 dark:border-white/10 shadow-[0_2px_10px_rgba(24,31,28,0.06)]"
          role="group"
          aria-label="Kontrol perbesaran peta"
        >
          <button
            type="button"
            onClick={onZoomIn}
            className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-[#344B40] dark:text-[#DCE4DF] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] active:scale-95 transition-all cursor-pointer"
            aria-label="Perbesar peta"
            title="Perbesar"
          >
            <Plus className="w-4 h-4" />
          </button>
          <div className="h-px bg-[#344B40]/10 dark:bg-white/10 mx-2" />
          <button
            type="button"
            onClick={onZoomOut}
            className="h-10 w-10 sm:h-11 sm:w-11 flex items-center justify-center text-[#344B40] dark:text-[#DCE4DF] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] active:scale-95 transition-all cursor-pointer"
            aria-label="Perkecil peta"
            title="Perkecil"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
});
