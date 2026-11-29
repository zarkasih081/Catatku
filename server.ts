import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY belum dikonfigurasi pada server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'Layanan AI belum aktif karena kunci API belum diatur di Settings > Secrets.',
    };
  }
  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Batas permintaan AI sementara tercapai. Silakan tunggu beberapa saat lalu coba lagi.',
    };
  }
  if (rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'Kunci API Gemini tidak valid atau ditolak. Periksa kembali kunci di Settings > Secrets.',
    };
  }
  console.error('[AI API Error]', err);
  return {
    status: 500,
    message: 'Gagal memproses permintaan AI. Silakan coba lagi.',
  };
}

const AUDIO_MIME_ALIASES: Record<string, string> = {
  'audio/x-m4a': 'audio/mp4',
  'audio/m4a': 'audio/mp4',
  'audio/x-mp4': 'audio/mp4',
  'audio/mp3': 'audio/mpeg',
  'audio/x-mp3': 'audio/mpeg',
  'audio/mpeg3': 'audio/mpeg',
  'audio/x-wav': 'audio/wav',
  'audio/wave': 'audio/wav',
  'audio/vnd.wave': 'audio/wav',
  'audio/x-aac': 'audio/aac',
  'audio/x-flac': 'audio/flac',
  'video/webm': 'audio/webm',
};

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/ogg',
  'audio/aac',
  'audio/flac',
  'audio/aiff',
]);

