import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Bike,
  Dumbbell,
  FileText,
  Flame,
  Footprints,
  Map as MapIcon,
  MapPin,
  Plus,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import type {
  RoutePoint,
  ScheduleEvent,
  WorkoutMood,
  WorkoutSession,
  WorkoutType,
} from '../types';
import { getOffsetDateISO, getTodayISO } from '../data/seedData';
import { estimateCalories, formatDurationClock, formatPace } from '../utils/geo';
import type { WorkoutTrackerController } from '../hooks/useWorkoutTracker';
import { useModalKey } from '../hooks/useModalKey';
import { RunningMap } from './RunningMap';
import { ConfirmDialog } from './ConfirmDialog';
import { WorkoutSaveModal } from './WorkoutSaveModal';
import { GpsStatusHeader, WorkoutTelemetryPanel } from './WorkoutTelemetryPanel';
import { MapStatsPanel } from './maps/MapStatsPanel';

interface SportsViewProps {
  workouts: WorkoutSession[];
  weeklyGoalKm: number;
  tracker: WorkoutTrackerController;
  darkMode: boolean;
  initialViewingWorkoutId?: string | null;
  onClearInitialViewingWorkout?: () => void;
  onUpdateWeeklyGoalKm: (goalKm: number) => void;
  onAddWorkout: (workout: WorkoutSession) => void;
  onDeleteWorkout: (id: string) => void;
  onScheduleWorkout: (event: ScheduleEvent) => void;
  onSaveWorkoutToNote: (workout: WorkoutSession) => void;
  onNavigateHome?: () => void;
  onOpenSettings?: () => void;
  onToast: (msg: string) => void;
}

const WORKOUT_TYPES: {
  id: WorkoutType;
  label: string;
  defaultTitle: string;
  icon: React.ComponentType<{ className?: string }>;
  usesGps: boolean;
}[] = [
  { id: 'lari', label: 'Lari', defaultTitle: 'Lari Harian', icon: Footprints, usesGps: true },
  { id: 'jalan', label: 'Jalan Cepat', defaultTitle: 'Jalan Cepat', icon: Activity, usesGps: true },
  { id: 'sepeda', label: 'Bersepeda', defaultTitle: 'Bersepeda Santai', icon: Bike, usesGps: true },
  { id: 'latihan', label: 'Latihan Beban', defaultTitle: 'Latihan Kekuatan / HIIT', icon: Dumbbell, usesGps: false },
];

const WEEKLY_GOAL_PRESETS = [5, 10, 15, 25, 40];

function getWorkoutLabel(type: WorkoutType): string {
  return WORKOUT_TYPES.find((t) => t.id === type)?.label || 'Olahraga';
}

