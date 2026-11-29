import type { RoutePoint, WorkoutType } from '../types';

export interface ReverseGeocodeResult {
  streetName: string;
  areaName: string;
  formattedAddress: string;
}

const EARTH_RADIUS_KM = 6371;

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
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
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
 * Includes Tier 2 Google Maps Platform quota exhaustion detection.
 */
export async function reverseGeocodeStreet(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult | null> {
  try {
    const res = await fetch(
      `/api/maps/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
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
  }
}