function validateNoteTextInput(
  title: unknown,
  content: unknown,
  minContentLength: number,
  actionLabel: string
): { error?: string; title?: string; text?: string } {
  if (typeof title !== 'string' || typeof content !== 'string') {
    return { error: 'Judul dan isi catatan harus berupa teks.' };
  }
  if (title.length > 200) {
    return { error: 'Judul catatan terlalu panjang (maksimal 200 karakter).' };
  }
  if (content.length > 20000) {
    return { error: 'Isi catatan terlalu panjang (maksimal 20.000 karakter).' };
  }
  const text = content.trim();
  if (text.length < minContentLength) {
    return {
      error: `Isi catatan terlalu singkat untuk ${actionLabel} (minimal ${minContentLength} karakter).`,
    };
  }
  return { title, text };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );
  app.use(express.json({ limit: '8mb' }));

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({
        error: 'Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.',
      });
    },
  });

  const geocodeLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({
        error: 'Terlalu banyak permintaan. Silakan tunggu sebentar lalu coba lagi.',
      });
    },
  });

  app.use('/api/ai', aiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Google Maps browser API key config (only exposes browser-scoped VITE_GOOGLE_MAPS_API_KEY)
  app.get('/api/maps/config', (_req: Request, res: Response) => {
    const apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || '';
    res.json({ apiKey });
  });

  // Server-side Reverse Geocoding proxy (strictly uses server-only GOOGLE_MAPS_API_KEY)
  app.get('/api/maps/reverse-geocode', geocodeLimiter, async (req: Request, res: Response) => {
    try {
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        res.status(400).json({ error: 'Koordinat lokasi tidak valid.' });
        return;
      }

      const apiKey =
        process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '';
      if (!apiKey) {
        res.status(503).json({
          error: 'Kunci Google Maps Platform belum tersedia di server.',
        });
        return;
      }

      // Primary: Modern Geocoding API v4 REST endpoint
      // Doc: https://developers.google.com/maps/documentation/geocoding/overview?utm_campaign=gmp_mcp_codeassist_v1_aistudio
      const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      v4Url.searchParams.append('location.latitude', String(lat));
      v4Url.searchParams.append('location.longitude', String(lng));
      v4Url.searchParams.append('languageCode', 'id');
      v4Url.searchParams.append('regionCode', 'ID');

      const v4Res = await fetch(v4Url.toString(), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'results.placeId,results.formattedAddress,results.addressComponents,results.types',
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
      });

      if (v4Res.status === 429) {
        res.status(429).json({
          error: 'Batas kuota Google Maps Platform tercapai.',
          status: 'RESOURCE_EXHAUSTED',
        });
        return;
      }

      if (v4Res.ok) {
        const v4Data = (await v4Res.json()) as {
          results?: Array<{
            formattedAddress?: string;
            addressComponents?: Array<{
              longText?: string;
              shortText?: string;
              types?: string[];
            }>;
          }>;
        };
        const first = v4Data.results?.[0];
        if (first) {
          const components = first.addressComponents || [];
          const findComp = (typeName: string) =>
            components.find((c) => c.types?.includes(typeName))?.longText || '';
          const route = findComp('route');
          const sublocality =
            findComp('sublocality_level_1') ||
            findComp('sublocality') ||
            findComp('administrative_area_level_4') ||
            findComp('neighborhood');
          const locality =
            findComp('locality') ||
            findComp('administrative_area_level_2') ||
            findComp('administrative_area_level_1');

          const formattedAddress = first.formattedAddress || '';
          const fallbackStreet = formattedAddress.split(',')[0]?.trim() || '';
          const streetName = route || fallbackStreet || 'Jalan Tanpa Nama';
          const areaName = [sublocality, locality].filter(Boolean).join(', ');

          res.json({
            streetName,
            areaName,
            formattedAddress,
          });
          return;
        }
      } else {
        const errBody = await v4Res.text().catch(() => '');
        if (errBody.includes('RESOURCE_EXHAUSTED') || errBody.includes('OVER_QUERY_LIMIT')) {
          res.status(429).json({
            error: 'Batas kuota Google Maps Platform tercapai.',
            status: 'RESOURCE_EXHAUSTED',
          });
          return;
        }
      }

      // Fallback: Standard Geocoding REST API (server-side proxy)
      const restUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      restUrl.searchParams.append('latlng', `${lat},${lng}`);
      restUrl.searchParams.append('language', 'id');
      restUrl.searchParams.append('region', 'id');
      restUrl.searchParams.append('key', apiKey);

      const restRes = await fetch(restUrl.toString(), {
        headers: {
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
      });

      if (restRes.status === 429) {
        res.status(429).json({
          error: 'Batas kuota Google Maps Platform tercapai.',
          status: 'RESOURCE_EXHAUSTED',
        });
        return;
      }

      const restData = (await restRes.json()) as {
        status?: string;
        results?: Array<{
          formatted_address?: string;
          address_components?: Array<{
            long_name?: string;
            short_name?: string;
            types?: string[];
          }>;
        }>;
      };

      if (restData.status === 'OVER_QUERY_LIMIT' || restData.status === 'OVER_DAILY_LIMIT') {
        res.status(429).json({
          error: 'Batas kuota Google Maps Platform tercapai.',
          status: 'RESOURCE_EXHAUSTED',
        });
        return;
      }

      const firstRest = restData.results?.[0];
      if (!firstRest) {
        res.json({
          streetName: 'Lokasi tidak memiliki nama jalan terdaftar',
          areaName: '',
          formattedAddress: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        });
        return;
      }

      const comps = firstRest.address_components || [];
      const findRestComp = (typeName: string) =>
        comps.find((c) => c.types?.includes(typeName))?.long_name || '';
      const route = findRestComp('route');
      const sublocality =
        findRestComp('sublocality_level_1') ||
        findRestComp('sublocality') ||
        findRestComp('administrative_area_level_4') ||
        findRestComp('neighborhood');
      const locality =
        findRestComp('locality') ||
        findRestComp('administrative_area_level_2') ||
        findRestComp('administrative_area_level_1');

      const formattedAddress = firstRest.formatted_address || '';
      const fallbackStreet = formattedAddress.split(',')[0]?.trim() || '';

      res.json({
        streetName: route || fallbackStreet || 'Jalan Tanpa Nama',
        areaName: [sublocality, locality].filter(Boolean).join(', '),
        formattedAddress,
      });
    } catch {
      res.status(500).json({ error: 'Gagal membaca nama jalan dari server.' });
    }
  });

  // 1. Ringkasan Catatan AI
  app.post('/api/ai/summarize', async (req: Request, res: Response) => {
    try {
      const { title, content } = req.body as { title?: unknown; content?: unknown };
      const validated = validateNoteTextInput(title, content, 20, 'diringkas');
      if (validated.error) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const safeTitle = validated.title || 'Tanpa Judul';
      const text = validated.text!;

      const ai = getAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Judul Catatan: ${safeTitle}\n\nIsi Catatan:\n${text}`,
        config: {
          systemInstruction:
            'Anda adalah asisten belajar cerdas berbahasa Indonesia. Buat ringkasan catatan yang jelas, akurat, dan mudah dipelajari dalam Bahasa Indonesia. Sertakan intisari singkat (2-3 kalimat), 3-6 poin penting yang padat, dan 2-5 istilah kunci beserta definisinya dari materi catatan.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: {
                type: Type.STRING,
                description: 'Ringkasan singkat 2-3 kalimat mengenai inti catatan.',
              },
              keyPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Daftar 3 hingga 6 poin utama dari catatan.',
              },
              glossary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
                description: 'Daftar istilah penting dan penjelasannya.',
              },
            },
            required: ['overview', 'keyPoints', 'glossary'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({
        overview: parsed.overview || '',
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        glossary: Array.isArray(parsed.glossary) ? parsed.glossary : [],
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Kuis Belajar AI
  app.post('/api/ai/quiz', async (req: Request, res: Response) => {
    try {
      const { title, content, questionCount } = req.body as {
        title?: unknown;
        content?: unknown;
        questionCount?: unknown;
      };
      const validated = validateNoteTextInput(title, content, 30, 'dibuat kuis');
      if (validated.error) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const safeTitle = validated.title || 'Tanpa Judul';
      const text = validated.text!;

      const count = Math.min(Math.max(Number(questionCount) || 5, 3), 8);
      const ai = getAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Buatkan tepat ${count} soal kuis pilihan ganda dalam Bahasa Indonesia berdasarkan catatan berikut.\n\nJudul: ${safeTitle}\nIsi:\n${text}`,
        config: {
          systemInstruction:
            'Anda adalah tutor belajar Bahasa Indonesia. Buat soal pilihan ganda yang menguji pemahaman konsep (bukan sekadar hafalan kata), dengan tepat 4 pilihan jawaban per soal, indeks jawaban benar (0 sampai 3), dan penjelasan singkat mengapa jawaban tersebut benar.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
            },
            required: ['questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const questions = Array.isArray(parsed.questions)
        ? parsed.questions.map(
            (
              q: {
                question: string;
                options: string[];
                correctIndex: number;
                explanation: string;
              },
              idx: number
            ) => ({
              id: `q-${Date.now()}-${idx}`,
              question: q.question,
              options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
              correctIndex:
                typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex < 4
                  ? q.correctIndex
                  : 0,
              explanation: q.explanation || '',
            })
          )
        : [];

      res.json({
        questions,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Scan Foto Catatan (Papan Tulis / Buku)
  app.post('/api/ai/scan-note', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };
      if (!imageBase64 || !mimeType) {
        res.status(400).json({ error: 'Berkas foto tidak ditemukan. Silakan ambil atau pilih foto terlebih dahulu.' });
        return;
      }

      const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
      const safeMime = allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';

      const ai = getAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: safeMime,
                data: imageBase64,
              },
            },
            {
              text: 'Baca seluruh teks, poin, diagram singkat, atau rumus dari foto papan tulis, buku tulis, atau halaman buku ini. Susun ulang menjadi catatan belajar yang rapi dan terstruktur dalam Bahasa Indonesia. Jika ada daftar tugas atau hal yang perlu dipelajari ulang, sertakan pada checklistSuggestions.',
            },
          ],
        },
        config: {
          systemInstruction:
            'Anda adalah pemindai catatan belajar cerdas. Ekstrak seluruh tulisan dari gambar dengan akurat tanpa mengarang fakta di luar gambar. Format isi catatan dengan paragraf dan poin bernomor/bullet yang bersih dalam Bahasa Indonesia. Pilih kategori yang paling sesuai di antara: Kuliah, Belajar, Harian, Ide.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Saran judul singkat dan jelas untuk catatan.' },
              category: {
                type: Type.STRING,
                description: 'Salah satu dari: Kuliah, Belajar, Harian, Ide.',
              },
              content: {
                type: Type.STRING,
                description: 'Hasil ekstraksi teks catatan yang rapi dan mudah dibaca.',
              },
              checklistSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Opsional: 0 sampai 3 saran ceklis tindak lanjut belajar.',
              },
            },
            required: ['title', 'category', 'content', 'checklistSuggestions'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const validCategories = ['Kuliah', 'Belajar', 'Harian', 'Ide'];
      const category = validCategories.includes(parsed.category) ? parsed.category : 'Belajar';

      res.json({
        title: parsed.title || 'Hasil Scan Catatan',
        category,
        content: parsed.content || '',
        checklistSuggestions: Array.isArray(parsed.checklistSuggestions) ? parsed.checklistSuggestions : [],
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Transkrip Rekaman Suara AI (gemini-3.5-transcribe + perapian opsional)
  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType, tidy } = req.body as {
        audioBase64?: unknown;
        mimeType?: unknown;
        tidy?: unknown;
      };
      if (typeof audioBase64 !== 'string' || !audioBase64) {
        res.status(400).json({ error: 'Rekaman audio kosong. Silakan rekam suara terlebih dahulu.' });
        return;
      }

      const rawMime =
        typeof mimeType === 'string' ? mimeType.split(';')[0].trim().toLowerCase() : '';
      const cleanMime = AUDIO_MIME_ALIASES[rawMime] || rawMime;
      if (!ALLOWED_AUDIO_MIMES.has(cleanMime)) {
        res.status(400).json({ error: 'Format audio tidak didukung.' });
        return;
      }

      const ai = getAIClient();

      const transcribeResponse = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: 'Transkripsikan rekaman audio ini secara akurat dalam Bahasa Indonesia dengan tanda baca yang baik.',
            },
          ],
        },
      });

      const rawTranscript = (transcribeResponse.text || '').trim();
      if (!rawTranscript) {
        res.status(422).json({
          error: 'Tidak ada suara ucapan yang terdeteksi pada rekaman. Coba rekam lebih dekat ke mikrofon.',
        });
        return;
      }

      if (!tidy) {
        res.json({
          rawTranscript,
          cleanedText: rawTranscript,
          suggestedTitle: '',
        });
        return;
      }

      const tidyResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Rapikan transkrip suara berikut menjadi catatan yang terstruktur dan mudah dibaca dalam Bahasa Indonesia tanpa menghilangkan maknanya:\n\n${rawTranscript}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: { type: Type.STRING },
              cleanedText: { type: Type.STRING },
            },
            required: ['suggestedTitle', 'cleanedText'],
          },
        },
      });

      const parsed = JSON.parse((tidyResponse.text || '{}').trim());
      res.json({
        rawTranscript,
        cleanedText: parsed.cleanedText || rawTranscript,
        suggestedTitle: parsed.suggestedTitle || '',
      });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Generator Flashcard Hafalan AI
  app.post('/api/ai/flashcards', async (req: Request, res: Response) => {
    try {
      const { title, content, cardCount } = req.body as {
        title?: unknown;
        content?: unknown;
        cardCount?: unknown;
      };
      const validated = validateNoteTextInput(title, content, 25, 'dibuat flashcard');
      if (validated.error) {
        res.status(400).json({ error: validated.error });
        return;
      }
      const safeTitle = validated.title || 'Tanpa Judul';
      const text = validated.text!;

      const count = Math.min(Math.max(Number(cardCount) || 6, 3), 12);
      const ai = getAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Buatkan tepat ${count} kartu flashcard hafalan (depan berupa pertanyaan/istilah singkat, belakang berupa jawaban padat dan jelas, serta petunjuk singkat opsional) dalam Bahasa Indonesia dari catatan berikut.\n\nJudul: ${safeTitle}\nIsi:\n${text}`,
        config: {
          systemInstruction:
            'Anda adalah tutor hafalan spaced repetition berbahasa Indonesia. Buat kartu flashcard yang ringkas, fokus pada satu konsep per kartu, sehingga cepat dihafal siswa/mahasiswa.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING, description: 'Sisi depan kartu: pertanyaan singkat atau istilah.' },
                    back: { type: Type.STRING, description: 'Sisi belakang kartu: jawaban atau definisi padat.' },
                    hint: { type: Type.STRING, description: 'Petunjuk singkat untuk membantu mengingat.' },
                  },
                  required: ['front', 'back', 'hint'],
                },
              },
            },
            required: ['cards'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const cards = Array.isArray(parsed.cards)
        ? parsed.cards.map(
            (c: { front: string; back: string; hint?: string }, idx: number) => ({
              id: `fc-${Date.now()}-${idx}`,
              front: c.front || '',
              back: c.back || '',
              hint: c.hint || '',
              mastery: 'baru',
              reviewCount: 0,
            })
          )
        : [];

      res.json({ cards });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}

export function injectQuery(url) {
  return url;
}

export class ErrorOverlay {}
`);
    });

    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CatatKu server aktif di http://0.0.0.0:${PORT}`);
  });
}

startServer();
