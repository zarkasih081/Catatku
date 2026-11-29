import type {
  AppSettings,
  Note,
  PomodoroSession,
  ScheduleEvent,
  Task,
  WorkoutSession,
} from '../types';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateISO(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  soundEnabled: true,
  notificationsEnabled: true,
  focusMinutes: 25,
  breakMinutes: 5,
  dailyFocusGoalMinutes: 90,
  autoStartNextPhase: false,
  weeklyDistanceGoalKm: 15,
};

export function createInitialNotes(): Note[] {
  const now = new Date();
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
  const yesterday = new Date(now.getTime() - 26 * 60 * 60 * 1000).toISOString();
  const twoDaysAgo = new Date(now.getTime() - 52 * 60 * 60 * 1000).toISOString();

  return [
    {
      id: 'note-bio-sel',
      title: 'Respirasi Seluler & Metabolisme ATP',
      content:
        'Respirasi seluler adalah proses pemecahan glukosa untuk menghasilkan energi dalam bentuk ATP (Adenosin Trifosfat).\n\nTahapan utama respirasi aerob:\n1. Glikolisis — terjadi di sitoplasma, memecah 1 molekul glukosa menjadi 2 asam piruvat, menghasilkan 2 ATP bersih dan 2 NADH.\n2. Dekarboksilasi Oksidatif — terjadi di matriks mitokondria, mengubah asam piruvat menjadi Asetil-KoA dengan melepaskan CO2 dan menghasilkan 2 NADH.\n3. Siklus Krebs (Siklus Asam Sitrat) — berlangsung di matriks mitokondria, menghasilkan 2 ATP, 6 NADH, 2 FADH2, dan 4 CO2.\n4. Transpor Elektron — terjadi di membran dalam (krista) mitokondria, oksigen berperan sebagai akseptor elektron terakhir dan menghasilkan sekitar 32–34 ATP.\n\nCatatan dosen: Bedakan respirasi aerob (butuh O2, hasil ~36–38 ATP) dengan fermentasi anaerob (tanpa O2, hanya 2 ATP, menghasilkan asam laktat atau etanol).',
      category: 'Kuliah',
      tint: 'sage',
      pinned: true,
      checklistItems: [
        { id: 'chk-1', text: 'Hafalkan jumlah ATP dan lokasi tiap tahap', checked: true },
        { id: 'chk-2', text: 'Gambar ulang skema siklus Krebs di buku latihan', checked: false },
        { id: 'chk-3', text: 'Kerjakan 5 soal kuis latihan sebelum UTS', checked: false },
      ],
      summary: {
        overview:
          'Respirasi seluler aerob mengubah glukosa menjadi sekitar 36–38 ATP melalui empat tahapan berurutan di sitoplasma dan mitokondria.',
        keyPoints: [
          'Glikolisis berlangsung di sitoplasma (menghasilkan 2 piruvat, 2 ATP, 2 NADH).',
          'Dekarboksilasi oksidatif dan Siklus Krebs terjadi di matriks mitokondria.',
          'Transpor elektron di krista mitokondria menghasilkan sebagian besar ATP (32–34 ATP) dengan O2 sebagai akseptor elektron akhir.',
          'Respirasi anaerob jauh lebih sedikit menghasilkan energi (hanya 2 ATP).',
        ],
        glossary: [
          { term: 'ATP', definition: 'Molekul pembawa energi utama yang digunakan sel untuk aktivitas metabolisme.' },
          { term: 'Krista Mitokondria', definition: 'Lipatan membran dalam mitokondria tempat berlangsungnya rantai transpor elektron.' },
          { term: 'Glikolisis', definition: 'Tahap awal pemecahan glukosa menjadi asam piruvat tanpa memerlukan oksigen.' },
        ],
        generatedAt: twoHoursAgo,
      },
      flashcards: [
        {
          id: 'fc-bio-1',
          front: 'Di mana glikolisis terjadi dan apa hasil bersihnya?',
          back: 'Terjadi di sitoplasma; memecah 1 glukosa menjadi 2 asam piruvat, 2 ATP bersih, dan 2 NADH.',
          hint: 'Tahap paling awal sebelum masuk mitokondria',
          mastery: 'baru',
          reviewCount: 0,
        },
        {
          id: 'fc-bio-2',
          front: 'Apa peran oksigen pada rantai transpor elektron?',
          back: 'Berperan sebagai akseptor elektron terakhir di krista mitokondria untuk menghasilkan 32–34 ATP.',
          hint: 'Berlangsung di membran dalam mitokondria',
          mastery: 'baru',
          reviewCount: 0,
        },
        {
          id: 'fc-bio-3',
          front: 'Berapa perbedaan total ATP antara respirasi aerob dan fermentasi anaerob?',
          back: 'Respirasi aerob menghasilkan sekitar 36–38 ATP, sedangkan fermentasi anaerob hanya 2 ATP.',
          hint: 'Bandingkan efisiensi energi dengan dan tanpa O2',
          mastery: 'hafal',
          reviewCount: 2,
        },
      ],
      sourceType: 'text',
      createdAt: twoHoursAgo,
      updatedAt: twoHoursAgo,
    },
    {
      id: 'note-feynman',
      title: 'Teknik Feynman & Active Recall untuk Ujian',
      content:
        'Membaca ulang catatan secara pasif sering terasa produktif, padahal daya ingat cepat menurun dalam 48 jam.\n\nEmpat langkah Teknik Feynman:\n- Pilih satu konsep spesifik yang sedang dipelajari.\n- Jelaskan konsep tersebut dengan bahasa sederhana seolah mengajari teman.\n- Catat bagian yang masih terasa ragu atau tersendat, lalu buka kembali sumber materi.\n- Sederhanakan lagi menggunakan analogi sehari-hari.\n\nKombinasikan dengan Active Recall: tutup catatan, lalu uji diri dengan pertanyaan singkat atau kuis pilihan ganda setelah setiap sesi Pomodoro 25 menit.',
      category: 'Belajar',
      tint: 'hangat',
      pinned: false,
      checklistItems: [
        { id: 'chk-f1', text: 'Coba rekam suara penjelasan materi selama 2 menit', checked: false },
        { id: 'chk-f2', text: 'Uji pemahaman dengan fitur Kuis AI', checked: false },
      ],
      sourceType: 'voice',
      createdAt: yesterday,
      updatedAt: yesterday,
    },
    {
      id: 'note-algoritma',
      title: 'Ringkasan Papan Tulis: Struktur Data Antrean & Tumpukan',
      content:
        'Stack (Tumpukan) menganut prinsip LIFO (Last In, First Out). Operasi utama: push (tambah di atas), pop (ambil paling atas), dan peek (lihat elemen teratas). Contoh penggunaan: fitur Undo/Redo pada editor teks dan call stack pemrograman.\n\nQueue (Antrean) menganut prinsip FIFO (First In, First Out). Operasi utama: enqueue (masuk di belakang) dan dequeue (keluar dari depan). Contoh penggunaan: antrean cetak dokumen dan penjadwalan proses CPU.\n\nKompleksitas waktu push, pop, enqueue, dequeue pada implementasi linked list adalah O(1).',
      category: 'Kuliah',
      tint: 'biru',
      pinned: false,
      checklistItems: [],
      sourceType: 'scan',
      createdAt: twoDaysAgo,
      updatedAt: twoDaysAgo,
    },
  ];
}

