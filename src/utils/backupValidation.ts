import type {
  AppSettings,
  Flashcard,
  FlashcardMastery,
  Note,
  NoteCategory,
  NoteChecklistItem,
  NoteQuiz,
  NoteSummary,
  NoteTint,
  PomodoroSession,
  RoutePoint,
  ScheduleEvent,
  Subtask,
  Task,
  TaskPriority,
  WorkoutMood,
  WorkoutSession,
  WorkoutType,
} from '../types';
import { DEFAULT_SETTINGS } from '../data/seedData';

const VALID_CATEGORIES = new Set<NoteCategory>(['Kuliah', 'Belajar', 'Harian', 'Ide']);
const VALID_TINTS = new Set<NoteTint>(['netral', 'sage', 'hangat', 'biru', 'plum']);
const VALID_SOURCE_TYPES = new Set<Note['sourceType']>(['text', 'voice', 'scan']);
const VALID_MASTERY = new Set<FlashcardMastery>(['baru', 'ulangi', 'ragu', 'hafal']);
const VALID_PRIORITIES = new Set<TaskPriority>(['tinggi', 'sedang', 'rendah']);
const VALID_WORKOUT_TYPES = new Set<WorkoutType>(['lari', 'jalan', 'sepeda', 'latihan']);
const VALID_WORKOUT_MOODS = new Set<WorkoutMood>(['segar', 'mantap', 'lelah']);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const SETTINGS_NUMERIC_BOUNDS: Partial<Record<keyof AppSettings, { min: number; max: number }>> = {
  focusMinutes: { min: 1, max: 180 },
  breakMinutes: { min: 1, max: 60 },
  dailyFocusGoalMinutes: { min: 15, max: 600 },
  weeklyDistanceGoalKm: { min: 1, max: 500 },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function isValidTimeHHMM(value: unknown): value is string {
  return typeof value === 'string' && TIME_HHMM_RE.test(value);
}

function validateChecklistItem(item: unknown): item is NoteChecklistItem {
  return (
    isPlainObject(item) &&
    isNonEmptyString(item.id) &&
    typeof item.text === 'string' &&
    typeof item.checked === 'boolean'
  );
}

function sanitizeSummary(raw: unknown): NoteSummary | undefined {
  if (!isPlainObject(raw)) return undefined;
  if (
    typeof raw.overview !== 'string' ||
    !Array.isArray(raw.keyPoints) ||
    !Array.isArray(raw.glossary) ||
    typeof raw.generatedAt !== 'string'
  ) {
    return undefined;
  }
  const keyPoints = raw.keyPoints.filter((k): k is string => typeof k === 'string');
  const glossary = raw.glossary.filter(
    (g): g is { term: string; definition: string } =>
      isPlainObject(g) && typeof g.term === 'string' && typeof g.definition === 'string'
  );
  return {
    overview: raw.overview,
    keyPoints,
    glossary,
    generatedAt: raw.generatedAt,
  };
}

function sanitizeQuiz(raw: unknown): NoteQuiz | undefined {
  if (!isPlainObject(raw) || !Array.isArray(raw.questions) || typeof raw.generatedAt !== 'string') {
    return undefined;
  }
  const questions = raw.questions.filter(
    (q) =>
      isPlainObject(q) &&
      isNonEmptyString(q.id) &&
      typeof q.question === 'string' &&
      Array.isArray(q.options) &&
      q.options.length >= 2 &&
      q.options.every((o) => typeof o === 'string') &&
      isFiniteNumber(q.correctIndex) &&
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex < q.options.length &&
      typeof q.explanation === 'string'
  ) as NoteQuiz['questions'];
  if (questions.length === 0) return undefined;
  return {
    questions,
    generatedAt: raw.generatedAt,
    lastScore: isFiniteNumber(raw.lastScore) && raw.lastScore >= 0 ? raw.lastScore : undefined,
    lastAttemptAt: typeof raw.lastAttemptAt === 'string' ? raw.lastAttemptAt : undefined,
  };
}

function sanitizeFlashcards(raw: unknown): Flashcard[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const seen = new Set<string>();
  const valid: Flashcard[] = [];
  for (const c of raw) {
    if (
      isPlainObject(c) &&
      isNonEmptyString(c.id) &&
      !seen.has(c.id) &&
      typeof c.front === 'string' &&
      typeof c.back === 'string' &&
      VALID_MASTERY.has(c.mastery as FlashcardMastery) &&
      isFiniteNumber(c.reviewCount) &&
      c.reviewCount >= 0 &&
      (c.hint === undefined || typeof c.hint === 'string') &&
      (c.lastReviewedAt === undefined || typeof c.lastReviewedAt === 'string')
    ) {
      seen.add(c.id);
      valid.push({
        id: c.id,
        front: c.front,
        back: c.back,
        hint: c.hint,
        mastery: c.mastery as FlashcardMastery,
        reviewCount: c.reviewCount,
        lastReviewedAt: c.lastReviewedAt,
      });
    }
  }
  return valid;
}

function validateNote(raw: unknown): Note | null {
  if (!isPlainObject(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    typeof raw.title !== 'string' ||
    typeof raw.content !== 'string' ||
    !VALID_CATEGORIES.has(raw.category as NoteCategory) ||
    !VALID_TINTS.has(raw.tint as NoteTint) ||
    typeof raw.pinned !== 'boolean' ||
    !Array.isArray(raw.checklistItems) ||
    !VALID_SOURCE_TYPES.has(raw.sourceType as Note['sourceType']) ||
    typeof raw.createdAt !== 'string' ||
    typeof raw.updatedAt !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    title: raw.title,
    content: raw.content,
    category: raw.category as NoteCategory,
    tint: raw.tint as NoteTint,
    pinned: raw.pinned,
    checklistItems: raw.checklistItems.filter(validateChecklistItem),
    summary: sanitizeSummary(raw.summary),
    quiz: sanitizeQuiz(raw.quiz),
    flashcards: sanitizeFlashcards(raw.flashcards),
    sourceType: raw.sourceType as Note['sourceType'],
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function validateSubtask(item: unknown): item is Subtask {
  return (
    isPlainObject(item) &&
    isNonEmptyString(item.id) &&
    typeof item.text === 'string' &&
    typeof item.done === 'boolean'
  );
}

function validateTask(raw: unknown): Task | null {
  if (!isPlainObject(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    typeof raw.title !== 'string' ||
    typeof raw.notes !== 'string' ||
    !VALID_PRIORITIES.has(raw.priority as TaskPriority) ||
    !(raw.dueDate === '' || isValidIsoDate(raw.dueDate)) ||
    !VALID_CATEGORIES.has(raw.category as NoteCategory) ||
    typeof raw.completed !== 'boolean' ||
    !Array.isArray(raw.subtasks) ||
    typeof raw.createdAt !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    title: raw.title,
    notes: raw.notes,
    priority: raw.priority as TaskPriority,
    dueDate: raw.dueDate,
    category: raw.category as NoteCategory,
    completed: raw.completed,
    subtasks: raw.subtasks.filter(validateSubtask),
    linkedNoteId: typeof raw.linkedNoteId === 'string' ? raw.linkedNoteId : undefined,
    createdAt: raw.createdAt,
  };
}

function validateScheduleEvent(raw: unknown): ScheduleEvent | null {
  if (!isPlainObject(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    typeof raw.title !== 'string' ||
    !isValidIsoDate(raw.date) ||
    !isValidTimeHHMM(raw.startTime) ||
    !isValidTimeHHMM(raw.endTime) ||
    typeof raw.location !== 'string' ||
    !VALID_CATEGORIES.has(raw.category as NoteCategory) ||
    typeof raw.description !== 'string' ||
    typeof raw.completed !== 'boolean'
  ) {
    return null;
  }
  const repeatDays = Array.isArray(raw.repeatDays)
    ? Array.from(
        new Set(
          raw.repeatDays.filter(
            (d): d is number => isFiniteNumber(d) && Number.isInteger(d) && d >= 0 && d <= 6
          )
        )
      )
    : undefined;
  const completedDates = Array.isArray(raw.completedDates)
    ? Array.from(new Set(raw.completedDates.filter(isValidIsoDate)))
    : undefined;
  const reminderMinutesBefore =
    isFiniteNumber(raw.reminderMinutesBefore) &&
    raw.reminderMinutesBefore >= 0 &&
    raw.reminderMinutesBefore <= 1440
      ? raw.reminderMinutesBefore
      : undefined;

  return {
    id: raw.id,
    title: raw.title,
    date: raw.date,
    startTime: raw.startTime,
    endTime: raw.endTime,
    location: raw.location,
    category: raw.category as NoteCategory,
    description: raw.description,
    completed: raw.completed,
    repeatDays,
    completedDates,
    reminderMinutesBefore,
  };
}

function validatePomodoroSession(raw: unknown): PomodoroSession | null {
  if (!isPlainObject(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    typeof raw.label !== 'string' ||
    !isFiniteNumber(raw.durationMinutes) ||
    raw.durationMinutes <= 0 ||
    raw.durationMinutes > 600 ||
    typeof raw.completedAt !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    label: raw.label,
    durationMinutes: raw.durationMinutes,
    completedAt: raw.completedAt,
    linkedTaskId: typeof raw.linkedTaskId === 'string' ? raw.linkedTaskId : undefined,
    linkedNoteId: typeof raw.linkedNoteId === 'string' ? raw.linkedNoteId : undefined,
  };
}

function validateRoutePoint(pt: unknown): pt is RoutePoint {
  return (
    isPlainObject(pt) &&
    isFiniteNumber(pt.lat) &&
    pt.lat >= -90 &&
    pt.lat <= 90 &&
    isFiniteNumber(pt.lng) &&
    pt.lng >= -180 &&
    pt.lng <= 180 &&
    isFiniteNumber(pt.timestamp)
  );
}

function validateWorkoutSession(raw: unknown): WorkoutSession | null {
  if (!isPlainObject(raw)) return null;
  if (
    !isNonEmptyString(raw.id) ||
    !VALID_WORKOUT_TYPES.has(raw.type as WorkoutType) ||
    typeof raw.title !== 'string' ||
    !isValidIsoDate(raw.date) ||
    !isFiniteNumber(raw.durationSeconds) ||
    raw.durationSeconds < 0 ||
    raw.durationSeconds > 86400 ||
    !isFiniteNumber(raw.distanceKm) ||
    raw.distanceKm < 0 ||
    raw.distanceKm > 1000 ||
    !(raw.avgPaceMinPerKm === null || (isFiniteNumber(raw.avgPaceMinPerKm) && raw.avgPaceMinPerKm >= 0)) ||
    !isFiniteNumber(raw.calories) ||
    raw.calories < 0 ||
    raw.calories > 20000 ||
    !Array.isArray(raw.routePoints) ||
    typeof raw.notes !== 'string' ||
    !VALID_WORKOUT_MOODS.has(raw.mood as WorkoutMood) ||
    typeof raw.createdAt !== 'string'
  ) {
    return null;
  }
  return {
    id: raw.id,
    type: raw.type as WorkoutType,
    title: raw.title,
    date: raw.date,
    durationSeconds: raw.durationSeconds,
    distanceKm: raw.distanceKm,
    avgPaceMinPerKm: raw.avgPaceMinPerKm,
    calories: raw.calories,
    routePoints: raw.routePoints.filter(validateRoutePoint),
    locationLabel: typeof raw.locationLabel === 'string' ? raw.locationLabel : undefined,
    notes: raw.notes,
    mood: raw.mood as WorkoutMood,
    createdAt: raw.createdAt,
  };
}

function filterValidArray<T extends { id: string }>(
  raw: unknown,
  validator: (item: unknown) => T | null
): { present: boolean; items: T[]; skipped: number } {
  if (!Array.isArray(raw)) {
    return { present: false, items: [], skipped: 0 };
  }
  const items: T[] = [];
  const seenIds = new Set<string>();
  let skipped = 0;
  for (const entry of raw) {
    const valid = validator(entry);
    if (valid !== null && !seenIds.has(valid.id)) {
      seenIds.add(valid.id);
      items.push(valid);
    } else {
      skipped += 1;
    }
  }
  return { present: true, items, skipped };
}

function sanitizeSettings(raw: unknown): {
  patch: Partial<AppSettings>;
  validKeys: number;
  skippedKeys: number;
} {
  if (!isPlainObject(raw)) {
    return { patch: {}, validKeys: 0, skippedKeys: 0 };
  }

  const patch: Partial<AppSettings> = {};
  let validKeys = 0;
  let skippedKeys = 0;
  const allowedEntries = Object.entries(DEFAULT_SETTINGS) as [
    keyof AppSettings,
    AppSettings[keyof AppSettings],
  ][];
  const allowedMap = new Map<string, AppSettings[keyof AppSettings]>(allowedEntries);

  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_KEYS.has(key) || !allowedMap.has(key)) {
      skippedKeys += 1;
      continue;
    }
    const defaultVal = allowedMap.get(key);
    if (typeof value !== typeof defaultVal) {
      skippedKeys += 1;
      continue;
    }
    if (key === 'theme' && value !== 'light' && value !== 'dark') {
      skippedKeys += 1;
      continue;
    }
    if (typeof value === 'number') {
      const bounds = SETTINGS_NUMERIC_BOUNDS[key as keyof AppSettings];
      if (!Number.isFinite(value) || value <= 0) {
        skippedKeys += 1;
        continue;
      }
      if (bounds && (value < bounds.min || value > bounds.max)) {
        skippedKeys += 1;
        continue;
      }
    }
    (patch as Record<string, unknown>)[key] = value;
    validKeys += 1;
  }

  return { patch, validKeys, skippedKeys };
}

export interface ValidatedBackupResult {
  notes?: Note[];
  tasks?: Task[];
  schedule?: ScheduleEvent[];
  sessions?: PomodoroSession[];
  workouts?: WorkoutSession[];
  settingsPatch?: Partial<AppSettings>;
  restoredCount: number;
  skippedCount: number;
  hasAnyValidData: boolean;
}

export function validateBackupPayload(raw: unknown): ValidatedBackupResult {
  if (!isPlainObject(raw)) {
    return { restoredCount: 0, skippedCount: 0, hasAnyValidData: false };
  }

  const notesRes = filterValidArray(raw.notes, validateNote);
  const tasksRes = filterValidArray(raw.tasks, validateTask);
  const scheduleRes = filterValidArray(raw.schedule, validateScheduleEvent);
  const sessionsRes = filterValidArray(raw.sessions, validatePomodoroSession);
  const workoutsRes = filterValidArray(raw.workouts, validateWorkoutSession);
  const settingsRes = sanitizeSettings(raw.settings);

  const restoredCount =
    notesRes.items.length +
    tasksRes.items.length +
    scheduleRes.items.length +
    sessionsRes.items.length +
    workoutsRes.items.length +
    (settingsRes.validKeys > 0 ? 1 : 0);

  const skippedCount =
    notesRes.skipped +
    tasksRes.skipped +
    scheduleRes.skipped +
    sessionsRes.skipped +
    workoutsRes.skipped +
    settingsRes.skippedKeys;

  const isCatatkuEnvelope = raw.app === 'CatatKu';
  const hasCleanEmptySection =
    isCatatkuEnvelope &&
    [notesRes, tasksRes, scheduleRes, sessionsRes, workoutsRes].some(
      (section) => section.present && section.skipped === 0
    );

  const hasAnyValidData = restoredCount > 0 || hasCleanEmptySection;

  const pickSection = <T>(res: { present: boolean; items: T[]; skipped: number }): T[] | undefined => {
    if (!res.present) return undefined;
    if (res.items.length > 0) return res.items;
    if (res.skipped === 0 && hasAnyValidData) return [];
    return undefined;
  };

  return {
    notes: pickSection(notesRes),
    tasks: pickSection(tasksRes),
    schedule: pickSection(scheduleRes),
    sessions: pickSection(sessionsRes),
    workouts: pickSection(workoutsRes),
    settingsPatch: settingsRes.validKeys > 0 ? settingsRes.patch : undefined,
    restoredCount,
    skippedCount,
    hasAnyValidData,
  };
}

