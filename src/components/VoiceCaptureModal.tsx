import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Upload, Sparkles, X, Check, Loader2, RotateCcw, AlertCircle } from 'lucide-react';
import { blobToBase64, requestAudioTranscription } from '../utils/aiClient';
import { formatTimerSeconds } from '../utils/formatters';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useModalKey } from '../hooks/useModalKey';

interface VoiceCaptureModalProps {
  open: boolean;
  hasActiveNote: boolean;
  onClose: () => void;
  onInsertText: (text: string, suggestedTitle?: string, createNew?: boolean) => void;
}

const AUDIO_EXT_TO_MIME: Record<string, string> = {
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.webm': 'audio/webm',
  '.aac': 'audio/aac',
  '.flac': 'audio/flac',
};

function inferAudioMimeFromName(fileName: string): string {
  const lower = fileName.toLowerCase();
  for (const [ext, mime] of Object.entries(AUDIO_EXT_TO_MIME)) {
    if (lower.endsWith(ext)) return mime;
  }
  return '';
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const VoiceCaptureModal: React.FC<VoiceCaptureModalProps> = ({
  open,
  hasActiveNote,
  onClose,
  onInsertText,
}) => {
  const isOnline = useOnlineStatus();
  useModalKey(open, onClose);
  const [mode, setMode] = useState<'dictate' | 'record'>('dictate');

  // Live dictation state
  const [isDictating, setIsDictating] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [suggestedTitle, setSuggestedTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Audio recording + AI transcription state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [tidyWithAI, setTidyWithAI] = useState(true);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    );

  useEffect(() => {
    if (!open) {
      stopDictation();
      stopRecordingCleanup();
    }
    return () => {
      stopDictation();
      stopRecordingCleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const stopDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsDictating(false);
    setInterimText('');
  };

  const stopRecordingCleanup = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
  };

  const startDictation = () => {
    setErrorMsg(null);
    if (!speechSupported) {
      setErrorMsg(
        'Browser ini belum mendukung dikte langsung. Gunakan tab Rekam & Transkrip AI untuk mengubah suara menjadi teks.'
      );
      setMode('record');
      return;
    }

    const Win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = Win.SpeechRecognition || Win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      const rec = new SpeechRec();
      rec.lang = 'id-ID';
      rec.continuous = true;
      rec.interimResults = true;

      rec.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalChunk += `${text.trim()} `;
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk) {
          setTranscript((prev) => (prev ? `${prev.trim()} ${finalChunk.trim()}` : finalChunk.trim()));
        }
        setInterimText(interimChunk);
      };

      rec.onerror = (event: { error: string }) => {
        if (event.error === 'not-allowed') {
          setErrorMsg('Izin mikrofon ditolak. Aktifkan izin mikrofon pada browser Anda lalu coba lagi.');
        } else if (event.error === 'no-speech') {
          setErrorMsg('Belum ada suara terdengar. Coba berbicara lebih dekat ke mikrofon.');
        } else {
          setErrorMsg(`Dikte suara berhenti (${event.error}). Anda bisa lanjutkan atau gunakan mode Rekam AI.`);
        }
        setIsDictating(false);
      };

      rec.onend = () => {
        setIsDictating(false);
        setInterimText('');
      };

      recognitionRef.current = rec;
      rec.start();
      setIsDictating(true);
    } catch {
      setErrorMsg('Gagal memulai dikte suara. Pastikan mikrofon tersedia.');
    }
  };

  const startAudioRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Perangkat ini tidak mendukung perekaman audio browser. Anda dapat mengunggah berkas audio.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setErrorMsg('Akses mikrofon tidak diizinkan. Periksa pengaturan izin mikrofon perangkat Anda.');
    }
  };

  const stopAudioRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setAudioBlob(file);
    setAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleTranscribeAI = async () => {
    if (!audioBlob) return;
    if (!isOnline) {
      setErrorMsg('Transkrip rekaman AI membutuhkan koneksi internet. Gunakan Dikte Langsung atau coba saat online.');
      return;
    }

    setIsTranscribing(true);
    setErrorMsg(null);
    try {
      const base64 = await blobToBase64(audioBlob);
      const guessedMime =
        audioBlob.type ||
        (audioBlob instanceof File ? inferAudioMimeFromName(audioBlob.name) : '') ||
        'audio/webm';
      const res = await requestAudioTranscription(base64, guessedMime, tidyWithAI);
      setTranscript((prev) => (prev ? `${prev}\n\n${res.cleanedText}` : res.cleanedText));
      if (res.suggestedTitle) setSuggestedTitle(res.suggestedTitle);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mentranskrip audio.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleReset = () => {
    stopDictation();
    stopRecordingCleanup();
    setTranscript('');
    setInterimText('');
    setSuggestedTitle('');
    setAudioBlob(null);
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setRecordSeconds(0);
    setErrorMsg(null);
  };

  const combinedText = `${transcript}${interimText ? ` ${interimText}` : ''}`.trim();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Suara ke Teks"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#FAF8F4] dark:bg-[#1B221F] shadow-2xl border border-[#2A261F]/10 dark:border-white/10 overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-[#D4CEC2] dark:bg-[#3A453F] rounded-full mx-auto mt-3 shrink-0" />

        <div className="flex items-center justify-between gap-4 px-5 pt-4 pb-3 border-b border-[#EAE5DA] dark:border-white/8">
          <div>
            <h2 className="text-lg font-semibold text-[#232824] dark:text-[#ECEFE9]">
              Suara ke Teks
            </h2>
            <p className="text-xs text-[#666E67] dark:text-[#99A39B]">
              Dikte langsung Bahasa Indonesia atau transkrip rekaman AI
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#666E67] hover:bg-[#F1EDE4] dark:text-[#99A39B] dark:hover:bg-[#252D28] cursor-pointer"
            aria-label="Tutup jendela suara"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 overflow-y-auto space-y-4 pb-5">
          {/* Mode Segmented Control */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28]">
            <button
              type="button"
              onClick={() => {
                stopRecordingCleanup();
                setMode('dictate');
                setErrorMsg(null);
              }}
              className={`min-h-[42px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'dictate'
                  ? 'bg-white dark:bg-[#141816] text-[#232824] dark:text-[#ECEFE9] shadow-xs'
                  : 'text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
              }`}
            >
              Dikte Langsung
            </button>
            <button
              type="button"
              onClick={() => {
                stopDictation();
                setMode('record');
                setErrorMsg(null);
              }}
              className={`min-h-[42px] rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'record'
                  ? 'bg-white dark:bg-[#141816] text-[#232824] dark:text-[#ECEFE9] shadow-xs'
                  : 'text-[#666E67] dark:text-[#99A39B] hover:text-[#232824] dark:hover:text-white'
              }`}
            >
              Rekam & Transkrip AI
            </button>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[#FCECEB] dark:bg-[#381E1E] text-[#8E2A2A] dark:text-[#F5B4B4] px-4 py-3 text-xs leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {mode === 'dictate' ? (
            <div className="flex flex-col items-center justify-center rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 py-6 px-4 text-center">
              <button
                type="button"
                onClick={isDictating ? stopDictation : startDictation}
                className={`h-16 w-16 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                  isDictating
                    ? 'bg-[#B04437] text-white shadow-lg shadow-[#B04437]/25'
                    : 'bg-[#356857] text-white shadow-md hover:bg-[#295345]'
                }`}
                aria-label={isDictating ? 'Hentikan dikte' : 'Mulai dikte suara'}
              >
                {isDictating ? <Square className="w-6 h-6 fill-current" /> : <Mic className="w-7 h-7" />}
              </button>
              <p className="mt-3 text-sm font-medium text-[#232824] dark:text-[#ECEFE9]">
                {isDictating ? 'Mendengarkan suara Anda (Bahasa Indonesia)...' : 'Ketuk mikrofon untuk mulai mendikte'}
              </p>
              <p className="mt-1 text-xs text-[#666E67] dark:text-[#99A39B]">
                Ucapan akan langsung berubah menjadi teks di kotak bawah
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/8 dark:border-white/8 p-4 space-y-4">
              <div className="flex flex-col items-center text-center py-2">
                <button
                  type="button"
                  onClick={isRecording ? stopAudioRecording : startAudioRecording}
                  className={`h-16 w-16 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                    isRecording
                      ? 'bg-[#B04437] text-white shadow-lg shadow-[#B04437]/25'
                      : 'bg-[#356857] text-white shadow-md hover:bg-[#295345]'
                  }`}
                  aria-label={isRecording ? 'Hentikan rekaman' : 'Mulai rekam suara'}
                >
                  {isRecording ? <Square className="w-6 h-6 fill-current" /> : <Mic className="w-7 h-7" />}
                </button>
                <div className="mt-3 flex items-center gap-2">
                  <span className="font-mono text-base font-semibold tabular-nums text-[#232824] dark:text-[#ECEFE9]">
                    {formatTimerSeconds(recordSeconds)}
                  </span>
                  <span className="text-xs text-[#666E67] dark:text-[#99A39B]">
                    {isRecording ? 'Sedang merekam...' : audioBlob ? 'Rekaman siap ditranskrip' : 'Siap merekam'}
                  </span>
                </div>

                <label className="mt-3 inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-xl bg-white dark:bg-[#1E2421] border border-[#E6E0D4] dark:border-white/10 text-xs font-medium text-[#37413B] dark:text-[#D5DED8] hover:bg-[#F1EDE4] dark:hover:bg-[#252D28] cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Atau unggah file audio (.mp3, .wav, .m4a)</span>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {audioUrl && (
                <div className="space-y-3 pt-2 border-t border-[#EAE5DA] dark:border-white/8">
                  <audio controls src={audioUrl} className="w-full h-10" />
                  <label className="flex items-center gap-2.5 text-xs text-[#4A534D] dark:text-[#C5CFC8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tidyWithAI}
                      onChange={(e) => setTidyWithAI(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#356857]"
                    />
                    <span>Rapikan tanda baca dan susun otomatis menjadi paragraf catatan</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleTranscribeAI}
                    disabled={isTranscribing || isRecording}
                    className="w-full min-h-[44px] rounded-2xl bg-[#356857] text-white text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#295345] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    {isTranscribing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Mentranskrip rekaman dengan AI...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Transkrip Audio Sekarang</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Editable Transcript Preview */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="voice-transcript-box" className="text-xs font-medium text-[#666E67] dark:text-[#99A39B]">
                Hasil Teks (dapat disunting sebelum disimpan)
              </label>
              {combinedText && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs text-[#666E67] hover:text-[#232824] dark:text-[#99A39B] dark:hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ulangi</span>
                </button>
              )}
            </div>
            <textarea
              id="voice-transcript-box"
              rows={5}
              value={combinedText}
              onChange={(e) => {
                setTranscript(e.target.value);
                setInterimText('');
              }}
              placeholder="Hasil dikte atau transkrip suara akan muncul di sini..."
              className="w-full rounded-2xl bg-white dark:bg-[#141816] border border-[#2A261F]/10 dark:border-white/10 p-3.5 text-sm text-[#232824] dark:text-[#ECEFE9] placeholder:text-[#858D86] focus:outline-none focus:ring-2 focus:ring-[#356857] dark:focus:ring-[#88CBB1] resize-none leading-relaxed"
            />
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#2A261F]/8 dark:border-white/8 bg-[#FAF8F4] dark:bg-[#1B221F] flex flex-wrap items-center justify-end gap-2.5 pb-safe">
          {hasActiveNote && (
            <button
              type="button"
              disabled={!combinedText}
              onClick={() => {
                onInsertText(combinedText, suggestedTitle, false);
                handleReset();
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-2xl bg-[#F1EDE4] dark:bg-[#252D28] text-[#232824] dark:text-[#ECEFE9] text-sm font-medium hover:bg-[#E6E0D3] dark:hover:bg-[#2F3A34] disabled:opacity-45 transition-colors cursor-pointer"
            >
              Sisipkan ke Catatan Aktif
            </button>
          )}
          <button
            type="button"
            disabled={!combinedText}
            onClick={() => {
              onInsertText(combinedText, suggestedTitle || 'Catatan Suara', true);
              handleReset();
              onClose();
            }}
            className="min-h-[44px] px-5 rounded-2xl bg-[#356857] text-white text-sm font-medium inline-flex items-center gap-2 hover:bg-[#295345] disabled:opacity-45 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Simpan Catatan Baru</span>
          </button>
        </div>
      </div>
    </div>
  );
};
