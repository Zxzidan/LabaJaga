import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

import { getGoogleApiKey, transcribeAudioWithGoogle } from '@/server/googleGemini';

const execFileAsync = promisify(execFile);

function resolveSafeExt(rawExt?: string): string {
  const cleaned = (rawExt ?? 'm4a').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (['m4a', 'mp4', 'webm', 'wav', 'mp3', 'ogg', 'caf', '3gp', 'aac'].includes(cleaned)) {
    return cleaned;
  }
  return 'm4a';
}

function extToAudioMime(ext: string): string {
  if (ext === 'wav') return 'audio/wav';
  if (ext === 'webm') return 'audio/webm';
  if (ext === 'ogg') return 'audio/ogg';
  if (ext === 'mp3') return 'audio/mpeg';
  return 'audio/mp4';
}

function getScriptPath(): string {
  return path.resolve(process.cwd(), 'scripts', 'transcribe_audio.py');
}

export async function GET() {
  return Response.json({
    ok: true,
    googleConfigured: Boolean(getGoogleApiKey()),
    fallbackEngine: 'faster-whisper',
    scriptExists: await fs
      .access(getScriptPath())
      .then(() => true)
      .catch(() => false),
  });
}

export async function POST(request: Request) {
  const id = `labajaga-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let inputPath = '';
  const outputPath = path.join(os.tmpdir(), `${id}-16k.wav`);

  try {
    const contentType = request.headers.get('content-type') ?? '';
    let buffer: Buffer;
    let ext = 'm4a';
    let mimeType = 'audio/mp4';

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const file = (form as unknown as { get: (k: string) => unknown }).get('file');
      if (!file || typeof file === 'string') {
        return Response.json({ ok: false, error: 'File audio tidak ditemukan.' }, { status: 400 });
      }
      const uploaded = file as File;
      const nameParts = uploaded.name?.split('.') ?? [];
      if (nameParts.length > 1) {
        ext = resolveSafeExt(nameParts[nameParts.length - 1]);
      }
      mimeType = uploaded.type || extToAudioMime(ext);
      const arr = await uploaded.arrayBuffer();
      buffer = Buffer.from(arr);
    } else {
      const body = (await request.json()) as { audioBase64?: string; ext?: string; mimeType?: string };
      if (!body.audioBase64) {
        return Response.json({ ok: false, error: 'Data audio kosong.' }, { status: 400 });
      }
      ext = resolveSafeExt(body.ext);
      mimeType = body.mimeType || extToAudioMime(ext);
      const cleanBase64 = body.audioBase64.includes(',')
        ? body.audioBase64.split(',')[1]
        : body.audioBase64;
      buffer = Buffer.from(cleanBase64, 'base64');
    }

    if (buffer.length === 0) {
      return Response.json({ ok: false, error: 'Rekaman audio kosong.' }, { status: 400 });
    }

    // 1. Primary: Google Gemini / Vertex Express API (if configured in .env.local)
    let googleError: string | null = null;
    if (getGoogleApiKey()) {
      try {
        const result = await transcribeAudioWithGoogle(buffer, mimeType);
        return Response.json({
          ok: true,
          text: result.text,
          engine: `google-${result.model}`,
        });
      } catch (err) {
        googleError = err instanceof Error ? err.message : 'Google API gagal.';
      }
    }

    // 2. Fallback: Local faster-whisper CPU (zero cost offline)
    inputPath = path.join(os.tmpdir(), `${id}-in.${ext}`);
    await fs.writeFile(inputPath, buffer);

    await execFileAsync(
      'ffmpeg',
      ['-y', '-i', inputPath, '-ar', '16000', '-ac', '1', '-f', 'wav', outputPath],
      { timeout: 25000 }
    );

    const scriptPath = getScriptPath();
    const { stdout } = await execFileAsync('py', [scriptPath, outputPath], {
      timeout: 60000,
      maxBuffer: 2 * 1024 * 1024,
    });

    const lines = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const lastLine = lines[lines.length - 1] ?? '{}';
    const parsed = JSON.parse(lastLine) as { text?: string; error?: string; engine?: string };

    if (parsed.error && !parsed.text) {
      return Response.json(
        { ok: false, error: googleError ? `${googleError} | ${parsed.error}` : parsed.error },
        { status: 500 }
      );
    }

    return Response.json({
      ok: true,
      text: (parsed.text ?? '').trim(),
      engine: parsed.engine ?? 'faster-whisper',
      ...(googleError ? { googleWarning: googleError } : {}),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses audio.';
    return Response.json({ ok: false, error: message }, { status: 500 });
  } finally {
    if (inputPath) {
      await fs.unlink(inputPath).catch(() => {});
    }
    await fs.unlink(outputPath).catch(() => {});
  }
}
