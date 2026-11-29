import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Flame,
  Footprints,
  Gauge,
  Map as MapIcon,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Signal,
  SignalLow,
  SignalMedium,
  Square,
  Timer,
  WifiOff,
} from 'lucide-react';
import type { WorkoutType } from '../types';
import { formatDurationClock, formatPace } from '../utils/geo';
import type { GpsSignalQuality } from '../utils/geo';

interface GpsStatusHeaderProps {
  selectedType: WorkoutType;
  workoutLabel: string;
  usesGps: boolean;
  isTracking: boolean;
  isPaused: boolean;
  isViewingHistory: boolean;
  gpsStatus: string;
  gpsAccuracyMeters: number | null;
  gpsSignal: GpsSignalQuality;
  showMapForIndoor: boolean;
  onToggleMapForIndoor: () => void;
}

export function GpsStatusHeader({
  selectedType,
  workoutLabel,
  usesGps,
  isTracking,
  isPaused,
  isViewingHistory,
  gpsStatus,
  gpsAccuracyMeters,
  gpsSignal,
  showMapForIndoor,
  onToggleMapForIndoor,
}: GpsStatusHeaderProps) {
  const signalMeta = (() => {
    if (!usesGps) {
      return {
        dotClass: isTracking
          ? isPaused
            ? 'bg-[#B98541]'
            : 'bg-[#356857] dark:bg-[#6ED6B0]'
          : 'bg-[#A6AEA7] dark:bg-[#58655D]',
        signalLabel: null,
        signalColor: 'text-[#666E67] dark:text-[#99A39B]',
        Icon: null,
      };
    }

    switch (gpsSignal) {
      case 'strong':
        return {
          dotClass: 'bg-[#356857] dark:bg-[#6ED6B0]',
          signalLabel: gpsAccuracyMeters !== null ? `GPS kuat · ±${gpsAccuracyMeters} m` : 'GPS kuat',
          signalColor: 'text-[#356857] dark:text-[#88CBB1]',
          Icon: Signal,
        };
      case 'fair':
        return {
          dotClass: 'bg-[#9E733B] dark:bg-[#D9B47C]',
          signalLabel: gpsAccuracyMeters !== null ? `GPS cukup · ±${gpsAccuracyMeters} m` : 'GPS cukup',
          signalColor: 'text-[#8C6531] dark:text-[#DFBE8B]',
          Icon: SignalMedium,
        };
      case 'weak':
        return {
          dotClass: 'bg-[#B04437] dark:bg-[#E89B7A]',
          signalLabel: gpsAccuracyMeters !== null ? `GPS lemah · ±${gpsAccuracyMeters} m` : 'GPS lemah',
          signalColor: 'text-[#B04437] dark:text-[#E89B7A]',
          Icon: SignalLow,
        };
      case 'lost':
        return {
          dotClass: 'bg-[#D98D83]',
          signalLabel: 'Sinyal GPS terputus',
          signalColor: 'text-[#B85A4F] dark:text-[#E5A39A]',
          Icon: WifiOff,
        };
      case 'denied':
        return {
          dotClass: 'bg-[#D98D83]',
          signalLabel: 'Izin GPS nonaktif',
          signalColor: 'text-[#B85A4F] dark:text-[#E5A39A]',
          Icon: WifiOff,
        };
      case 'searching':
        return {
          dotClass: 'bg-[#9E733B] dark:bg-[#D9B47C]',
          signalLabel: 'Mencari GPS...',
          signalColor: 'text-[#666E67] dark:text-[#99A39B]',
          Icon: SignalMedium,
        };
      default:
        return {
          dotClass: 'bg-[#A6AEA7] dark:bg-[#58655D]',
          signalLabel: 'GPS siaga',
          signalColor: 'text-[#666E67] dark:text-[#99A39B]',
          Icon: Signal,
        };
    }
  })();

  const SignalIcon = signalMeta.Icon;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
      <div className="flex items-center gap-2 min-w-0">
        <span className={`h-2 w-2 rounded-full shrink-0 ${signalMeta.dotClass}`} />
        <span className="text-xs font-medium text-[#464F49] dark:text-[#C5CFC8] truncate">
          {isTracking
            ? isPaused
              ? `${workoutLabel} dijeda · GPS diistirahatkan`
              : `Merekam ${workoutLabel} · aktif walau pindah tab`
            : gpsStatus}
        </span>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {usesGps && SignalIcon && signalMeta.signalLabel && (
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-mono tabular-nums font-medium ${signalMeta.signalColor}`}
            aria-label={signalMeta.signalLabel}
          >
            <SignalIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{signalMeta.signalLabel}</span>
          </span>
        )}

        {selectedType === 'latihan' && !isViewingHistory && (
          <button
            type="button"
            onClick={onToggleMapForIndoor}
            className="min-h-[36px] px-3 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-xs font-medium text-[#356857] dark:text-[#88CBB1] inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 transition-opacity"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>{showMapForIndoor ? 'Tampilan Indoor' : 'Tampilkan Peta'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

interface WorkoutTelemetryPanelProps {
  displayType: WorkoutType;
  displayDistanceKm: number;
  displayDurationSec: number;
  displayPace: number | null;
  displaySpeedKmh: number | null;
  displayCalories: number;
  selectedWorkoutLabel: string;
  usesGps: boolean;
  isTracking: boolean;
  isPaused: boolean;
  sessionStreets: string[];
  onStartTracking: () => void;
  onTogglePause: () => void;
  onStopAndSave: () => void;
  onRequestDiscard: () => void;
}

export function WorkoutTelemetryPanel({
  displayType,
  displayDistanceKm,
  displayDurationSec,
  displayPace,
  displaySpeedKmh,
  displayCalories,
  selectedWorkoutLabel,
  usesGps,
  isTracking,
  isPaused,
  sessionStreets,
  onStartTracking,
  onTogglePause,
  onStopAndSave,
  onRequestDiscard,
}: WorkoutTelemetryPanelProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        {/* 4 Balanced, High-Legibility Telemetry Readouts */}
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] border border-[#2A261F]/7 dark:border-white/7 px-3.5 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
              <span>Jarak</span>
            </span>
            <p className="mt-1.5 font-mono text-[22px] sm:text-2xl font-bold tabular-nums tracking-tight text-[#232824] dark:text-[#ECEFE9] leading-none">
              {displayDistanceKm.toFixed(2)}
              <span className="text-[11px] font-sans font-medium text-[#666E67] dark:text-[#99A39B] ml-1">
                km
              </span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] border border-[#2A261F]/7 dark:border-white/7 px-3.5 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
              <span>Durasi</span>
            </span>
            <p className="mt-1.5 font-mono text-[22px] sm:text-2xl font-bold tabular-nums tracking-tight text-[#232824] dark:text-[#ECEFE9] leading-none">
              {formatDurationClock(displayDurationSec)}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] border border-[#2A261F]/7 dark:border-white/7 px-3.5 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-[#6B785F] dark:text-[#A8B899]" />
              <span>{displayType === 'sepeda' ? 'Kecepatan' : 'Pace'}</span>
            </span>
            <p className="mt-1.5 font-mono text-[22px] sm:text-2xl font-bold tabular-nums tracking-tight text-[#232824] dark:text-[#ECEFE9] leading-none">
              {displayType === 'sepeda'
                ? displaySpeedKmh !== null
                  ? displaySpeedKmh.toFixed(1)
                  : '0.0'
                : formatPace(displayPace)}
              <span className="text-[11px] font-sans font-medium text-[#666E67] dark:text-[#99A39B] ml-1">
                {displayType === 'sepeda' ? 'km/j' : '/km'}
              </span>
            </p>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#161B18] border border-[#2A261F]/7 dark:border-white/7 px-3.5 py-3 flex flex-col justify-between">
            <span className="text-[11px] font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#B04437] dark:text-[#E89B7A]" />
              <span>Kalori</span>
            </span>
            <p className="mt-1.5 font-mono text-[22px] sm:text-2xl font-bold tabular-nums tracking-tight text-[#232824] dark:text-[#ECEFE9] leading-none">
              {displayCalories}
              <span className="text-[11px] font-sans font-medium text-[#666E67] dark:text-[#99A39B] ml-1">
                kkal
              </span>
            </p>
          </div>
        </div>

        {/* Ergonomic Activity Session Controls (Idle -> Recording / Paused) */}
        <div className="lg:col-span-4 flex flex-col justify-center">
          <AnimatePresence mode="wait" initial={false}>
            {!isTracking ? (
              <motion.div
                key="controls-idle"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="h-full flex flex-col justify-center gap-1.5"
              >
                <button
                  type="button"
                  onClick={onStartTracking}
                  className="w-full min-h-[54px] rounded-2xl bg-[#356857] hover:bg-[#295345] active:scale-[0.985] text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 shadow-xs transition-all cursor-pointer whitespace-nowrap px-4"
                >
                  <Play className="w-4 h-4 fill-current shrink-0" />
                  <span>
                    {usesGps
                      ? `Mulai ${selectedWorkoutLabel} (GPS)`
                      : `Mulai ${selectedWorkoutLabel}`}
                  </span>
                </button>
                <p className="text-[11px] text-center text-[#666E67] dark:text-[#99A39B] truncate px-1">
                  {usesGps
                    ? 'Rute GPS & durasi tetap aktif walau pindah tab'
                    : 'Timer & penghitung set untuk latihan indoor'}
                </p>
              </motion.div>
            ) : (
              <motion.div
                key="controls-active"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="flex items-center gap-2 h-full"
              >
                <button
                  type="button"
                  onClick={onTogglePause}
                  className={`flex-1 min-h-[54px] rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap px-3 ${
                    isPaused
                      ? 'bg-[#356857] text-white hover:bg-[#295345]'
                      : 'bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] hover:opacity-90'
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
                  className="flex-1 min-h-[54px] rounded-2xl bg-[#B04437] hover:bg-[#95382D] active:scale-[0.98] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap px-3"
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>Selesai</span>
                </button>
                <button
                  type="button"
                  onClick={onRequestDiscard}
                  className="min-h-[54px] min-w-[48px] rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#666E67] dark:text-[#99A39B] hover:text-[#B04437] dark:hover:text-[#F09E93] flex items-center justify-center transition-colors cursor-pointer shrink-0"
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

      {/* Live streets passed during active run */}
      <AnimatePresence>
        {sessionStreets.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-2xl bg-[#E9F0EC] dark:bg-[#192A23] px-4 py-2.5 flex items-center gap-2 text-xs text-[#1F4A3B] dark:text-[#B9E2D1]"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="font-medium shrink-0">Jalur dilalui:</span>
            <span className="truncate">{sessionStreets.join(' → ')}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
