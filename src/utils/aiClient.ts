import type { Flashcard, NoteSummary, QuizQuestion } from '../types';

async function postJson<T>(
  url: string,
  body: Record<string, unknown>,
  timeoutMs = 45000
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Terjadi kendala pada server (${response.status}).`);
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Permintaan AI melebihi batas waktu. Periksa koneksi lalu coba lagi.');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function requestNoteSummary(title: string, content: string): Promise<NoteSummary> {
  return postJson<NoteSummary>('/api/ai/summarize', { title, content });
}

export function requestNoteQuiz(
  title: string,
  content: string,
  questionCount = 5
): Promise<{ questions: QuizQuestion[]; generatedAt: string }> {
  return postJson<{ questions: QuizQuestion[]; generatedAt: string }>('/api/ai/quiz', {
    title,
    content,
    questionCount,
  });
}

export function requestNoteFlashcards(
  title: string,
  content: string,
  cardCount = 6
): Promise<{ cards: Flashcard[] }> {
  return postJson<{ cards: Flashcard[] }>('/api/ai/flashcards', {
    title,
    content,
    cardCount,
  });
}

export function requestPhotoScan(
  imageBase64: string,
  mimeType: string
): Promise<{
  title: string;
  category: 'Kuliah' | 'Belajar' | 'Harian' | 'Ide';
  content: string;
  checklistSuggestions: string[];
}> {
  return postJson('/api/ai/scan-note', { imageBase64, mimeType });
}

export function requestAudioTranscription(
  audioBase64: string,
  mimeType: string,
  tidy: boolean
): Promise<{
  rawTranscript: string;
  cleanedText: string;
  suggestedTitle: string;
}> {
  return postJson('/api/ai/transcribe', { audioBase64, mimeType, tidy });
}

export async function compressImageToBase64(file: File, maxDimension = 1600): Promise<{ base64: string; mimeType: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dibaca.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses kanvas gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        const base64 = dataUrl.split(',')[1] || '';
        resolve({ base64, mimeType: 'image/jpeg', previewUrl: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca rekaman audio.'));
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.readAsDataURL(blob);
  });
}
