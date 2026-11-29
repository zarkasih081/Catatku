export type TabId = 'beranda' | 'catatan' | 'tugas' | 'jadwal' | 'fokus' | 'olahraga';

export type NoteCategory = 'Kuliah' | 'Belajar' | 'Harian' | 'Ide';

export type NoteTint = 'netral' | 'sage' | 'hangat' | 'biru' | 'plum';

export interface NoteChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface NoteSummary {
  overview: string;
  keyPoints: string[];
  glossary: { term: string; definition: string }[];
  generatedAt: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface NoteQuiz {
  questions: QuizQuestion[];
  lastScore?: number;
  lastAttemptAt?: string;
  generatedAt: string;
}

export type FlashcardMastery = 'baru' | 'ulangi' | 'ragu' | 'hafal';

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  hint?: string;
  mastery: FlashcardMastery;
  reviewCount: number;
  lastReviewedAt?: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  tint: NoteTint;
  pinned: boolean;
  checklistItems: NoteChecklistItem[];
  summary?: NoteSummary;
  quiz?: NoteQuiz;
  flashcards?: Flashcard[];
  sourceType: 'text' | 'voice' | 'scan';
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'tinggi' | 'sedang' | 'rendah';

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  category: NoteCategory;
  completed: boolean;
  subtasks: Subtask[];
  linkedNoteId?: string;
  createdAt: string;
}

export interface ScheduleEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD (tanggal mulai / tanggal tunggal)
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
  category: NoteCategory;
  description: string;
  completed: boolean;
  repeatDays?: number[]; // 0 (Min) - 6 (Sab) untuk jadwal berulang mingguan
  completedDates?: string[]; // YYYY-MM-DD tanggal selesai khusus untuk jadwal berulang
  reminderMinutesBefore?: number; // 0 = nonaktif, 5 | 10 | 15 | 30 menit
}

export interface PomodoroSession {
  id: string;
  label: string;
  durationMinutes: number;
  completedAt: string;
  linkedTaskId?: string;
  linkedNoteId?: string;
}

export type WorkoutType = 'lari' | 'jalan' | 'sepeda' | 'latihan';

export type WorkoutMood = 'segar' | 'mantap' | 'lelah';

export interface RoutePoint {
  lat: number;
  lng: number;
  timestamp: number;
}

export interface WorkoutSession {
  id: string;
  type: WorkoutType;
  title: string;
  date: string; // YYYY-MM-DD
  durationSeconds: number;
  distanceKm: number;
  avgPaceMinPerKm: number | null; // menit per km (null jika jarak 0)
  calories: number;
  routePoints: RoutePoint[]; // koordinat GPS perangkat pengguna
  locationLabel?: string; // label rute/tempat yang ditulis pengguna
  notes: string;
  mood: WorkoutMood;
  createdAt: string;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  soundEnabled: boolean;
  notificationsEnabled?: boolean;
  focusMinutes: number;
  breakMinutes: number;
  dailyFocusGoalMinutes?: number;
  autoStartNextPhase?: boolean;
  weeklyDistanceGoalKm?: number;
}
