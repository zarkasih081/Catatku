export const AUDIO_MIME_ALIASES: Record<string, string> = {
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-mp4': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/x-mp3': 'audio/mpeg',
  'audio/mpeg3': 'audio/mpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/x-aac': 'audio/aac',
  'audio/x-flac': 'audio/flac',
  'video/webm': 'audio/webm',
};

export const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
  'audio/aiff',
]);

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

// Base64 character limits (~4MB image, ~5.5MB audio)
export const MAX_IMAGE_BASE64_CHARS = 5_600_000;
export const MAX_AUDIO_BASE64_CHARS = 7_500_000;

const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;

export function validateNoteTextInput(
  title: unknown,
  content: unknown,
  minContentLength: number,
  actionLabel: string
): { error?: string; title?: string; text?: string } {
  if (typeof title !== 'string' || typeof content !== 'string') {
    return { error: 'Judul dan isi catatan harus berupa teks.' };
  }
  if (title.length > 200) {
    return { error: 'Judul catatan terlalu panjang (maksimal 200 karakter).' };
  }
  if (content.length > 20000) {
    return { error: 'Isi catatan terlalu panjang (maksimal 20.000 karakter).' };
  }
  const text = content.trim();
  if (text.length < minContentLength) {
    return {
      error: `Isi catatan terlalu singkat untuk ${actionLabel} (minimal ${minContentLength} karakter).`,
    };
  }
  return { title: title.trim() || 'Tanpa Judul', text };
}

export function validateBase64Media(
  rawData: unknown,
  maxChars: number,
  emptyMessage: string,
  tooLargeMessage: string
): { error?: string; data?: string } {
  if (typeof rawData !== 'string') {
    return { error: emptyMessage };
  }
  const cleaned = rawData.replace(/\s+/g, '');
  if (!cleaned) {
    return { error: emptyMessage };
  }
  if (cleaned.length > maxChars) {
    return { error: tooLargeMessage };
  }
  if (!BASE64_PATTERN.test(cleaned)) {
    return { error: 'Format data berkas tidak valid.' };
  }
  return { data: cleaned };
}

export function normalizeAndValidateImageMime(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const normalized = rawMime.split(';')[0].trim().toLowerCase();
  if (normalized === 'image/jpg') return 'image/jpeg';
  return ALLOWED_IMAGE_MIMES.has(normalized) ? normalized : null;
}

export function normalizeAndValidateAudioMime(rawMime: unknown): string | null {
  if (typeof rawMime !== 'string') return null;
  const base = rawMime.split(';')[0].trim().toLowerCase();
  const mapped = AUDIO_MIME_ALIASES[base] || base;
  return ALLOWED_AUDIO_MIMES.has(mapped) ? mapped : null;
}

export function validateCoordinates(
  rawLat: unknown,
  rawLng: unknown
): { lat: number; lng: number } | null {
  if (rawLat === undefined || rawLat === null || rawLat === '') return null;
  if (rawLng === undefined || rawLng === null || rawLng === '') return null;
  const lat = Number(rawLat);
  const lng = Number(rawLng);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
}

export function clampIntegerCount(raw: unknown, fallback: number, min: number, max: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(Math.max(Math.round(num), min), max);
}

/**
 * Safely parses JSON returned by an LLM even if wrapped in markdown code fences.
 */
export function safeParseJsonObject(rawText: string | undefined): Record<string, unknown> {
  if (!rawText) return {};
  const trimmed = rawText.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed: unknown = JSON.parse(unfenced);
    if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

export function isTransientAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT') ||
    msg.includes('fetch failed')
  );
}

export async function withTransientRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 1,
  baseDelayMs = 450
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isTransientAiError(err)) {
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export interface CachedGeocodeEntry {
  streetName: string;
  areaName: string;
  formattedAddress: string;
  expiresAt: number;
}

/**
 * Ephemeral in-memory cache (5-minute TTL, max 200 entries) to prevent
 * duplicate reverse-geocoding requests when a runner pauses at the same spot.
 */
export class EphemeralGeocodeCache {
  private readonly store = new Map<string, CachedGeocodeEntry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 5 * 60 * 1000, maxEntries = 200) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  private keyFor(lat: number, lng: number): string {
    return `${lat.toFixed(4)},${lng.toFixed(4)}`;
  }

  get(lat: number, lng: number, now = Date.now()): Omit<CachedGeocodeEntry, 'expiresAt'> | null {
    const key = this.keyFor(lat, lng);
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      return null;
    }
    return {
      streetName: entry.streetName,
      areaName: entry.areaName,
      formattedAddress: entry.formattedAddress,
    };
  }

  set(
    lat: number,
    lng: number,
    value: { streetName: string; areaName: string; formattedAddress: string },
    now = Date.now()
  ): void {
    const key = this.keyFor(lat, lng);
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, {
      ...value,
      expiresAt: now + this.ttlMs,
    });
  }
}
