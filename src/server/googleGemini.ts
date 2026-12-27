import fs from 'node:fs';
import path from 'node:path';

const PREFERRED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
] as const;

function parseEnvFile(filePath: string): string | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      if (key !== 'GOOGLE_AI_API_KEY' && key !== 'GEMINI_API_KEY') continue;
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1).trim();
      }
      if (val) return val;
    }
    return null;
  } catch {
    return null;
  }
}

export function getGoogleApiKey(): string | null {
  const fromEnv = (process.env.GOOGLE_AI_API_KEY ?? process.env.GEMINI_API_KEY ?? '').trim();
  if (fromEnv) return fromEnv;

  // Read .env.local / .env lazily so Metro doesn't require a restart after adding the key
  const cwd = process.cwd();
  return (
    parseEnvFile(path.join(cwd, '.env.local')) ??
    parseEnvFile(path.join(cwd, '.env')) ??
    null
  );
}

function buildEndpointUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
}

function normalizeAudioMime(rawMime: string): string {
  const m = rawMime.toLowerCase().split(';')[0].trim();
  if (m === 'audio/m4a' || m === 'audio/x-m4a' || m === 'audio/aac') return 'audio/mp4';
  if (m === 'audio/wave' || m === 'audio/x-wav') return 'audio/wav';
  if (m === 'audio/3gpp') return 'audio/mp4';
  if (
    ['audio/mp4', 'audio/wav', 'audio/webm', 'audio/mpeg', 'audio/mp3', 'audio/ogg'].includes(m)
  ) {
    return m;
  }
  return 'audio/mp4';
}

interface GeminiResponse {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
  }[];
  error?: { message?: string; code?: number; status?: string };
}

async function callGoogleMultimodal(
  dataBuffer: Buffer,
  mimeType: string,
  prompt: string
): Promise<{ text: string; model: string }> {
  const apiKey = getGoogleApiKey();
  if (!apiKey) {
    throw new Error('GOOGLE_AI_API_KEY belum dikonfigurasi di .env.local');
  }

  const base64Data = dataBuffer.toString('base64');
  let lastError = 'Google API tidak merespons.';

  for (const model of PREFERRED_MODELS) {
    const endpoint = buildEndpointUrl(model);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: base64Data,
                  },
                },
                { text: prompt },
              ],
            },
          ],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 512,
          },
        }),
        signal: controller.signal,
      });

      const json = (await res.json().catch(() => ({}))) as GeminiResponse;

      if (!res.ok) {
        lastError = `Google API (${model}) HTTP ${res.status}: ${json.error?.message ?? json.error?.status ?? 'Request failed'}`;
        // Retry next model only if model is not found / unavailable
        if (res.status === 404) {
          continue;
        }
        throw new Error(lastError);
      }

      const text = (
        json.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join(' ') ?? ''
      )
        .replace(/^["'`]+|["'`]+$/g, '')
        .trim();

      return { text, model };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (lastError.includes('HTTP 401') || lastError.includes('HTTP 403')) {
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(lastError);
}

export async function transcribeAudioWithGoogle(
  audioBuffer: Buffer,
  rawMimeType: string
): Promise<{ text: string; model: string }> {
  const mimeType = normalizeAudioMime(rawMimeType);
  const prompt =
    'Transkripsikan rekaman suara belanja pasar ini ke Bahasa Indonesia yang jelas dan rapi. ' +
    'Pertahankan nama bahan makanan, jumlah/satuan (kg, kilo, liter, ekor, pak), harga dalam rupiah, ' +
    'dan nama pasar Surabaya bila disebut. Jawab HANYA teks transkripsinya saja tanpa penjelasan atau tanda kutip. ' +
    'Jika tidak ada ucapan yang terdengar, jawab string kosong.';
  return callGoogleMultimodal(audioBuffer, mimeType, prompt);
}

export async function extractImageTextWithGoogle(
  imageBuffer: Buffer,
  rawMimeType: string,
  mode: 'receipt' | 'menu'
): Promise<{ text: string; model: string }> {
  const mimeType = rawMimeType.startsWith('image/') ? rawMimeType : 'image/jpeg';
  const prompt =
    mode === 'receipt'
      ? 'Baca foto nota belanja pasar ini. Tulis baris pertama nama pasar Surabaya jika terlihat (misal: PASAR WONOKROMO), ' +
        'lalu setiap barang belanja di baris terpisah dengan format singkat: "Nama Bahan jumlah satuan total_harga". ' +
        'Jawab HANYA hasil pembacaan baris-baris tersebut tanpa penjelasan tambahan.'
      : 'Baca foto daftar/buku menu makanan & minuman ini. Tulis setiap menu di satu baris terpisah ' +
        'dengan format singkat: "Nama Menu Harga" (contoh: "Nasi Bebek Madura 25000"). ' +
        'Jawab HANYA daftar menu tersebut tanpa penjelasan tambahan.';
  return callGoogleMultimodal(imageBuffer, mimeType, prompt);
}
