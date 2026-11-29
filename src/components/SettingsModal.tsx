import React from 'react';
import {
  X,
  Sun,
  Moon,
  Download,
  Upload,
  Volume2,
  VolumeX,
  Smartphone,
  Target,
  Zap,
  Footprints,
} from 'lucide-react';
import type { AppSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { useModalKey } from '../hooks/useModalKey';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  dataSummary: {
    notes: number;
    tasks: number;
    schedule: number;
    sessions: number;
    workouts: number;
  };
  onClose: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onToast: (msg: string) => void;
}

const FOCUS_GOAL_PRESETS = [60, 90, 120, 180];
const WEEKLY_DISTANCE_PRESETS = [5, 10, 15, 25, 40];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  dataSummary,
  onClose,
  onUpdateSettings,
  onExportBackup,
  onImportBackup,
  onToast,
}) => {
  useModalKey(open, onClose);

  if (!open) return null;

  const dailyFocusGoal = settings.dailyFocusGoalMinutes ?? 90;
  const weeklyDistanceGoal = settings.weeklyDistanceGoalKm ?? 15;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] shadow-2xl border border-[#2A261F]/10 dark:border-white/10 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#2A261F]/8 dark:border-white/8">
          <h2 className="text-lg font-semibold font-display text-[#232824] dark:text-[#ECEFE9]">
            Pengaturan & Cadangan
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#666E67] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            aria-label="Tutup pengaturan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 pb-safe max-h-[82vh] overflow-y-auto">
          {/* Appearance */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#666E67] dark:text-[#99A39B]">
              Tampilan Tema
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`min-h-[44px] rounded-2xl border px-3 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  settings.theme === 'light'
                    ? 'bg-[#DFECE6] border-[#356857] text-[#163B2F]'
                    : 'bg-white dark:bg-[#141816] border-transparent text-[#666E67] dark:text-[#99A39B]'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>Terang</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`min-h-[44px] rounded-2xl border px-3 text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'bg-[#1E3E33] border-[#88CBB1] text-[#DCEFE6]'
                    : 'bg-white dark:bg-[#141816] border-transparent text-[#666E67] dark:text-[#99A39B]'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          {/* Pomodoro Preferences */}
          <div className="space-y-3 py-3 border-y border-[#2A261F]/8 dark:border-white/8">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {settings.soundEnabled ? (
                  <Volume2 className="w-5 h-5 text-[#356857] dark:text-[#88CBB1]" />
                ) : (
                  <VolumeX className="w-5 h-5 text-[#858D86]" />
                )}
                <div>
                  <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                    Bunyi Pengingat Pomodoro
                  </p>
                  <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                    Nada lembut saat sesi fokus atau istirahat berakhir
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, soundEnabled: !settings.soundEnabled })}
                className={`h-7 w-12 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                  settings.soundEnabled ? 'bg-[#356857]' : 'bg-[#D4CEC2] dark:bg-[#3A453F]'
                }`}
                aria-label="Aktifkan atau matikan bunyi timer"
              >
                <span
                  className={`block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 text-[#356857] dark:text-[#88CBB1]" />
                <div>
                  <p className="text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                    Lanjut Otomatis Sesi Berikutnya
                  </p>
                  <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
                    Langsung mulai istirahat atau fokus berikutnya
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    autoStartNextPhase: !settings.autoStartNextPhase,
                  })
                }
                className={`h-7 w-12 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer ${
                  settings.autoStartNextPhase ? 'bg-[#356857]' : 'bg-[#D4CEC2] dark:bg-[#3A453F]'
                }`}
                aria-label="Aktifkan atau matikan lanjut otomatis Pomodoro"
              >
                <span
                  className={`block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                    settings.autoStartNextPhase ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="pt-2 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#666E67] dark:text-[#99A39B]">
                <Target className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                <span>Target Fokus Harian</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {FOCUS_GOAL_PRESETS.map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, dailyFocusGoalMinutes: min })}
                    className={`min-h-[38px] rounded-xl text-xs font-mono font-semibold tabular-nums cursor-pointer ${
                      dailyFocusGoal === min
                        ? 'bg-[#356857] text-white'
                        : 'bg-white dark:bg-[#141816] text-[#555E57] dark:text-[#99A39B]'
                    }`}
                  >
                    {min}m
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[#666E67] dark:text-[#99A39B]">
                <Footprints className="w-3.5 h-3.5 text-[#356857] dark:text-[#88CBB1]" />
                <span>Target Olahraga Mingguan</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {WEEKLY_DISTANCE_PRESETS.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, weeklyDistanceGoalKm: km })}
                    className={`min-h-[38px] rounded-xl text-xs font-mono font-semibold tabular-nums cursor-pointer ${
                      weeklyDistanceGoal === km
                        ? 'bg-[#356857] text-white'
                        : 'bg-white dark:bg-[#141816] text-[#555E57] dark:text-[#99A39B]'
                    }`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Local Storage Summary & Backup Export/Import */}
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-semibold text-[#666E67] dark:text-[#99A39B]">
                Penyimpanan Lokal & Cadangan
              </h3>
              <p className="text-xs text-[#666E67] dark:text-[#99A39B] mt-0.5">
                Semua catatan, tugas, jadwal, dan olahraga tersimpan langsung di perangkat ini.
              </p>
            </div>

            <div className="grid grid-cols-5 gap-1.5 text-center rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/6 dark:border-white/6 p-2.5">
              {[
                { label: 'Catatan', count: dataSummary.notes },
                { label: 'Tugas', count: dataSummary.tasks },
                { label: 'Jadwal', count: dataSummary.schedule },
                { label: 'Fokus', count: dataSummary.sessions },
                { label: 'Olahraga', count: dataSummary.workouts },
              ].map((stat) => (
                <div key={stat.label}>
                  <p className="font-mono text-sm font-bold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                    {stat.count}
                  </p>
                  <p className="text-[10px] text-[#666E67] dark:text-[#99A39B]">{stat.label}</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="min-h-[44px] rounded-2xl bg-[#EBE6DB] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-[#E1DACB] dark:hover:bg-[#2E3832] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Ekspor JSON</span>
              </button>
              <label className="min-h-[44px] rounded-2xl bg-[#EBE6DB] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-xs font-medium inline-flex items-center justify-center gap-2 hover:bg-[#E1DACB] dark:hover:bg-[#2E3832] cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Impor JSON</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportBackup(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Install as App */}
          <div className="rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/6 dark:border-white/6 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#232824] dark:text-[#ECEFE9]">
              <Smartphone className="w-4 h-4 text-[#356857] dark:text-[#88CBB1]" />
              <span>Pasang di Layar Utama</span>
            </div>
            <p className="text-xs text-[#666E67] dark:text-[#99A39B] leading-relaxed">
              CatatKu mendukung mode aplikasi penuh (PWA) yang dapat dibuka cepat tanpa bilah browser dan tetap aktif saat offline.
            </p>
            <div className="pt-1">
              <PWAInstallButton onInstalledToast={onToast} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

