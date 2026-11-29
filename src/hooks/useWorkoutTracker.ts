import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoutePoint, WorkoutType } from '../types';
import {
  classifyGpsAccuracy,
  evaluateGpsSegment,
  haversineDistanceKm,
  isDuplicateGpsSample,
  reverseGeocodeStreet,
  simplifyRoutePoints,
} from '../utils/geo';
import type { GpsSignalQuality, ReverseGeocodeResult } from '../utils/geo';

export interface WorkoutTrackerController {
  selectedType: WorkoutType;
  setSelectedType: (type: WorkoutType) => void;
  isTracking: boolean;
  isPaused: boolean;
  elapsedSeconds: number;
  distanceKm: number;
  indoorSets: number;
  incrementIndoorSets: () => void;
  resetIndoorSets: () => void;
  routePoints: RoutePoint[];
  currentPosition: { lat: number; lng: number } | null;
  currentHeading: number | null;
  currentStreet: ReverseGeocodeResult | null;
  sessionStreets: string[];
  gpsStatus: string;
  gpsAccuracyMeters: number | null;
  gpsSignal: GpsSignalQuality;
  locatingGps: boolean;
  startTracking: () => void;
  togglePause: () => void;
  stopForSave: () => {
    type: WorkoutType;
    elapsedSeconds: number;
    distanceKm: number;
    routePoints: RoutePoint[];
    sessionStreets: string[];
    currentStreet: ReverseGeocodeResult | null;
    indoorSets: number;
  };
  discardSession: () => void;
  resetAfterSave: () => void;
  requestSingleLocation: () => void;
}

const GPS_WORKOUT_TYPES: WorkoutType[] = ['lari', 'jalan', 'sepeda'];
const MAX_STORED_ROUTE_POINTS = 500;
const GPS_SIGNAL_LOSS_TIMEOUT_MS = 15000;

function extractValidHeading(heading: number | null | undefined): number | null {
  if (typeof heading !== 'number' || !Number.isFinite(heading) || heading < 0 || heading > 360) {
    return null;
  }
  return heading;
}

