/**
 * Local Speech-to-Text & OCR bridge (Google Gemini via server `.env.local` + faster-whisper fallback).
 * - On Web: sends standard FormData multipart to `/api/transcribe` / `/api/ocr`.
 * - On Native (Expo Go Android/iOS): reads local files with `expo-file-system` `File.base64()`
 *   and posts JSON `{ audioBase64, ext, mimeType }` / `{ imageBase64, mimeType, mode }`
 *   to avoid SDK 58 `expo/fetch`'s `Unsupported FormDataPart implementation`.
 */

import Constants from 'expo-constants';
import { File as ExpoFile } from 'expo-file-system';
import { Platform } from 'react-native';

function normalizeBaseUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 40000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildUrlFromHost(host: string, routePath: string): string {
  const cleanHost = host.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const isHttps = cleanHost.includes('.exp.direct') || cleanHost.endsWith(':443');
  return `${isHttps ? 'https' : 'http'}://${cleanHost}${routePath}`;
}

export function resolveLocalApiEndpoint(
  routePath: '/api/transcribe' | '/api/ocr',
  optionalApiUrl?: string
): string {
  const custom = normalizeBaseUrl(optionalApiUrl);
  if (custom) {
    return routePath === '/api/transcribe'
      ? `${custom}/api/ai/ingest-voice-audio`
      : `${custom}/api/ai/ingest-receipt-image`;
  }
  if (Platform.OS === 'web') {
    return routePath;
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    return buildUrlFromHost(hostUri, routePath);
  }

  const manifest2 = Constants.manifest2 as {
    extra?: { expoGo?: { debuggerHost?: string } };
  } | null;
  const debuggerHost = manifest2?.extra?.expoGo?.debuggerHost;
  if (debuggerHost) {
    return buildUrlFromHost(debuggerHost, routePath);
  }

  const linkingUri = Constants.linkingUri;
  if (linkingUri) {
    const match = linkingUri.match(/^[a-zA-Z]+:\/\/([^/]+)/);
    if (match?.[1]) {
      return buildUrlFromHost(match[1], routePath);
    }
  }

  return `http://127.0.0.1:8081${routePath}`;
}

export function resolveLocalTranscribeUrl(optionalApiUrl?: string): string {
  return resolveLocalApiEndpoint('/api/transcribe', optionalApiUrl);
}

function guessAudioMeta(uri: string, mimeType?: string): { ext: string; mime: string } {
  const lowerMime = (mimeType ?? '').toLowerCase();
  if (lowerMime.includes('webm')) return { ext: 'webm', mime: 'audio/webm' };
  if (lowerMime.includes('wav')) return { ext: 'wav', mime: 'audio/wav' };
  if (lowerMime.includes('ogg')) return { ext: 'ogg', mime: 'audio/ogg' };
  if (lowerMime.includes('mpeg') || lowerMime.includes('mp3')) return { ext: 'mp3', mime: 'audio/mpeg' };

  const match = uri.split('?')[0].match(/\.([a-zA-Z0-9]{2,5})$/);
  const ext = match?.[1]?.toLowerCase() ?? (Platform.OS === 'web' ? 'webm' : 'm4a');
  const mime =
    ext === 'wav'
      ? 'audio/wav'
      : ext === 'webm'
        ? 'audio/webm'
        : ext === 'ogg'
          ? 'audio/ogg'
          : ext === 'mp3'
            ? 'audio/mpeg'
            : 'audio/mp4';
  return { ext, mime };
}

async function readNativeFileBase64(uri: string): Promise<string> {
  const file = new ExpoFile(uri);
  return file.base64();
}

