import type { RoutePoint, WorkoutType } from '../types';

export interface ReverseGeocodeResult {
  streetName: string;
  areaName: string;
  formattedAddress: string;
}

const EARTH_RADIUS_KM = 6371;
const MIN_GPS_STEP_KM = 0.005; // 5 meters to reject stationary jitter
const MAX_GPS_STEP_KM = 0.25; // 250 meters max single-sample jump

export const MAX_ACTIVITY_SPEED_KMH: Record<WorkoutType, number> = {
  lari: 28,
  jalan: 14,
  sepeda: 65,
  latihan: 25,
};

export type GpsSignalQuality = 'idle' | 'searching' | 'strong' | 'fair' | 'weak' | 'lost' | 'denied';

export interface GpsSegmentEvaluation {
  accepted: boolean;
  distanceKm: number;
  speedKmh: number;
  reason?: 'jitter' | 'jump' | 'speed_spike' | 'invalid_time';
}

export function classifyGpsAccuracy(
  accuracyMeters: number | null | undefined
): 'strong' | 'fair' | 'weak' {
  if (typeof accuracyMeters !== 'number' || !Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    return 'weak';
  }
  if (accuracyMeters <= 15) return 'strong';
  if (accuracyMeters <= 40) return 'fair';
  return 'weak';
}

/**
 * Prevents duplicate GPS route samples from rapid or replayed geolocation callbacks.
 */
export function isDuplicateGpsSample(
  prev: RoutePoint | null | undefined,
  next: RoutePoint,
  minIntervalMs = 400
): boolean {
  if (!prev) return false;
  if (next.timestamp <= prev.timestamp) return true;
  const sameCoords =
    Math.abs(prev.lat - next.lat) < 1e-7 && Math.abs(prev.lng - next.lng) < 1e-7;
  if (sameCoords) return true;
  if (next.timestamp - prev.timestamp < minIntervalMs) return true;
  return false;
}

export function haversineDistanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const hRaw = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const h = Math.min(1, Math.max(0, hRaw));
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

/**
 * Evaluates whether a newly sampled GPS coordinate represents genuine movement
 * or an outlier (stationary jitter, teleport jump, or impossible speed spike).
 */
export function evaluateGpsSegment(
  prev: RoutePoint,
  next: RoutePoint,
  workoutType: WorkoutType
): GpsSegmentEvaluation {
  const distanceKm = haversineDistanceKm(prev, next);
  if (distanceKm < MIN_GPS_STEP_KM) {
    return { accepted: false, distanceKm, speedKmh: 0, reason: 'jitter' };
  }
  if (distanceKm > MAX_GPS_STEP_KM) {
    return { accepted: false, distanceKm, speedKmh: Infinity, reason: 'jump' };
  }

  const dtSeconds = (next.timestamp - prev.timestamp) / 1000;
  if (dtSeconds <= 0) {
    return { accepted: false, distanceKm, speedKmh: Infinity, reason: 'invalid_time' };
  }

  const effectiveSeconds = Math.max(dtSeconds, 0.5);
  const speedKmh = (distanceKm / effectiveSeconds) * 3600;
  const maxSpeed = MAX_ACTIVITY_SPEED_KMH[workoutType] ?? 28;
  if (speedKmh > maxSpeed) {
    return { accepted: false, distanceKm, speedKmh, reason: 'speed_spike' };
  }

  return { accepted: true, distanceKm, speedKmh };
}

/**
 * Preserves route endpoints while evenly decimating long tracks so localStorage
 * stays fast and well below browser storage quotas.
 */
export function simplifyRoutePoints(points: RoutePoint[], maxPoints = 500): RoutePoint[] {
  if (maxPoints < 2 || points.length <= maxPoints) {
    return points;
  }
  const result: RoutePoint[] = [points[0]];
  const interiorSlots = maxPoints - 2;
  const step = (points.length - 2) / interiorSlots;
  for (let i = 0; i < interiorSlots; i++) {
    const idx = Math.min(points.length - 2, Math.max(1, Math.round(1 + i * step)));
    const pt = points[idx];
    if (pt !== result[result.length - 1]) {
      result.push(pt);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

export function computeRouteDistanceKm(points: RoutePoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += haversineDistanceKm(points[i - 1], points[i]);
  }
  return total;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatPace(paceMinPerKm: number | null): string {
  if (paceMinPerKm === null || !Number.isFinite(paceMinPerKm) || paceMinPerKm <= 0 || paceMinPerKm > 60) {
    return '—';
  }
  const mins = Math.floor(paceMinPerKm);
  const secs = Math.round((paceMinPerKm - mins) * 60);
  if (secs === 60) {
    return `${mins + 1}'00"`;
  }
  return `${mins}'${String(secs).padStart(2, '0')}"`;
}

export function estimateCalories(
  type: WorkoutType,
  durationSeconds: number,
  distanceKm: number
): number {
  const hours = durationSeconds / 3600;
  const avgWeightKg = 65;
  if (type === 'lari') {
    if (distanceKm > 0.1) return Math.round(distanceKm * avgWeightKg * 1.03);
    return Math.round(8.5 * avgWeightKg * hours);
  }
  if (type === 'jalan') {
    if (distanceKm > 0.1) return Math.round(distanceKm * avgWeightKg * 0.72);
    return Math.round(4.0 * avgWeightKg * hours);
  }
  if (type === 'sepeda') {
    if (distanceKm > 0.2) return Math.round(distanceKm * avgWeightKg * 0.48);
    return Math.round(7.5 * avgWeightKg * hours);
  }
  // Latihan beban / HIIT
  return Math.round(6.2 * avgWeightKg * hours);
}

/**
 * Calls our server-side Reverse Geocoding proxy so the user can read exact street names
 * without browser CORS blocks or legacy JS Geocoder failures.
 * Includes Tier 2 Google Maps Platform quota exhaustion detection and an 8s timeout guard.
 */
export async function reverseGeocodeStreet(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `/api/maps/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`,
      { signal: controller.signal }
    );

    if (res.status === 429) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return null;
    }

    const data = (await res.json().catch(() => null)) as
      | (ReverseGeocodeResult & { status?: string; error?: string })
      | null;

    if (data?.status === 'RESOURCE_EXHAUSTED' || data?.status === 'OVER_QUERY_LIMIT') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      return null;
    }

    if (!res.ok || !data || !data.streetName) {
      return null;
    }

    return {
      streetName: data.streetName,
      areaName: data.areaName || '',
      formattedAddress: data.formattedAddress || data.streetName,
    };
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}