export function useWorkoutTracker(onToast: (msg: string) => void): WorkoutTrackerController {
  const [selectedType, setSelectedType] = useState<WorkoutType>('lari');
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [indoorSets, setIndoorSets] = useState(0);
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>([]);
  const [currentPosition, setCurrentPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [currentHeading, setCurrentHeading] = useState<number | null>(null);
  const [currentStreet, setCurrentStreet] = useState<ReverseGeocodeResult | null>(null);
  const [sessionStreets, setSessionStreets] = useState<string[]>([]);
  const [gpsStatus, setGpsStatus] = useState<string>('Siap melacak rute GPS Anda');
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const [gpsSignal, setGpsSignal] = useState<GpsSignalQuality>('idle');
  const [locatingGps, setLocatingGps] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const routePointsRef = useRef<RoutePoint[]>([]);
  const lastGeocodePosRef = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const lastGpsCallbackAtRef = useRef<number | null>(null);
  const isPausedRef = useRef(false);
  const isTrackingRef = useRef(false);
  const selectedTypeRef = useRef<WorkoutType>(selectedType);
  const justResumedFromPauseRef = useRef(false);
  const mountedRef = useRef(true);

  // Wall-clock refs so elapsed timer never drifts when screen locks or tab sleeps
  const accumulatedMsRef = useRef(0);
  const activeStartMsRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    isTrackingRef.current = isTracking;
  }, [isTracking]);

  useEffect(() => {
    selectedTypeRef.current = selectedType;
  }, [selectedType]);

  const computeCurrentElapsedSeconds = useCallback(() => {
    const runningMs =
      activeStartMsRef.current !== null ? Math.max(0, Date.now() - activeStartMsRef.current) : 0;
    return Math.floor((accumulatedMsRef.current + runningMs) / 1000);
  }, []);

  // Global drift-free elapsed timer (survives tab switches and mobile screen sleep)
  useEffect(() => {
    if (!isTracking || isPaused) return;

    if (activeStartMsRef.current === null) {
      activeStartMsRef.current = Date.now();
    }

    const syncElapsed = () => {
      setElapsedSeconds(computeCurrentElapsedSeconds());
    };

    syncElapsed();
    const timer = window.setInterval(syncElapsed, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncElapsed();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isTracking, isPaused, computeCurrentElapsedSeconds]);

  // GPS signal loss watchdog while actively tracking an outdoor workout
  useEffect(() => {
    const usesGps = GPS_WORKOUT_TYPES.includes(selectedType);
    if (!isTracking || isPaused || !usesGps) return;

    const watchdog = window.setInterval(() => {
      const lastFixAt = lastGpsCallbackAtRef.current;
      if (lastFixAt === null) return;
      if (Date.now() - lastFixAt > GPS_SIGNAL_LOSS_TIMEOUT_MS) {
        setGpsSignal((curr) => (curr === 'denied' ? curr : 'lost'));
        setGpsStatus('Sinyal GPS terputus · menunggu koneksi kembali');
      }
    }, 3000);

    return () => {
      window.clearInterval(watchdog);
    };
  }, [isTracking, isPaused, selectedType]);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  // Clean up only when the entire App unmounts
  useEffect(() => {
    return () => {
      stopGpsWatch();
    };
  }, [stopGpsWatch]);

  const fetchStreetForCoords = useCallback(
    async (lat: number, lng: number, recordInSession: boolean) => {
      const res = await reverseGeocodeStreet(lat, lng);
      if (!res || !mountedRef.current) return;
      setCurrentStreet(res);
      if (recordInSession && res.streetName) {
        setSessionStreets((prev) =>
          prev[prev.length - 1] === res.streetName ? prev : [...prev, res.streetName]
        );
      }
    },
    []
  );

  const startGpsWatch = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsSignal('idle');
      setGpsStatus('GPS tidak tersedia — durasi tetap direkam');
      return;
    }

    stopGpsWatch();
    lastGpsCallbackAtRef.current = Date.now();
    setGpsSignal('searching');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (!mountedRef.current) return;

        const now = Date.now();
        lastGpsCallbackAtRef.current = now;

        const nextPt: RoutePoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          timestamp: now,
        };
        const roundedAccuracy = Math.round(pos.coords.accuracy);
        const validHeading = extractValidHeading(pos.coords.heading);

        setCurrentPosition({ lat: nextPt.lat, lng: nextPt.lng });
        if (validHeading !== null) {
          setCurrentHeading(validHeading);
        }
        setGpsAccuracyMeters(roundedAccuracy);
        setGpsSignal(classifyGpsAccuracy(roundedAccuracy));
        setGpsStatus(`GPS aktif · akurasi ±${roundedAccuracy} m`);

        if (!isTrackingRef.current || isPausedRef.current) return;
        if (pos.coords.accuracy > 65) return;

        // Compute route update purely outside React state updaters to avoid StrictMode side effects & duplicates
        const prevPoints = routePointsRef.current;

        if (prevPoints.length === 0) {
          justResumedFromPauseRef.current = false;
          const nextPoints = [nextPt];
          routePointsRef.current = nextPoints;
          setRoutePoints(nextPoints);
          lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: now };
          void fetchStreetForCoords(nextPt.lat, nextPt.lng, true);
          return;
        }

        const lastPt = prevPoints[prevPoints.length - 1];
        if (isDuplicateGpsSample(lastPt, nextPt)) {
          return;
        }

        // After resuming from Pause, anchor at the new GPS fix without adding straight-line gap distance
        if (justResumedFromPauseRef.current) {
          justResumedFromPauseRef.current = false;
          const nextPoints = [...prevPoints, nextPt];
          routePointsRef.current = nextPoints;
          setRoutePoints(nextPoints);
          lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: now };
          return;
        }

        const evaluation = evaluateGpsSegment(lastPt, nextPt, selectedTypeRef.current);
        if (!evaluation.accepted) return;

        const nextPoints = [...prevPoints, nextPt];
        routePointsRef.current = nextPoints;
        setRoutePoints(nextPoints);
        setDistanceKm((d) => d + evaluation.distanceKm);

        const lastGeo = lastGeocodePosRef.current;
        const distFromLastGeo = lastGeo ? haversineDistanceKm(lastGeo, nextPt) : 999;
        if (!lastGeo || (distFromLastGeo >= 0.08 && now - lastGeo.at >= 20000)) {
          lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: now };
          void fetchStreetForCoords(nextPt.lat, nextPt.lng, true);
        }
      },
      (err) => {
        if (!mountedRef.current) return;
        if (err.code === err.PERMISSION_DENIED) {
          setGpsSignal('denied');
          setGpsAccuracyMeters(null);
          setGpsStatus('Izin lokasi ditolak · timer tetap berjalan');
        } else {
          setGpsSignal('lost');
          setGpsStatus('Sinyal GPS melemah atau terputus · mencoba menghubungkan ulang');
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  }, [stopGpsWatch, fetchStreetForCoords]);

  const requestSingleLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsSignal('idle');
      setGpsStatus('Perangkat atau browser ini tidak mendukung GPS.');
      onToast('Browser tidak mendukung fitur GPS.');
      return;
    }
    setLocatingGps(true);
    setGpsSignal('searching');
    setGpsStatus('Mencari sinyal GPS Anda...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const roundedAccuracy = Math.round(pos.coords.accuracy);
        const validHeading = extractValidHeading(pos.coords.heading);

        setCurrentPosition(coords);
        if (validHeading !== null) {
          setCurrentHeading(validHeading);
        }
        setGpsAccuracyMeters(roundedAccuracy);
        setGpsSignal(classifyGpsAccuracy(roundedAccuracy));
        setLocatingGps(false);
        setGpsStatus(`GPS aktif · akurasi ±${roundedAccuracy} m`);
        void fetchStreetForCoords(coords.lat, coords.lng, false);
      },
      (err) => {
        if (!mountedRef.current) return;
        setLocatingGps(false);
        setGpsAccuracyMeters(null);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsSignal('denied');
          setGpsStatus('Izin lokasi GPS ditolak. Aktifkan izin lokasi atau gunakan Catat Manual.');
        } else {
          setGpsSignal('lost');
          setGpsStatus('Sinyal GPS belum tersedia. Coba di ruang terbuka atau gunakan Catat Manual.');
        }
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    );
  }, [fetchStreetForCoords, onToast]);

  const startTracking = useCallback(() => {
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = Date.now();
    justResumedFromPauseRef.current = false;
    routePointsRef.current = [];
    lastGeocodePosRef.current = null;
    lastGpsCallbackAtRef.current = null;

    setElapsedSeconds(0);
    setDistanceKm(0);
    setIndoorSets(0);
    setRoutePoints([]);
    setSessionStreets([]);
    isPausedRef.current = false;
    isTrackingRef.current = true;
    setIsPaused(false);
    setIsTracking(true);

    const usesGps = GPS_WORKOUT_TYPES.includes(selectedType);
    if (!usesGps) {
      setGpsSignal('idle');
      setGpsStatus('Timer latihan dalam ruangan aktif');
      return;
    }

    setGpsStatus('Menghubungkan GPS & melacak rute...');
    startGpsWatch();
  }, [selectedType, startGpsWatch]);

  const togglePause = useCallback(() => {
    const usesGps = GPS_WORKOUT_TYPES.includes(selectedTypeRef.current);

    if (!isPausedRef.current) {
      // Transitioning Running -> Paused: lock in elapsed ms and stop GPS watch to conserve battery
      if (activeStartMsRef.current !== null) {
        accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
        activeStartMsRef.current = null;
      }
      isPausedRef.current = true;
      setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000));
      setIsPaused(true);

      if (usesGps) {
        stopGpsWatch();
        lastGpsCallbackAtRef.current = null;
        setGpsStatus('Pelacakan GPS dijeda (hemat baterai)');
      }
    } else {
      // Transitioning Paused -> Running: restart clock & GPS watch without phantom jump distance
      activeStartMsRef.current = Date.now();
      justResumedFromPauseRef.current = true;
      isPausedRef.current = false;
      setIsPaused(false);

      if (usesGps) {
        setGpsStatus('Menyambungkan kembali sinyal GPS...');
        startGpsWatch();
      }
    }
  }, [stopGpsWatch, startGpsWatch]);

  const stopForSave = useCallback(() => {
    if (activeStartMsRef.current !== null) {
      accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
      activeStartMsRef.current = null;
    }
    const finalElapsedSeconds = Math.max(
      elapsedSeconds,
      Math.floor(accumulatedMsRef.current / 1000)
    );

    stopGpsWatch();
    lastGpsCallbackAtRef.current = null;
    isPausedRef.current = false;
    isTrackingRef.current = false;
    setIsTracking(false);
    setIsPaused(false);
    setElapsedSeconds(finalElapsedSeconds);

    return {
      type: selectedType,
      elapsedSeconds: finalElapsedSeconds,
      distanceKm,
      routePoints: simplifyRoutePoints(routePointsRef.current, MAX_STORED_ROUTE_POINTS),
      sessionStreets,
      currentStreet,
      indoorSets,
    };
  }, [
    stopGpsWatch,
    selectedType,
    elapsedSeconds,
    distanceKm,
    sessionStreets,
    currentStreet,
    indoorSets,
  ]);

  const discardSession = useCallback(() => {
    stopGpsWatch();
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = null;
    justResumedFromPauseRef.current = false;
    routePointsRef.current = [];
    lastGpsCallbackAtRef.current = null;
    isPausedRef.current = false;
    isTrackingRef.current = false;
    setIsTracking(false);
    setIsPaused(false);
    setElapsedSeconds(0);
    setDistanceKm(0);
    setIndoorSets(0);
    setRoutePoints([]);
    setSessionStreets([]);
    setGpsSignal('idle');
    setGpsStatus('Sesi dibatalkan · siap melacak kembali');
    onToast('Sesi pelacakan dibatalkan.');
  }, [stopGpsWatch, onToast]);

  const resetAfterSave = useCallback(() => {
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = null;
    justResumedFromPauseRef.current = false;
    routePointsRef.current = [];
    lastGpsCallbackAtRef.current = null;
    isPausedRef.current = false;
    isTrackingRef.current = false;
    setElapsedSeconds(0);
    setDistanceKm(0);
    setIndoorSets(0);
    setRoutePoints([]);
    setSessionStreets([]);
    setGpsSignal('idle');
    setGpsStatus('Siap melacak rute GPS Anda');
  }, []);

  const incrementIndoorSets = useCallback(() => {
    setIndoorSets((s) => s + 1);
  }, []);

  const resetIndoorSets = useCallback(() => {
    setIndoorSets(0);
  }, []);

  return {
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
    startTracking,
    togglePause,
    stopForSave,
    discardSession,
    resetAfterSave,
    requestSingleLocation,
  };
}
