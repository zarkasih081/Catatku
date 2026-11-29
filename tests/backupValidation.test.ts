import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateBackupPayload } from '../src/utils/backupValidation';

const validNote = {
  id: 'note-1',
  title: 'Catatan Algoritma',
  content: 'Binary search memiliki kompleksitas O(log n).',
  category: 'Kuliah',
  tint: 'sage',
  pinned: true,
  checklistItems: [{ id: 'chk-1', text: 'Latihan soal', checked: false }],
  quiz: {
    generatedAt: '2026-11-29T08:00:00.000Z',
    questions: [
      {
        id: 'q-1',
        question: 'Kompleksitas binary search?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n^2)'],
        correctIndex: 1,
        explanation: 'Setiap iterasi membagi ruang pencarian menjadi dua.',
      },
    ],
  },
  sourceType: 'text',
  createdAt: '2026-11-29T08:00:00.000Z',
  updatedAt: '2026-11-29T08:00:00.000Z',
};

const validTask = {
  id: 'task-1',
  title: 'Kumpulkan tugas akhir',
  notes: 'Format PDF',
  priority: 'tinggi',
  dueDate: '2026-12-01',
  category: 'Kuliah',
  completed: false,
  subtasks: [{ id: 'sub-1', text: 'Review abstrak', done: true }],
  createdAt: '2026-11-29T08:00:00.000Z',
};

const validSchedule = {
  id: 'evt-1',
  title: 'Kuliah Basis Data',
  date: '2026-11-30',
  startTime: '09:00',
  endTime: '10:40',
  location: 'Ruang B-204',
  category: 'Kuliah',
  description: 'Normalisasi',
  completed: false,
  repeatDays: [1, 3, 1],
  completedDates: ['2026-11-30', 'not-a-date'],
  reminderMinutesBefore: 15,
};

const validWorkout = {
  id: 'wrk-1',
  type: 'lari',
  title: 'Lari Pagi',
  date: '2026-11-29',
  durationSeconds: 1800,
  distanceKm: 5.0,
  avgPaceMinPerKm: 6.0,
  calories: 335,
  routePoints: [
    { lat: -6.2, lng: 106.8, timestamp: 1700000000000 },
    { lat: 999, lng: 106.8, timestamp: 1700000005000 }, // invalid lat should be filtered out
  ],
  notes: 'Lancar',
  mood: 'segar',
  createdAt: '2026-11-29T07:00:00.000Z',
};

describe('validateBackupPayload', () => {
  it('accepts valid CatatKu payload and sanitizes nested fields', () => {
    const result = validateBackupPayload({
      app: 'CatatKu',
      notes: [validNote],
      tasks: [validTask],
      schedule: [validSchedule],
      workouts: [validWorkout],
      settings: {
        theme: 'dark',
        focusMinutes: 30,
        breakMinutes: 5,
        dailyFocusGoalMinutes: 120,
        weeklyDistanceGoalKm: 20,
      },
    });

    assert.equal(result.hasAnyValidData, true);
    assert.equal(result.skippedCount, 0);
    assert.equal(result.notes?.length, 1);
    assert.equal(result.tasks?.length, 1);
    assert.deepEqual(result.schedule?.[0].repeatDays, [1, 3]);
    assert.deepEqual(result.schedule?.[0].completedDates, ['2026-11-30']);
    assert.equal(result.workouts?.[0].routePoints.length, 1);
    assert.equal(result.settingsPatch?.focusMinutes, 30);
  });

  it('deduplicates items with identical IDs and skips malformed entries', () => {
    const result = validateBackupPayload({
      app: 'CatatKu',
      notes: [validNote, validNote, { id: '', title: 'Broken' }],
      tasks: [
        validTask,
        { ...validTask, id: 'task-bad-date', dueDate: '2026-02-31' },
      ],
    });

    assert.equal(result.notes?.length, 1);
    assert.equal(result.tasks?.length, 1);
    assert.equal(result.skippedCount, 3);
  });

  it('rejects out-of-bounds quiz correctIndex, invalid schedule time, and out-of-range settings', () => {
    const badQuizNote = {
      ...validNote,
      id: 'note-bad-quiz',
      quiz: {
        generatedAt: '2026-11-29T08:00:00.000Z',
        questions: [
          {
            id: 'q-bad',
            question: 'Q?',
            options: ['A', 'B'],
            correctIndex: 5, // out of range
            explanation: 'Oops',
          },
        ],
      },
    };

    const result = validateBackupPayload({
      app: 'CatatKu',
      notes: [badQuizNote],
      schedule: [{ ...validSchedule, id: 'evt-bad-time', startTime: '25:99' }],
      settings: {
        focusMinutes: 9999,
        breakMinutes: -5,
        theme: 'neon',
        __proto__: { polluted: true },
      },
    });

    assert.equal(result.notes?.[0].quiz, undefined);
    assert.equal(result.schedule, undefined);
    assert.equal(result.settingsPatch, undefined);
    assert.ok(result.skippedCount >= 4);
  });

  it('preserves explicit empty sections in a valid CatatKu backup without wiping on corrupted sections', () => {
    const cleanEmpty = validateBackupPayload({
      app: 'CatatKu',
      notes: [],
      tasks: [validTask],
    });
    assert.equal(cleanEmpty.hasAnyValidData, true);
    assert.deepEqual(cleanEmpty.notes, []);
    assert.equal(cleanEmpty.tasks?.length, 1);

    const corruptedOnly = validateBackupPayload({
      app: 'CatatKu',
      notes: [{ broken: true }],
      tasks: [validTask],
    });
    assert.equal(corruptedOnly.notes, undefined);
    assert.equal(corruptedOnly.tasks?.length, 1);
  });

  it('rejects non-object or unrecognized empty payloads', () => {
    assert.equal(validateBackupPayload(null).hasAnyValidData, false);
    assert.equal(validateBackupPayload('text').hasAnyValidData, false);
    assert.equal(validateBackupPayload({}).hasAnyValidData, false);
    assert.equal(validateBackupPayload({ random: [] }).hasAnyValidData, false);
  });
});
