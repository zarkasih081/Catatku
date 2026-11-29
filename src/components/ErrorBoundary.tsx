import React from 'react';
import { toLocalISODate } from '../utils/formatters';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  confirmReset: boolean;
  backupMessage: string | null;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      confirmReset: false,
      backupMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Aplikasi mengalami kendala tak terduga.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[CatatKu ErrorBoundary]', error, info.componentStack);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleExportEmergencyBackup = () => {
    try {
      const storage: Record<string, unknown> = {};
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith('catatku_')) continue;
        const raw = localStorage.getItem(key);
        if (raw === null) continue;
        try {
          storage[key] = JSON.parse(raw);
        } catch {
          storage[key] = raw;
        }
      }

      const payload = {
        app: 'CatatKu',
        exportedAt: new Date().toISOString(),
        notes: Array.isArray(storage['catatku_notes_v1']) ? storage['catatku_notes_v1'] : undefined,
        tasks: Array.isArray(storage['catatku_tasks_v1']) ? storage['catatku_tasks_v1'] : undefined,
        schedule: Array.isArray(storage['catatku_schedule_v1'])
          ? storage['catatku_schedule_v1']
          : undefined,
        sessions: Array.isArray(storage['catatku_sessions_v1'])
          ? storage['catatku_sessions_v1']
          : undefined,
        workouts: Array.isArray(storage['catatku_workouts_v1'])
          ? storage['catatku_workouts_v1']
          : undefined,
        settings:
          storage['catatku_settings_v1'] && typeof storage['catatku_settings_v1'] === 'object'
            ? storage['catatku_settings_v1']
            : undefined,
        rawStorage: storage,
      };

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = toLocalISODate();
      a.href = url;
      a.download = `catatku-cadangan-darurat-${today}.json`;
      a.click();
      URL.revokeObjectURL(url);

      this.setState({ backupMessage: 'Cadangan data berhasil diunduh ke perangkat Anda.' });
    } catch {
      this.setState({ backupMessage: 'Gagal mengekspor cadangan data lokal.' });
    }
  };

  handleConfirmReset = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('catatku_')) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch {
      // Proceed with reload even if localStorage cannot be modified
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#141816] text-[#232824] dark:text-[#ECEFE9] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#1B221F] border border-[#2A261F]/10 dark:border-white/10 p-6 shadow-xl space-y-4">
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold font-display text-[#232824] dark:text-[#ECEFE9]">
              Terjadi kesalahan pada CatatKu
            </h1>
            <p className="text-sm text-[#666E67] dark:text-[#99A39B] leading-relaxed">
              Aplikasi mengalami kendala saat memuat tampilan. Anda dapat memuat ulang halaman atau mengunduh cadangan data lokal terlebih dahulu.
            </p>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] px-3.5 py-2.5 text-xs font-mono text-[#464F49] dark:text-[#B4C0B8] break-words">
              {this.state.errorMessage}
            </div>
          )}

          {this.state.backupMessage && (
            <p className="text-xs font-medium text-[#356857] dark:text-[#88CBB1]">
              {this.state.backupMessage}
            </p>
          )}

          <div className="flex flex-col gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[44px] rounded-2xl bg-[#356857] hover:bg-[#295345] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Muat Ulang
            </button>

            <button
              type="button"
              onClick={this.handleExportEmergencyBackup}
              className="w-full min-h-[44px] rounded-2xl bg-[#DFECE6] dark:bg-[#1E3E33] text-[#163B2F] dark:text-[#DCEFE6] text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Unduh Cadangan Data
            </button>

            {!this.state.confirmReset ? (
              <button
                type="button"
                onClick={() => this.setState({ confirmReset: true })}
                className="w-full min-h-[44px] rounded-2xl border border-[#B04437]/30 text-[#B04437] dark:text-[#F09E93] text-sm font-semibold hover:bg-[#B04437]/8 transition-colors cursor-pointer"
              >
                Reset Data
              </button>
            ) : (
              <div className="rounded-2xl bg-[#FBECE9] dark:bg-[#3A201E] border border-[#B04437]/25 p-3.5 space-y-2.5">
                <p className="text-xs text-[#7D1E17] dark:text-[#F8C2BE] leading-relaxed">
                  Yakin ingin menghapus seluruh data lokal CatatKu? Pastikan Anda sudah mengunduh cadangan terlebih dahulu.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => this.setState({ confirmReset: false })}
                    className="min-h-[40px] rounded-xl bg-white dark:bg-[#1B221F] text-[#353D37] dark:text-[#D5DED8] text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={this.handleConfirmReset}
                    className="min-h-[40px] rounded-xl bg-[#B04437] hover:bg-[#95382D] text-white text-xs font-semibold cursor-pointer"
                  >
                    Ya, Reset Data
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
}
