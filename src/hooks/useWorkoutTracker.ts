import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoutePoint, WorkoutType } from '../types';
import {
  evaluateGpsSegment,
  haversineDistanceKm,
  reverseGeocodeStreet,
  simplifyRoutePoints,
} from '../utils/geo';
import type { ReverseGeocodeResult } from '../utils/geo';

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
  currentStreet: ReverseGeocodeResult | null;
  sessionStreets: string[];
  gpsStatus: string;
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

export function useWorkoutTracker(onToast: (msg: string) => void): WorkoutTrackerController {
  const [selectedType, setSelectedType] = useState<WorkoutType>('lari');
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [indoorSets, setIndoorSets] = useState(0);
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>([]);
  const [currentPosition, setCurrentPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [currentStreet, setCurrentStreet] = useState<ReverseGeocodeResult | null>(null);
  const [sessionStreets, setSessionStreets] = useState<string[]>([]);
  const [gpsStatus, setGpsStatus] = useState<string>('Siap melacak rute GPS Anda');
  const [locatingGps, setLocatingGps] = useState(false);

  const watchIdRef = useRef<number | null>(null);
  const lastGeocodePosRef = useRef<{ lat: number; lng: number; at: number } | null>(null);
  const isPausedRef = useRef(false);
  const selectedTypeRef = useRef<WorkoutType>(selectedType);
  const justResumedFromPauseRef = useRef(false);

  // Wall-clock refs so elapsed timer never drifts when screen locks or tab sleeps
  const accumulatedMsRef = useRef(0);
  const activeStartMsRef = useRef<number | null>(null);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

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
      if (!res) return;
      setCurrentStreet(res);
      if (recordInSession && res.streetName) {
        setSessionStreets((prev) =>
          prev[prev.length - 1] === res.streetName ? prev : [...prev, res.streetName]
        );
      }
    },
    []
  );

  const requestSingleLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('Perangkat atau browser ini tidak mendukung GPS.');
      onToast('Browser tidak mendukung fitur GPS.');
      return;
    }
    setLocatingGps(true);
    setGpsStatus('Mencari sinyal GPS Anda...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCurrentPosition(coords);
        setLocatingGps(false);
        setGpsStatus(`GPS aktif · akurasi ±${Math.round(pos.coords.accuracy)} m`);
        void fetchStreetForCoords(coords.lat, coords.lng, false);
      },
      (err) => {
        setLocatingGps(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('Izin lokasi GPS ditolak. Aktifkan izin lokasi atau gunakan Catat Manual.');
        } else {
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

    setElapsedSeconds(0);
    setDistanceKm(0);
    setIndoorSets(0);
    setRoutePoints([]);
    setSessionStreets([]);
    lastGeocodePosRef.current = null;
    setIsPaused(false);
    setIsTracking(true);

    const usesGps = GPS_WORKOUT_TYPES.includes(selectedType);
    if (!usesGps) {
      setGpsStatus('Timer latihan dalam ruangan aktif');
      return;
    }

    if (!('geolocation' in navigator)) {
      setGpsStatus('GPS tidak tersedia — durasi tetap direkam');
      return;
    }

    setGpsStatus('Menghubungkan GPS & melacak rute...');
    stopGpsWatch();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const nextPt: RoutePoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          timestamp: Date.now(),
        };
        setCurrentPosition({ lat: nextPt.lat, lng: nextPt.lng });
        setGpsStatus(`GPS aktif · akurasi ±${Math.round(pos.coords.accuracy)} m`);

        if (isPausedRef.current) return;
        if (pos.coords.accuracy > 65) return;

        setRoutePoints((prev) => {
          if (prev.length === 0) {
            justResumedFromPauseRef.current = false;
            lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: Date.now() };
            void fetchStreetForCoords(nextPt.lat, nextPt.lng, true);
            return [nextPt];
          }

          // After resuming from Pause, anchor at the new GPS fix without adding straight-line gap distance
          if (justResumedFromPauseRef.current) {
            justResumedFromPauseRef.current = false;
            lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: Date.now() };
            return [...prev, nextPt];
          }

          const last = prev[prev.length - 1];
          const evaluation = evaluateGpsSegment(last, nextPt, selectedTypeRef.current);
          if (!evaluation.accepted) return prev;

          setDistanceKm((d) => d + evaluation.distanceKm);

          const lastGeo = lastGeocodePosRef.current;
          const now = Date.now();
          const distFromLastGeo = lastGeo ? haversineDistanceKm(lastGeo, nextPt) : 999;
          if (!lastGeo || (distFromLastGeo >= 0.08 && now - lastGeo.at >= 20000)) {
            lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: now };
            void fetchStreetForCoords(nextPt.lat, nextPt.lng, true);
          }

          return [...prev, nextPt];
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('Izin lokasi ditolak · timer tetap berjalan');
        } else {
          setGpsStatus('Mencari sinyal GPS... pastikan lokasi perangkat aktif');
        }
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
    );
  }, [selectedType, stopGpsWatch, fetchStreetForCoords]);

  const togglePause = useCallback(() => {
    setIsPaused((prevPaused) => {
      if (!prevPaused) {
        // Transitioning Running -> Paused: lock in elapsed milliseconds
        if (activeStartMsRef.current !== null) {
          accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
          activeStartMsRef.current = null;
        }
        setElapsedSeconds(Math.floor(accumulatedMsRef.current / 1000));
        return true;
      } else {
        // Transitioning Paused -> Running: restart clock & skip phantom jump distance
        activeStartMsRef.current = Date.now();
        justResumedFromPauseRef.current = true;
        return false;
      }
    });
  }, []);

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
    setIsTracking(false);
    setIsPaused(false);
    setElapsedSeconds(finalElapsedSeconds);

    return {
      type: selectedType,
      elapsedSeconds: finalElapsedSeconds,
      distanceKm,
      routePoints: simplifyRoutePoints(routePoints, MAX_STORED_ROUTE_POINTS),
      sessionStreets,
      currentStreet,
      indoorSets,
    };
  }, [
    stopGpsWatch,
    selectedType,
    elapsedSeconds,
    distanceKm,
    routePoints,
    sessionStreets,
    currentStreet,
    indoorSets,
  ]);

  const discardSession = useCallback(() => {
    stopGpsWatch();
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = null;
    justResumedFromPauseRef.current = false;
    setIsTracking(false);
    setIsPaused(false);
    setElapsedSeconds(0);
    setDistanceKm(0);
    setIndoorSets(0);
    setRoutePoints([]);
    setSessionStreets([]);
    setGpsStatus('Sesi dibatalkan · siap melacak kembali');
    onToast('Sesi pelacakan dibatalkan.');
  }, [stopGpsWatch, onToast]);

  const resetAfterSave = useCallback(() => {
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = null;
    justResumedFromPauseRef.current = false;
    setElapsedSeconds(0);
    setDistanceKm(0);
    setIndoorSets(0);
    setRoutePoints([]);
    setSessionStreets([]);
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
    currentStreet,
    sessionStreets,
    gpsStatus,
    locatingGps,
    startTracking,
    togglePause,
    stopForSave,
    discardSession,
    resetAfterSave,
    requestSingleLocation,
  };
}