export async function transcribeRecordedAudioAuto(
  audioUri: string,
  optionalApiUrl?: string
): Promise<{ text: string | null; engine?: string; error?: string }> {
  const url = resolveLocalApiEndpoint('/api/transcribe', optionalApiUrl);
  const isCustomFastApi = Boolean(normalizeBaseUrl(optionalApiUrl));

  try {
    let res: Response;

    if (Platform.OS === 'web') {
      const form = new FormData();
      const fileRes = await fetch(audioUri);
      const blob = await fileRes.blob();
      const { ext } = guessAudioMeta(audioUri, blob.type);
      form.append('file', blob, `rekaman.${ext}`);
      form.append('language', 'id');
      res = await fetchWithTimeout(url, { method: 'POST', body: form }, 40000);
    } else if (isCustomFastApi) {
      const form = new FormData();
      const file = new ExpoFile(audioUri);
      form.append('file', file as unknown as Blob);
      form.append('language', 'id');
      res = await fetchWithTimeout(url, { method: 'POST', body: form }, 40000);
    } else {
      const { ext, mime } = guessAudioMeta(audioUri);
      const audioBase64 = await readNativeFileBase64(audioUri);
      res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audioBase64, ext, mimeType: mime }),
        },
        40000
      );
    }

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      transcript?: string;
      raw_text?: string;
      text?: string;
      engine?: string;
      error?: string;
    };

    if (!res.ok || json.ok === false) {
      return {
        text: null,
        error:
          json.error ??
          (isCustomFastApi
            ? `Server FastAPI gagal (${res.status}).`
            : `Konversi suara gagal (${res.status}).`),
      };
    }

    const text = (json.transcript ?? json.raw_text ?? json.text ?? '').trim();
    return text
      ? { text, engine: json.engine }
      : { text: null, error: 'Suara tidak terdengar jelas. Coba ulangi lebih dekat.' };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { text: null, error: 'Waktu konversi habis. Coba rekam lebih singkat.' };
    }
    const detail = err instanceof Error ? err.message : 'Network error';
    return {
      text: null,
      error: `Gagal menghubungi ${url} (${detail}).`,
    };
  }
}

export async function extractImageOcrAuto(
  imageUri: string,
  mode: 'receipt' | 'menu',
  optionalApiUrl?: string
): Promise<{ text: string | null; engine?: string; error?: string }> {
  const url = resolveLocalApiEndpoint('/api/ocr', optionalApiUrl);
  const isCustomFastApi = Boolean(normalizeBaseUrl(optionalApiUrl));

  try {
    let res: Response;

    if (Platform.OS === 'web') {
      const form = new FormData();
      const fileRes = await fetch(imageUri);
      const blob = await fileRes.blob();
      form.append('file', blob, 'foto.jpg');
      form.append('mode', mode);
      res = await fetchWithTimeout(url, { method: 'POST', body: form }, 30000);
    } else if (isCustomFastApi) {
      const form = new FormData();
      const file = new ExpoFile(imageUri);
      form.append('file', file as unknown as Blob);
      form.append('mode', mode);
      res = await fetchWithTimeout(url, { method: 'POST', body: form }, 30000);
    } else {
      const imageBase64 = await readNativeFileBase64(imageUri);
      res = await fetchWithTimeout(
        url,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64, mimeType: 'image/jpeg', mode }),
        },
        30000
      );
    }

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      text?: string;
      ocr_text?: string;
      raw_text?: string;
      engine?: string;
      error?: string;
    };

    if (!res.ok || json.ok === false) {
      return { text: null, error: json.error ?? `Gagal membaca foto (${res.status}).` };
    }

    const text = (json.text ?? json.ocr_text ?? json.raw_text ?? '').trim();
    return text
      ? { text, engine: json.engine }
      : { text: null, error: 'Teks pada foto belum terbaca.' };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    return { text: null, error: `Gagal menghubungi ${url} (${detail}).` };
  }
}

export async function tryRemoteTranscribeAudio(
  apiUrl: string,
  audioUri: string
): Promise<string | null> {
  const result = await transcribeRecordedAudioAuto(audioUri, apiUrl);
  return result.text;
}

export async function tryRemoteReceiptOcr(
  apiUrl: string,
  imageUri: string
): Promise<string | null> {
  const result = await extractImageOcrAuto(imageUri, 'receipt', apiUrl);
  return result.text;
}
