/**
 * Optional local FastAPI bridge (Faster-Whisper / EasyOCR).
 * If the user does NOT configure a local server URL, all helpers return null
 * immediately so on-device zero-cost workflows run offline without errors.
 */

function normalizeBaseUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 4000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function tryRemoteTranscribeAudio(
  apiUrl: string,
  audioUri: string
): Promise<string | null> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) return null;

  try {
    const form = new FormData();
    form.append('file', {
      uri: audioUri,
      name: 'kulakan.m4a',
      type: 'audio/m4a',
    } as unknown as Blob);

    const res = await fetchWithTimeout(`${base}/api/ai/ingest-voice-audio`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { raw_text?: string; transcript?: string; text?: string };
    return json.transcript ?? json.raw_text ?? json.text ?? null;
  } catch {
    return null;
  }
}

export async function tryRemoteReceiptOcr(
  apiUrl: string,
  imageUri: string
): Promise<string | null> {
  const base = normalizeBaseUrl(apiUrl);
  if (!base) return null;

  try {
    const form = new FormData();
    form.append('file', {
      uri: imageUri,
      name: 'nota-pasar.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);

    const res = await fetchWithTimeout(`${base}/api/ai/ingest-receipt-image`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { raw_text?: string; ocr_text?: string; text?: string };
    return json.ocr_text ?? json.raw_text ?? json.text ?? null;
  } catch {
    return null;
  }
}
