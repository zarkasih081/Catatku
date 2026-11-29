import type { ScheduleEvent } from '../types';
import { toLocalISODate } from './formatters';

export interface MonthGridCell {
  iso: string;
  dayNum: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function getDayOfWeekFromISO(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

export function eventOccursOnDate(evt: ScheduleEvent, dateISO: string): boolean {
  if (evt.repeatDays && evt.repeatDays.length > 0) {
    if (dateISO < evt.date) return false;
    return evt.repeatDays.includes(getDayOfWeekFromISO(dateISO));
  }
  return evt.date === dateISO;
}

export function isEventCompletedOnDate(evt: ScheduleEvent, dateISO: string): boolean {
  if (evt.repeatDays && evt.repeatDays.length > 0) {
    return (evt.completedDates || []).includes(dateISO);
  }
  return evt.completed;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function formatDurationMinutes(startTime: string, endTime: string): string {
  const diff = parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime);
  if (diff <= 0) return '';
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours > 0 && mins > 0) return `${hours}j ${mins}m`;
  if (hours > 0) return `${hours} jam`;
  return `${mins} mnt`;
}

export function getMonthGridCells(
  year: number,
  monthIndex: number,
  todayISO: string
): MonthGridCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Monday = 0 ... Sunday = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: MonthGridCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const dt = new Date(year, monthIndex, 1 - startOffset + i);
    const iso = toLocalISODate(dt);
    cells.push({
      iso,
      dayNum: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex,
      isToday: iso === todayISO,
    });
  }
  return cells;
}

export function findConflictingEvent(
  events: ScheduleEvent[],
  targetDate: string,
  startTime: string,
  endTime: string,
  ignoreId?: string | null
): ScheduleEvent | null {
  const newStart = parseTimeToMinutes(startTime);
  const newEnd = parseTimeToMinutes(endTime);
  if (newEnd <= newStart) return null;

  return (
    events.find((evt) => {
      if (ignoreId && evt.id === ignoreId) return false;
      if (!eventOccursOnDate(evt, targetDate)) return false;
      const existingStart = parseTimeToMinutes(evt.startTime);
      const existingEnd = parseTimeToMinutes(evt.endTime);
      return newStart < existingEnd && newEnd > existingStart;
    }) || null
  );
}