export function createInitialTasks(): Task[] {
  const today = getTodayISO();
  const tomorrow = getOffsetDateISO(1);
  const now = new Date().toISOString();

  return [
    {
      id: 'task-1',
      title: 'Review catatan Biologi Sel & kerjakan kuis latihan',
      notes: 'Fokus pada perbedaan respirasi aerob dan fermentasi.',
      priority: 'tinggi',
      dueDate: today,
      category: 'Kuliah',
      completed: false,
      linkedNoteId: 'note-bio-sel',
      subtasks: [
        { id: 'sub-1a', text: 'Baca ulang ringkasan AI', done: true },
        { id: 'sub-1b', text: 'Dapatkan skor minimal 80% di Kuis AI', done: false },
      ],
      createdAt: now,
    },
    {
      id: 'task-2',
      title: 'Kumpulkan laporan praktikum Struktur Data',
      notes: 'Cek ulang kompleksitas waktu Stack dan Queue sebelum unggah PDF.',
      priority: 'tinggi',
      dueDate: today,
      category: 'Kuliah',
      completed: false,
      linkedNoteId: 'note-algoritma',
      subtasks: [
        { id: 'sub-2a', text: 'Rapikan diagram alur', done: true },
        { id: 'sub-2b', text: 'Export ke PDF dan unggah ke portal', done: false },
      ],
      createdAt: now,
    },
    {
      id: 'task-3',
      title: 'Scan halaman ringkasan rumus Fisika bab 4',
      notes: 'Gunakan fitur Scan Foto agar langsung tersimpan rapi.',
      priority: 'sedang',
      dueDate: today,
      category: 'Belajar',
      completed: true,
      subtasks: [],
      createdAt: now,
    },
    {
      id: 'task-4',
      title: 'Susun daftar bacaan mingguan & target belajar',
      notes: 'Bagi target bab untuk 5 hari ke depan.',
      priority: 'rendah',
      dueDate: tomorrow,
      category: 'Harian',
      completed: false,
      subtasks: [],
      createdAt: now,
    },
  ];
}

