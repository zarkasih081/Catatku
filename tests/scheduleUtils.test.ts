import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  eventOccursOnDate,
  findConflictingEvent,
  formatDurationMinutes,
  getDayOfWeekFromISO,
  getMonthGridCells,
  isEventCompletedOnDate,
  parseTimeToMinutes,
} from '../src/utils/scheduleUtils';
import type { ScheduleEvent } from '../src/types';

const baseEvent: ScheduleEvent = {
  id: 'evt-1',
  title: 'Kuliah Struktur Data',
  date: '2026-11-30', // Monday (1)
  startTime: '09:00',
  endTime: '10:30',
  location: 'Gedung A',
  category: 'Kuliah',
  description: '',
  completed: false,
};

describe('scheduleUtils', () => {
  it('calculates day of week and handles single vs recurring schedule events', () => {
    assert.equal(getDayOfWeekFromISO('2026-11-30'), 1); // Monday
    assert.equal(eventOccursOnDate(baseEvent, '2026-11-30'), true);
    assert.equal(eventOccursOnDate(baseEvent, '2026-12-07'), false);

    const recurring: ScheduleEvent = {
      ...baseEvent,
      id: 'evt-rec',
      repeatDays: [1, 3], // Mon & Wed
      completedDates: ['2026-12-02'],
    };

    assert.equal(eventOccursOnDate(recurring, '2026-11-25'), false); // before start date
    assert.equal(eventOccursOnDate(recurring, '2026-11-30'), true); // Mon
    assert.equal(eventOccursOnDate(recurring, '2026-12-02'), true); // Wed
    assert.equal(eventOccursOnDate(recurring, '2026-12-01'), false); // Tue

    assert.equal(isEventCompletedOnDate(recurring, '2026-12-02'), true);
    assert.equal(isEventCompletedOnDate(recurring, '2026-11-30'), false);
  });

  it('detects overlapping schedule conflicts while ignoring self and non-overlapping boundaries', () => {
    const events: ScheduleEvent[] = [baseEvent];

    // Overlapping (10:00 - 11:00 overlaps 09:00 - 10:30)
    const overlap = findConflictingEvent(events, '2026-11-30', '10:00', '11:00');
    assert.equal(overlap?.id, 'evt-1');

    // Editing the same event should not conflict with itself
    assert.equal(findConflictingEvent(events, '2026-11-30', '10:00', '11:00', 'evt-1'), null);

    // Adjacent boundary (10:30 - 11:30) is NOT a conflict
    assert.equal(findConflictingEvent(events, '2026-11-30', '10:30', '11:30'), null);

    // Invalid end <= start returns null
    assert.equal(findConflictingEvent(events, '2026-11-30', '10:30', '09:30'), null);
  });

  it('parses times, formats durations, and generates 7-column Monday-aligned month grids', () => {
    assert.equal(parseTimeToMinutes('09:30'), 570);
    assert.equal(formatDurationMinutes('09:00', '10:30'), '1j 30m');
    assert.equal(formatDurationMinutes('09:00', '11:00'), '2 jam');
    assert.equal(formatDurationMinutes('09:00', '09:45'), '45 mnt');

    const cells = getMonthGridCells(2026, 10, '2026-11-29'); // Nov 2026
    assert.equal(cells.length % 7, 0);
    assert.equal(cells.filter((c) => c.inCurrentMonth).length, 30);
    assert.equal(cells.filter((c) => c.isToday).length, 1);
    assert.equal(cells.find((c) => c.isToday)?.iso, '2026-11-29');
  });
});