function formatDateID(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function SportsView({
  workouts,
  weeklyGoalKm,
  tracker,
  darkMode,
  initialViewingWorkoutId,
  onClearInitialViewingWorkout,
  onUpdateWeeklyGoalKm,
  onAddWorkout,
  onDeleteWorkout,
  onScheduleWorkout,
  onSaveWorkoutToNote,
  onNavigateHome,
  onOpenSettings,
  onToast,
}: SportsViewProps) {
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const onNavigateHomeRef = useRef(onNavigateHome);
  const onOpenSettingsRef = useRef(onOpenSettings);

  useEffect(() => {
    onNavigateHomeRef.current = onNavigateHome;
  }, [onNavigateHome]);

  useEffect(() => {
    onOpenSettingsRef.current = onOpenSettings;
  }, [onOpenSettings]);

  const stableNavigateHome = useCallback(() => {
    onNavigateHomeRef.current?.();
  }, []);

  const stableOpenSettings = useCallback(() => {
    onOpenSettingsRef.current?.();
  }, []);

  const {
    selectedType,
    setSelectedType,
    isTracking,
    isPaused,
    elapsedSeconds,
    distanceKm,
    indoorSets,
    incrementIndoorSets,
    resetIndoorSets,
    routePoints,
    currentPosition,
    currentHeading,
    currentStreet,
    sessionStreets,
    gpsStatus,
    gpsAccuracyMeters,
    gpsSignal,
    locatingGps,
  } = tracker;

  const handleExitHistoryView = useCallback(() => {
    setViewingWorkoutId(null);
  }, []);

  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [pendingDeleteWorkout, setPendingDeleteWorkout] = useState<WorkoutSession | null>(null);
  const [showMapForIndoor, setShowMapForIndoor] = useState(false);

  // Viewing a saved workout route on the map
  const [viewingWorkoutId, setViewingWorkoutId] = useState<string | null>(null);
  const [historyFilter, setHistoryFilter] = useState<WorkoutType | 'semua'>('semua');
  const [editingGoal, setEditingGoal] = useState(false);

  // Save / Manual log modal state
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [pendingRoutePoints, setPendingRoutePoints] = useState<RoutePoint[]>([]);
  const [pendingElapsedSec, setPendingElapsedSec] = useState(0);
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<WorkoutType>('lari');
  const [formDate, setFormDate] = useState(getTodayISO);
  const [formDistanceKm, setFormDistanceKm] = useState('0');
  const [formDurationMin, setFormDurationMin] = useState('30');
  const [formLocationLabel, setFormLocationLabel] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formMood, setFormMood] = useState<WorkoutMood>('mantap');
  const [alsoScheduleNext, setAlsoScheduleNext] = useState(false);

  useModalKey(saveModalOpen, () => setSaveModalOpen(false));

  // Jump directly to a saved workout when selected from QuickSearch
  useEffect(() => {
    if (!initialViewingWorkoutId) return;
    setViewingWorkoutId(initialViewingWorkoutId);
    onClearInitialViewingWorkout?.();
    window.setTimeout(() => {
      mapStageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, [initialViewingWorkoutId, onClearInitialViewingWorkout]);

  const handleStartTracking = () => {
    setViewingWorkoutId(null);
    tracker.startTracking();
  };

  const handleDiscardActiveSession = () => {
    tracker.discardSession();
    setConfirmDiscardOpen(false);
  };

  const handleStopAndPrepareSave = () => {
    const snap = tracker.stopForSave();
    const meta = WORKOUT_TYPES.find((t) => t.id === snap.type);
    setIsManualEntry(false);
    setPendingRoutePoints(snap.routePoints);
    setPendingElapsedSec(snap.elapsedSeconds);
    setFormType(snap.type);
    setFormTitle(meta?.defaultTitle || 'Sesi Olahraga');
    setFormDate(getTodayISO());
    setFormDistanceKm(snap.distanceKm > 0 ? snap.distanceKm.toFixed(2) : '0');
    setFormDurationMin(String(Math.max(1, Math.round(snap.elapsedSeconds / 60))));
    setFormLocationLabel(
      snap.sessionStreets.length > 0
        ? snap.sessionStreets.slice(0, 2).join(' — ')
        : snap.currentStreet?.streetName || ''
    );
    setFormNotes(snap.indoorSets > 0 ? `${snap.indoorSets} set latihan selesai.` : '');
    setFormMood('mantap');
    setAlsoScheduleNext(false);
    setSaveModalOpen(true);
  };

  const handleOpenManualEntry = () => {
    const meta = WORKOUT_TYPES.find((t) => t.id === selectedType);
    setIsManualEntry(true);
    setPendingRoutePoints([]);
    setPendingElapsedSec(0);
    setFormType(selectedType);
    setFormTitle(meta?.defaultTitle || 'Sesi Olahraga');
    setFormDate(getTodayISO());
    setFormDistanceKm(selectedType === 'latihan' ? '0' : '3.0');
    setFormDurationMin('30');
    setFormLocationLabel('');
    setFormNotes('');
    setFormMood('mantap');
    setAlsoScheduleNext(false);
    setSaveModalOpen(true);
  };

  const handleSubmitWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedDist = Math.max(0, Number(formDistanceKm) || 0);
    const durationSec = isManualEntry
      ? Math.max(60, Math.round((Number(formDurationMin) || 1) * 60))
      : Math.max(pendingElapsedSec, Math.round((Number(formDurationMin) || 1) * 60));

    const pace = parsedDist >= 0.05 ? durationSec / 60 / parsedDist : null;
    const calories = estimateCalories(formType, durationSec, parsedDist);

    const newWorkout: WorkoutSession = {
      id: `wrk-${Date.now()}`,
      type: formType,
      title: formTitle.trim() || `${getWorkoutLabel(formType)} Harian`,
      date: formDate || getTodayISO(),
      durationSeconds: durationSec,
      distanceKm: Number(parsedDist.toFixed(2)),
      avgPaceMinPerKm: pace ? Number(pace.toFixed(2)) : null,
      calories,
      routePoints: isManualEntry ? [] : pendingRoutePoints,
      locationLabel: formLocationLabel.trim() || undefined,
      notes: formNotes.trim(),
      mood: formMood,
      createdAt: new Date().toISOString(),
    };

    onAddWorkout(newWorkout);

    if (alsoScheduleNext) {
      const nextDate = getOffsetDateISO(2);
      const nextEvent: ScheduleEvent = {
        id: `evt-wrk-${Date.now()}`,
        title: `Olahraga: ${getWorkoutLabel(formType)}`,
        date: nextDate,
        startTime: '06:30',
        endTime: '07:15',
        location: formLocationLabel.trim() || 'Rute Olahraga Pilihan',
        category: 'Harian',
        description: `Jadwal lanjutan dari sesi "${newWorkout.title}".`,
        completed: false,
        reminderMinutesBefore: 15,
      };
      onScheduleWorkout(nextEvent);
    }

    tracker.resetAfterSave();
    setPendingRoutePoints([]);
    setPendingElapsedSec(0);
    setSaveModalOpen(false);
  };

  // Weekly stats & personal records
  const stats = useMemo(() => {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(now.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    let weekDistance = 0;
    let weekSessions = 0;
    let weekCalories = 0;
    let bestDistance = 0;
    let bestPace: number | null = null;

    for (const w of workouts) {
      if (w.distanceKm > bestDistance) bestDistance = w.distanceKm;
      if (
        w.type === 'lari' &&
        w.distanceKm >= 1 &&
        w.avgPaceMinPerKm !== null &&
        (bestPace === null || w.avgPaceMinPerKm < bestPace)
      ) {
        bestPace = w.avgPaceMinPerKm;
      }

      const [y, m, d] = w.date.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      if (dt >= sevenDaysAgo) {
        weekDistance += w.distanceKm;
        weekSessions += 1;
        weekCalories += w.calories;
      }
    }

    const goalPct =
      weeklyGoalKm > 0 ? Math.min(100, Math.round((weekDistance / weeklyGoalKm) * 100)) : 0;

    return {
      weekDistance: Number(weekDistance.toFixed(2)),
      weekSessions,
      weekCalories,
      bestDistance: Number(bestDistance.toFixed(2)),
      bestPace,
      goalPct,
    };
  }, [workouts, weeklyGoalKm]);

  const livePace = distanceKm >= 0.05 ? elapsedSeconds / 60 / distanceKm : null;
  const liveSpeedKmh =
    distanceKm >= 0.05 && elapsedSeconds > 0 ? distanceKm / (elapsedSeconds / 3600) : null;
  const liveCalories = estimateCalories(selectedType, elapsedSeconds, distanceKm);

  const viewingWorkout = useMemo(
    () => workouts.find((w) => w.id === viewingWorkoutId) || null,
    [workouts, viewingWorkoutId]
  );

  // Sync the 4 telemetry cards with either the viewed saved route or live session
  const displayType: WorkoutType = viewingWorkout ? viewingWorkout.type : selectedType;
  const displayDistanceKm = viewingWorkout ? viewingWorkout.distanceKm : distanceKm;
  const displayDurationSec = viewingWorkout ? viewingWorkout.durationSeconds : elapsedSeconds;
  const displayPace = viewingWorkout ? viewingWorkout.avgPaceMinPerKm : livePace;
  const displaySpeedKmh = viewingWorkout
    ? viewingWorkout.distanceKm >= 0.05 && viewingWorkout.durationSeconds > 0
      ? viewingWorkout.distanceKm / (viewingWorkout.durationSeconds / 3600)
      : null
    : liveSpeedKmh;
  const displayCalories = viewingWorkout ? viewingWorkout.calories : liveCalories;

  const displayedRoutePoints = viewingWorkout ? viewingWorkout.routePoints : routePoints;
  const isIndoorStage = selectedType === 'latihan' && !viewingWorkout && !showMapForIndoor;

  const filteredWorkouts = useMemo(() => {
    return workouts.filter((w) => historyFilter === 'semua' || w.type === historyFilter);
  }, [workouts, historyFilter]);

  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - stats.goalPct / 100);

  const activeTypeMeta = WORKOUT_TYPES.find((t) => t.id === selectedType);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-24 lg:pb-10">
      {/* Activity Type Selector + Quick Actions Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {WORKOUT_TYPES.map((item) => {
            const Icon = item.icon;
            const active = selectedType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isTracking}
                onClick={() => {
                  setSelectedType(item.id);
                  if (item.id !== 'latihan') setShowMapForIndoor(false);
                }}
                className={`min-h-[42px] px-4 rounded-2xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 shrink-0 whitespace-nowrap transition-all cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'bg-[#344B40] text-white shadow-xs'
                    : 'bg-white dark:bg-[#1C231F] border border-[#344B40]/10 dark:border-white/10 text-[#464F49] dark:text-[#C5CFC8] hover:bg-[#F7F8F5] dark:hover:bg-[#232D28]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {selectedType === 'latihan' && !viewingWorkout && (
            <button
              type="button"
              onClick={() => setShowMapForIndoor((v) => !v)}
              className="min-h-[42px] px-3.5 rounded-2xl bg-[#F7F8F5] dark:bg-[#232D28] border border-[#344B40]/10 dark:border-white/10 text-xs font-medium text-[#344B40] dark:text-[#A4D8C1] inline-flex items-center gap-1.5 hover:bg-[#ECEFE9] dark:hover:bg-[#2B3731] cursor-pointer whitespace-nowrap transition-colors"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{showMapForIndoor ? 'Tampilan Indoor' : 'Tampilkan Peta'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenManualEntry}
            disabled={isTracking}
            className="min-h-[42px] px-4 rounded-2xl bg-white dark:bg-[#1C231F] border border-[#344B40]/10 dark:border-white/10 text-[#344B40] dark:text-[#ECEFE9] text-xs sm:text-sm font-medium hover:bg-[#F7F8F5] dark:hover:bg-[#232D28] disabled:opacity-50 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#648675] dark:text-[#7EC8A9]" />
            <span>Catat Manual</span>
          </button>
        </div>
      </div>

      {/* HERO HYBRID MAP / INDOOR LIVE TRACKER STAGE */}
      <section ref={mapStageRef} className="space-y-3">
        {isIndoorStage ? (
          <div className="rounded-3xl bg-white dark:bg-[#1C231F] border border-[#344B40]/10 dark:border-white/10 shadow-[0_2px_12px_rgba(24,31,28,0.04)] p-4 sm:p-5 space-y-4">
            <GpsStatusHeader
              selectedType={selectedType}
              workoutLabel={getWorkoutLabel(selectedType)}
              usesGps={false}
              isTracking={isTracking}
              isPaused={isPaused}
              isViewingHistory={false}
              gpsStatus={gpsStatus}
              gpsAccuracyMeters={gpsAccuracyMeters}
              gpsSignal={gpsSignal}
              showMapForIndoor={showMapForIndoor}
              onToggleMapForIndoor={() => setShowMapForIndoor((v) => !v)}
            />

            <div className="rounded-3xl bg-[#F7F8F5] dark:bg-[#161C19] border border-[#344B40]/8 dark:border-white/8 p-6 sm:p-8 flex flex-col items-center text-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-[#E3EDE7] dark:bg-[#1F352B] text-[#344B40] dark:text-[#8EC9B0] flex items-center justify-center">
                <Dumbbell className="w-7 h-7" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#648675] dark:text-[#8EC9B0]">
                  Mode Latihan Dalam Ruangan (Non-GPS)
                </p>
                <p className="mt-2 font-mono text-5xl sm:text-6xl font-bold tabular-nums tracking-tight text-[#344B40] dark:text-[#ECEFE9]">
                  {formatDurationClock(elapsedSeconds)}
                </p>
                <p className="mt-1.5 text-xs text-[#6B7069] dark:text-[#9AA49D]">
                  Estimasi {liveCalories} kkal · Fokus pada teknik, repetisi, dan waktu istirahat antar set.
                </p>
              </div>

              {/* Interactive Set Counter */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <div className="min-h-[44px] px-4 rounded-2xl bg-white dark:bg-[#1C231F] border border-[#344B40]/10 dark:border-white/10 inline-flex items-center gap-2 text-sm">
                  <span className="text-[#6B7069] dark:text-[#9AA49D] text-xs font-medium">Set selesai</span>
                  <span className="font-mono font-bold tabular-nums text-[#344B40] dark:text-[#ECEFE9] text-base">
                    {indoorSets}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={incrementIndoorSets}
                  className="min-h-[44px] px-4 rounded-2xl bg-[#344B40] hover:bg-[#293C33] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah 1 Set</span>
                </button>
                {indoorSets > 0 && (
                  <button
                    type="button"
                    onClick={resetIndoorSets}
                    className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#1C231F] border border-[#344B40]/10 dark:border-white/10 text-xs font-medium text-[#6B7069] dark:text-[#9AA49D] hover:text-[#344B40] dark:hover:text-white cursor-pointer"
                  >
                    Reset Set
                  </button>
                )}
              </div>
            </div>

            <WorkoutTelemetryPanel
              displayType={displayType}
              displayDistanceKm={displayDistanceKm}
              displayDurationSec={displayDurationSec}
              displayPace={displayPace}
              displaySpeedKmh={displaySpeedKmh}
              displayCalories={displayCalories}
              selectedWorkoutLabel={getWorkoutLabel(selectedType)}
              usesGps={false}
              isTracking={isTracking}
              isPaused={isPaused}
              sessionStreets={sessionStreets}
              onStartTracking={handleStartTracking}
              onTogglePause={tracker.togglePause}
              onStopAndSave={handleStopAndPrepareSave}
              onRequestDiscard={() => setConfirmDiscardOpen(true)}
            />
          </div>
        ) : (
          <div className="relative">
            {/* Memoized Full-Focus Map Canvas (never re-renders on 500ms timer ticks) */}
            <RunningMap
              activityLabel={getWorkoutLabel(displayType)}
              routePoints={displayedRoutePoints}
              currentPosition={currentPosition}
              currentHeading={currentHeading}
              gpsAccuracyMeters={gpsAccuracyMeters}
              gpsSignal={gpsSignal}
              gpsStatus={gpsStatus}
              currentStreet={currentStreet}
              isTracking={isTracking}
              isPaused={isPaused}
              isViewingHistory={Boolean(viewingWorkout)}
              viewingTitle={viewingWorkout?.title}
              viewingLocationLabel={viewingWorkout?.locationLabel}
              onRequestLocation={tracker.requestSingleLocation}
              onExitHistoryView={handleExitHistoryView}
              onNavigateHome={onNavigateHome ? stableNavigateHome : undefined}
              onOpenSettings={onOpenSettings ? stableOpenSettings : undefined}
              locatingGps={locatingGps}
              darkMode={darkMode}
              heightClassName={
                isTracking
                  ? 'h-[58svh] min-h-[400px] max-h-[540px] lg:h-[620px] xl:h-[660px]'
                  : 'h-[52svh] min-h-[370px] max-h-[500px] lg:h-[580px] xl:h-[620px]'
              }
            />

            {/* Hybrid Floating Statistics Panel: bottom sheet dock on mobile, bottom-left overlay on desktop */}
            <MapStatsPanel
              distanceKm={displayDistanceKm}
              durationSec={displayDurationSec}
              speedKmh={displaySpeedKmh}
              paceMinPerKm={displayPace}
              calories={displayCalories}
              selectedWorkoutLabel={getWorkoutLabel(selectedType)}
              usesGps={Boolean(activeTypeMeta?.usesGps)}
              isTracking={isTracking}
              isPaused={isPaused}
              isViewingHistory={Boolean(viewingWorkout)}
              viewingDateLabel={viewingWorkout ? formatDateID(viewingWorkout.date) : undefined}
              onStartTracking={handleStartTracking}
              onTogglePause={tracker.togglePause}
              onStopAndSave={handleStopAndPrepareSave}
              onRequestDiscard={() => setConfirmDiscardOpen(true)}
              onExitHistoryView={handleExitHistoryView}
            />
          </div>
        )}

        {/* Live streets passed during active outdoor session */}
        <AnimatePresence>
          {!isIndoorStage && sessionStreets.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="rounded-2xl bg-[#EEF3F0] dark:bg-[#192822] border border-[#648675]/20 px-4 py-2.5 flex items-center gap-2 text-xs text-[#344B40] dark:text-[#B9E2D1]"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#648675] dark:text-[#7EC8A9]" />
              <span className="font-medium shrink-0">Jalur dilalui:</span>
              <span className="truncate">{sessionStreets.join(' → ')}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {!isIndoorStage && (
          <p className="text-[11px] text-[#6B7069] dark:text-[#8E9890] px-1 leading-relaxed">
            Peta &amp; pembacaan nama jalan menggunakan Google Maps (tunduk pada{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#344B40] dark:hover:text-[#ECEFE9]"
            >
              Ketentuan Tambahan Google Maps
            </a>{' '}
            dan{' '}
            <a
              href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#344B40] dark:hover:text-[#ECEFE9]"
            >
              Kebijakan Privasi Google
            </a>
            ). Pelacakan GPS hanya aktif atas izin Anda dan dapat dijeda atau dihentikan kapan saja.
          </p>
        )}
      </section>

      {/* Weekly Goal Ring + Calm Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-5 rounded-3xl bg-[#F1EDE4] dark:bg-[#1B221F] border border-[#2A261F]/6 dark:border-white/8 p-5 flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 84 84" aria-hidden="true">
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                className="text-[#E2DCD0] dark:text-[#2A342F]"
              />
              <circle
                cx="42"
                cy="42"
                r={ringRadius}
                fill="none"
                stroke="currentColor"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
                className="text-[#356857] dark:text-[#88CBB1] transition-all duration-500"
              />
            </svg>
            <span className="absolute font-mono text-sm font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
              {stats.goalPct}%
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#356857] dark:text-[#88CBB1] inline-flex items-center gap-1">
                <Target className="w-3.5 h-3.5" />
                Target 7 Hari
              </span>
              <button
                type="button"
                onClick={() => setEditingGoal((v) => !v)}
                className="text-xs font-medium text-[#666E67] dark:text-[#99A39B] underline hover:text-[#232824] dark:hover:text-white cursor-pointer"
              >
                {editingGoal ? 'Tutup' : 'Ubah'}
              </button>
            </div>
            <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
              {stats.weekDistance.toFixed(2)}{' '}
              <span className="text-xs font-sans font-medium text-[#666E67] dark:text-[#99A39B]">
                / {weeklyGoalKm} km
              </span>
            </p>
            {editingGoal ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {WEEKLY_GOAL_PRESETS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => {
                      onUpdateWeeklyGoalKm(km);
                      setEditingGoal(false);
                      onToast(`Target mingguan diubah ke ${km} km.`);
                    }}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-mono font-semibold cursor-pointer ${
                      weeklyGoalKm === km
                        ? 'bg-[#356857] text-white'
                        : 'bg-white dark:bg-[#252D28] text-[#464F49] dark:text-[#D5DED8]'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-1">
                {stats.weekDistance >= weeklyGoalKm
                  ? 'Target jarak mingguan tercapai!'
                  : `Sisa ${(weeklyGoalKm - stats.weekDistance).toFixed(1)} km lagi minggu ini.`}
              </p>
            )}
          </div>
        </div>

        <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
              Sesi 7 Hari
            </span>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9] mt-2">
              {stats.weekSessions}
            </p>
            <p className="text-[11px] text-[#666E67] dark:text-[#99A39B] mt-0.5">
              Aktivitas tercatat
            </p>
          </div>

          <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#B04437] dark:text-[#E89B7A]" />
              Kalori 7 Hari
            </span>
            <p className="font-mono text-2xl font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9] mt-2">
              {stats.weekCalories}
            </p>
            <p className="text-[11px] text-[#666E67] dark:text-[#99A39B] mt-0.5">
              Estimasi kkal
            </p>
          </div>

          <div className="col-span-2 sm:col-span-1 rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-4 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#666E67] dark:text-[#99A39B] inline-flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#9E733B] dark:text-[#D9B47C]" />
              Rekor Lari
            </span>
            <p className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9] mt-2">
              {stats.bestDistance > 0 ? `${stats.bestDistance} km` : '—'}
            </p>
            <p className="text-[11px] text-[#666E67] dark:text-[#99A39B] mt-0.5 font-mono tabular-nums">
              Pace terbaik {formatPace(stats.bestPace)}
            </p>
          </div>
        </div>
      </div>

      {/* Workout History List */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold font-display text-[#232824] dark:text-[#ECEFE9]">
            Riwayat Aktivitas
          </h2>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['semua', 'lari', 'jalan', 'sepeda', 'latihan'] as const).map((flt) => (
              <button
                key={flt}
                type="button"
                onClick={() => setHistoryFilter(flt)}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  historyFilter === flt
                    ? 'bg-[#232824] text-[#FAF8F4] dark:bg-[#ECEFE9] dark:text-[#141816] font-semibold'
                    : 'bg-[#F1EDE4] dark:bg-[#1E2421] text-[#5B635C] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
                }`}
              >
                {flt === 'semua' ? 'Semua' : getWorkoutLabel(flt)}
              </button>
            ))}
          </div>
        </div>

        {filteredWorkouts.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#1E2421] border border-[#2A261F]/8 dark:border-white/8 p-10 text-center space-y-2">
            <Footprints className="w-8 h-8 mx-auto text-[#858D86]" />
            <p className="text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
              Belum ada catatan olahraga pada kategori ini
            </p>
            <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
              Mulai pelacakan GPS pada peta di atas atau tambahkan catatan latihan manual.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredWorkouts.map((w) => {
              const Icon = WORKOUT_TYPES.find((t) => t.id === w.type)?.icon || Activity;
              const isSelectedOnMap = viewingWorkoutId === w.id;
              return (
                <article
                  key={w.id}
                  className={`rounded-3xl bg-white dark:bg-[#1E2421] border p-5 space-y-3 transition-all hover:border-[#356857]/35 dark:hover:border-[#88CBB1]/35 ${
                    isSelectedOnMap
                      ? 'border-[#356857] dark:border-[#88CBB1] ring-1 ring-[#356857]/20'
                      : 'border-[#2A261F]/8 dark:border-white/8'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-[#E6F0EB] dark:bg-[#1D342C] text-[#356857] dark:text-[#88CBB1] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold font-display text-[#232824] dark:text-[#ECEFE9] truncate">
                          {w.title}
                        </h3>
                        <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5">
                          {getWorkoutLabel(w.type)} · {formatDateID(w.date)}
                          {w.locationLabel ? ` · ${w.locationLabel}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setPendingDeleteWorkout(w)}
                      className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[#858D86] hover:text-[#B04437] hover:bg-[#FBECE9] dark:hover:bg-[#3A201E] cursor-pointer shrink-0 transition-colors"
                      aria-label={`Hapus catatan ${w.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Dot-separated tabular metrics */}
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono tabular-nums text-[#2C332E] dark:text-[#D5DED8] bg-[#FAF8F4] dark:bg-[#161B18] rounded-2xl px-3.5 py-2.5">
                    <span>
                      <strong>{w.distanceKm.toFixed(2)}</strong> km
                    </span>
                    <span className="opacity-35">·</span>
                    <span>
                      <strong>{formatDurationClock(w.durationSeconds)}</strong>
                    </span>
                    {w.avgPaceMinPerKm !== null && (
                      <>
                        <span className="opacity-35">·</span>
                        <span>
                          Pace <strong>{formatPace(w.avgPaceMinPerKm)}</strong>/km
                        </span>
                      </>
                    )}
                    {w.distanceKm >= 0.1 && w.durationSeconds > 0 && (
                      <>
                        <span className="opacity-35">·</span>
                        <span>
                          <strong>{(w.distanceKm / (w.durationSeconds / 3600)).toFixed(1)}</strong>{' '}
                          km/j
                        </span>
                      </>
                    )}
                    <span className="opacity-35">·</span>
                    <span>
                      <strong>{w.calories}</strong> kkal
                    </span>
                    <span className="opacity-35">·</span>
                    <span className="font-sans capitalize text-[#356857] dark:text-[#88CBB1] font-semibold">
                      {w.mood}
                    </span>
                  </div>

                  {w.notes && (
                    <p className="text-xs text-[#555E57] dark:text-[#A9B4AC] leading-relaxed">
                      {w.notes}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {w.routePoints.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextId = viewingWorkoutId === w.id ? null : w.id;
                          setViewingWorkoutId(nextId);
                          if (nextId) {
                            mapStageRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                          }
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                      >
                        <MapIcon className="w-3.5 h-3.5" />
                        <span>
                          {isSelectedOnMap ? 'Ditampilkan di Peta' : 'Lihat Rute di Peta'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSaveWorkoutToNote(w)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#353D37] dark:text-[#D5DED8] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E7E1D4] dark:hover:bg-[#2E3832] cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Simpan ke Catatan</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Confirm Discard Active Tracking */}
      <ConfirmDialog
        open={confirmDiscardOpen}
        title="Batalkan sesi olahraga?"
        description="Data jarak dan rute GPS yang sedang direkam pada sesi ini akan dihapus dan tidak disimpan."
        confirmLabel="Ya, Batalkan"
        cancelLabel="Lanjut Merekam"
        tone="danger"
        onConfirm={handleDiscardActiveSession}
        onCancel={() => setConfirmDiscardOpen(false)}
      />

      {/* Confirm Delete Saved Workout */}
      <ConfirmDialog
        open={Boolean(pendingDeleteWorkout)}
        title={`Hapus "${pendingDeleteWorkout?.title || 'riwayat olahraga'}"?`}
        description="Catatan aktivitas dan rute GPS yang tersimpan akan dihapus permanen dari perangkat ini."
        confirmLabel="Hapus Riwayat"
        cancelLabel="Batal"
        tone="danger"
        onConfirm={() => {
          if (pendingDeleteWorkout) {
            if (viewingWorkoutId === pendingDeleteWorkout.id) {
              setViewingWorkoutId(null);
            }
            onDeleteWorkout(pendingDeleteWorkout.id);
          }
          setPendingDeleteWorkout(null);
        }}
        onCancel={() => setPendingDeleteWorkout(null)}
      />

      {/* Save / Manual Workout Modal */}
      <WorkoutSaveModal
        open={saveModalOpen}
        isManualEntry={isManualEntry}
        workoutTypes={WORKOUT_TYPES}
        formTitle={formTitle}
        formType={formType}
        formDate={formDate}
        formDistanceKm={formDistanceKm}
        formDurationMin={formDurationMin}
        formLocationLabel={formLocationLabel}
        formMood={formMood}
        formNotes={formNotes}
        alsoScheduleNext={alsoScheduleNext}
        onChangeTitle={setFormTitle}
        onChangeType={setFormType}
        onChangeDate={setFormDate}
        onChangeDistanceKm={setFormDistanceKm}
        onChangeDurationMin={setFormDurationMin}
        onChangeLocationLabel={setFormLocationLabel}
        onChangeMood={setFormMood}
        onChangeNotes={setFormNotes}
        onChangeAlsoScheduleNext={setAlsoScheduleNext}
        onClose={() => setSaveModalOpen(false)}
        onSubmit={handleSubmitWorkout}
      />
    </div>
  );
}
