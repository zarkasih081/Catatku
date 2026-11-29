import { useCallback, useEffect, useRef, useState } from 'react';
import type { RoutePoint, WorkoutType } from '../types';
import { haversineDistanceKm, reverseGeocodeStreet } from '../utils/geo';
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

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // Global elapsed timer so switching tabs never drops an active workout
  useEffect(() => {
    if (!isTracking || isPaused) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isTracking, isPaused]);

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
            lastGeocodePosRef.current = { lat: nextPt.lat, lng: nextPt.lng, at: Date.now() };
            void fetchStreetForCoords(nextPt.lat, nextPt.lng, true);
            return [nextPt];
          }
          const last = prev[prev.length - 1];
          const segKm = haversineDistanceKm(last, nextPt);
          if (segKm < 0.004 || segKm > 0.25) return prev;

          setDistanceKm((d) => d + segKm);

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
    setIsPaused((p) => !p);
  }, []);

  const stopForSave = useCallback(() => {
    stopGpsWatch();
    setIsTracking(false);
    setIsPaused(false);
    return {
      type: selectedType,
      elapsedSeconds,
      distanceKm,
      routePoints,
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
