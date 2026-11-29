import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Flame, Pause, Play, RotateCcw, Square } from 'lucide-react';
import { formatDurationClock, formatPace } from '../../utils/geo';

interface MapStatsPanelProps {
  distanceKm: number;
  durationSec: number;
  speedKmh: number | null;
  paceMinPerKm: number | null;
  calories: number;
  selectedWorkoutLabel: string;
  usesGps: boolean;
  isTracking: boolean;
  isPaused: boolean;
  isViewingHistory: boolean;
  viewingDateLabel?: string;
  onStartTracking: () => void;
  onTogglePause: () => void;
  onStopAndSave: () => void;
  onRequestDiscard: () => void;
  onExitHistoryView?: () => void;
}

/**
 * Hybrid Floating Statistics Panel:
 * - Desktop (`lg:`): Floats compactly in the bottom-left of the map canvas, keeping 70%+ of the map open.
 * - Mobile (`< lg`): Docks smoothly at the base of the map canvas as an elevated minimalist sheet,
 *   guaranteeing easy thumb reach and zero overlap with the map's Google attribution or right controls.
 */
export const MapStatsPanel = React.memo(function MapStatsPanel({
  distanceKm,
  durationSec,
  speedKmh,
  paceMinPerKm,
  calories,
  selectedWorkoutLabel,
  usesGps,
  isTracking,
  isPaused,
  isViewingHistory,
  viewingDateLabel,
  onStartTracking,
  onTogglePause,
  onStopAndSave,
  onRequestDiscard,
  onExitHistoryView,
}: MapStatsPanelProps) {
  return (
    <div className="relative z-20 -mt-5 mx-2.5 sm:mx-4 lg:mt-0 lg:mx-0 lg:absolute lg:bottom-8 lg:left-4 lg:w-[376px] xl:w-[396px]">
      <div className="rounded-3xl bg-white/96 dark:bg-[#181F1C]/95 backdrop-blur-md border border-[#344B40]/10 dark:border-white/10 shadow-[0_6px_24px_rgba(24,31,28,0.08)] p-4 sm:p-4.5 space-y-3.5">
        {/* Top Row: Hero Total Jarak + Secondary Calories / Route Legend */}
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium tracking-wide uppercase text-[#6B7069] dark:text-[#9AA49D]">
              Total Jarak
            </p>
            <p className="mt-0.5 font-mono text-[32px] sm:text-[34px] font-bold tabular-nums tracking-tight text-[#344B40] dark:text-[#ECEFE9] leading-none">
              {distanceKm.toFixed(2)}
              <span className="text-xs font-sans font-semibold text-[#648675] dark:text-[#8FC6AE] ml-1.5">
                km
              </span>
            </p>
          </div>

          <div className="flex flex-col items-end gap-1 text-right">
            <span className="inline-flex items-center gap-1 text-xs font-mono tabular-nums font-semibold text-[#565E58] dark:text-[#C5CFC8]">
              <Flame className="w-3.5 h-3.5 text-[#D98D83]" />
              <span>{calories}</span>
              <span className="font-sans text-[11px] font-normal text-[#6B7069] dark:text-[#9AA49D]">
                kkal
              </span>
            </span>

            {isViewingHistory ? (
              <div className="flex items-center gap-2.5 text-[11px] text-[#6B7069] dark:text-[#9AA49D]">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#344B40]" />
                  Mulai
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#C46B60]" />
                  Selesai
                </span>
              </div>
            ) : (
              <span className="text-[11px] text-[#6B7069] dark:text-[#9AA49D]">
                {isTracking
                  ? isPaused
                    ? 'Sesi dijeda'
                    : 'Merekam langsung'
                  : usesGps
                  ? 'Mode GPS aktif'
                  : 'Mode Indoor'}
              </span>
            )}
          </div>
        </div>

        {/* Supporting Metrics Row: Durasi · Kecepatan · Pace */}
        <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#344B40]/8 dark:border-white/8">
          <div className="min-w-0">
            <p className="text-[11px] text-[#6B7069] dark:text-[#9AA49D]">Durasi</p>
            <p className="mt-0.5 font-mono text-base sm:text-[17px] font-semibold tabular-nums text-[#232824] dark:text-[#ECEFE9] leading-tight">
              {formatDurationClock(durationSec)}
            </p>
          </div>

          <div className="min-w-0 border-l border-[#344B40]/8 dark:border-white/8 pl-2.5">
            <p className="text-[11px] text-[#6B7069] dark:text-[#9AA49D]">Kecepatan</p>
            <p className="mt-0.5 font-mono text-base sm:text-[17px] font-semibold tabular-nums text-[#232824] dark:text-[#ECEFE9] leading-tight">
              {speedKmh !== null ? speedKmh.toFixed(1) : '0.0'}
              <span className="text-[10px] font-sans font-normal text-[#6B7069] dark:text-[#9AA49D] ml-0.5">
                km/j
              </span>
            </p>
          </div>

          <div className="min-w-0 border-l border-[#344B40]/8 dark:border-white/8 pl-2.5">
            <p className="text-[11px] text-[#6B7069] dark:text-[#9AA49D]">Pace</p>
            <p className="mt-0.5 font-mono text-base sm:text-[17px] font-semibold tabular-nums text-[#232824] dark:text-[#ECEFE9] leading-tight">
              {formatPace(paceMinPerKm)}
              <span className="text-[10px] font-sans font-normal text-[#6B7069] dark:text-[#9AA49D] ml-0.5">
                /km
              </span>
            </p>
          </div>
        </div>

        {/* Action Controls Row */}
        <div className="pt-0.5">
          <AnimatePresence mode="wait" initial={false}>
            {isViewingHistory ? (
              <motion.div
                key="stats-history"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-xs text-[#6B7069] dark:text-[#9AA49D] truncate">
                  Riwayat tersimpan{viewingDateLabel ? ` · ${viewingDateLabel}` : ''}
                </span>
                {onExitHistoryView && (
                  <button
                    type="button"
                    onClick={onExitHistoryView}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#F7F8F5] dark:bg-[#232D28] border border-[#344B40]/12 dark:border-white/10 text-xs font-semibold text-[#344B40] dark:text-[#DCE4DF] hover:bg-[#ECEFE9] dark:hover:bg-[#2B3731] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                  >
                    Mode Langsung
                  </button>
                )}
              </motion.div>
            ) : !isTracking ? (
              <motion.div
                key="stats-idle"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
              >
                <button
                  type="button"
                  onClick={onStartTracking}
                  className="w-full min-h-[46px] rounded-2xl bg-[#344B40] hover:bg-[#293C33] active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap px-4"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>Mulai {selectedWorkoutLabel}</span>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="stats-active"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.15 }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={onTogglePause}
                  className={`flex-1 min-h-[46px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.985] cursor-pointer whitespace-nowrap px-3 ${
                    isPaused
                      ? 'bg-[#344B40] text-white hover:bg-[#293C33]'
                      : 'bg-[#EEF3F0] dark:bg-[#22352C] text-[#344B40] dark:text-[#DCEFE6] hover:bg-[#E2EBE6] dark:hover:bg-[#2A4237]'
                  }`}
                >
                  {isPaused ? (
                    <Play className="w-4 h-4 fill-current shrink-0" />
                  ) : (
                    <Pause className="w-4 h-4 shrink-0" />
                  )}
                  <span>{isPaused ? 'Lanjut' : 'Jeda'}</span>
                </button>
                <button
                  type="button"
                  onClick={onStopAndSave}
                  className="flex-1 min-h-[46px] rounded-2xl bg-[#B85A4F] hover:bg-[#A14D43] active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap px-3"
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>Selesai</span>
                </button>
                <button
                  type="button"
                  onClick={onRequestDiscard}
                  className="min-h-[46px] min-w-[46px] rounded-2xl bg-[#F7F8F5] dark:bg-[#232D28] border border-[#344B40]/10 dark:border-white/10 text-[#6B7069] dark:text-[#9AA49D] hover:text-[#B85A4F] dark:hover:text-[#E5A39A] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label="Batalkan sesi olahraga"
                  title="Batalkan sesi"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
});