export function createInitialSchedule(): ScheduleEvent[] {
  const today = getTodayISO();
  const tomorrow = getOffsetDateISO(1);
  const todayDay = new Date().getDay();
  const secondDay = (todayDay + 2) % 7;

  return [
    {
      id: 'evt-1',
      title: 'Kuliah Biologi Seluler',
      date: today,
      startTime: '08:00',
      endTime: '09:40',
      location: 'Ruang B-204',
      category: 'Kuliah',
      description: 'Materi respirasi seluler dan metabolisme energi.',
      completed: false,
      repeatDays: [todayDay, secondDay],
      completedDates: [],
      reminderMinutesBefore: 15,
    },
    {
      id: 'evt-2',
      title: 'Sesi Fokus: Laporan Struktur Data',
      date: today,
      startTime: '13:30',
      endTime: '15:00',
      location: 'Perpustakaan Lantai 2',
      category: 'Belajar',
      description: '2 sesi Pomodoro untuk menyelesaikan bagian analisis.',
      completed: false,
      reminderMinutesBefore: 10,
    },
    {
      id: 'evt-3',
      title: 'Diskusi Kelompok & Latihan Kuis',
      date: today,
      startTime: '16:00',
      endTime: '17:15',
      location: 'Taman Belajar / Online',
      category: 'Belajar',
      description: 'Bahas soal latihan UTS bersama teman sekelas.',
      completed: false,
      reminderMinutesBefore: 15,
    },
    {
      id: 'evt-4',
      title: 'Praktikum Algoritma & Pemrograman',
      date: tomorrow,
      startTime: '10:00',
      endTime: '12:00',
      location: 'Lab Komputer 3',
      category: 'Kuliah',
      description: 'Implementasi Queue dan Stack menggunakan Linked List.',
      completed: false,
      repeatDays: [new Date(Date.now() + 86400000).getDay()],
      completedDates: [],
      reminderMinutesBefore: 15,
    },
  ];
}

export function createInitialSessions(): PomodoroSession[] {
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000).toISOString();
  const daysAgo = (d: number) => {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - d);
    dt.setHours(15, 0, 0, 0);
    return dt.toISOString();
  };

  return [
    {
      id: 'pom-1',
      label: 'Merangkum Biologi Sel',
      durationMinutes: 25,
      completedAt: hoursAgo(3),
      linkedNoteId: 'note-bio-sel',
    },
    {
      id: 'pom-2',
      label: 'Latihan Struktur Data',
      durationMinutes: 25,
      completedAt: hoursAgo(1.5),
      linkedTaskId: 'task-2',
    },
    {
      id: 'pom-3',
      label: 'Membaca Teknik Feynman',
      durationMinutes: 50,
      completedAt: daysAgo(1),
    },
    {
      id: 'pom-4',
      label: 'Latihan Soal Kalkulus',
      durationMinutes: 25,
      completedAt: daysAgo(2),
    },
    {
      id: 'pom-5',
      label: 'Persiapan Praktikum',
      durationMinutes: 50,
      completedAt: daysAgo(3),
    },
    {
      id: 'pom-6',
      label: 'Review Catatan Mingguan',
      durationMinutes: 25,
      completedAt: daysAgo(5),
    },
  ];
}

export function createInitialWorkouts(): WorkoutSession[] {
  const yesterday = getOffsetDateISO(-1);
  const threeDaysAgo = getOffsetDateISO(-3);

  return [
    {
      id: 'wrk-1',
      type: 'lari',
      title: 'Lari Santai Pagi (Treadmill)',
      date: yesterday,
      durationSeconds: 1860,
      distanceKm: 5.0,
      avgPaceMinPerKm: 6.2,
      calories: 325,
      routePoints: [],
      locationLabel: 'Latihan Indoor',
      notes: 'Ritme napas stabil di 2 km terakhir, pemanasan 5 menit sebelum mulai.',
      mood: 'mantap',
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: 'wrk-2',
      type: 'jalan',
      title: 'Jalan Cepat Sore',
      date: threeDaysAgo,
      durationSeconds: 1500,
      distanceKm: 2.4,
      avgPaceMinPerKm: 10.4,
      calories: 145,
      routePoints: [],
      locationLabel: 'Sesi Pemulihan',
      notes: 'Peregangan ringan setelah jadwal kuliah padat.',
      mood: 'segar',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ];
}
