import { extractImageTextWithGoogle, getGoogleApiKey } from '@/server/googleGemini';

export async function GET() {
  return Response.json({
    ok: true,
    googleConfigured: Boolean(getGoogleApiKey()),
  });
}

export async function POST(request: Request) {
  try {
    if (!getGoogleApiKey()) {
      return Response.json(
        { ok: false, error: 'GOOGLE_AI_API_KEY belum dikonfigurasi di .env.local' },
        { status: 503 }
      );
    }

    const contentType = request.headers.get('content-type') ?? '';
    let buffer: Buffer;
    let mimeType = 'image/jpeg';
    let mode: 'receipt' | 'menu' = 'receipt';

    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      const formAny = form as unknown as { get: (k: string) => unknown };
      const file = formAny.get('file');
      const modeVal = formAny.get('mode');
      if (modeVal === 'menu') mode = 'menu';

      if (!file || typeof file === 'string') {
        return Response.json({ ok: false, error: 'File gambar tidak ditemukan.' }, { status: 400 });
      }
      const uploaded = file as File;
      mimeType = uploaded.type || 'image/jpeg';
      buffer = Buffer.from(await uploaded.arrayBuffer());
    } else {
      const body = (await request.json()) as {
        imageBase64?: string;
        mimeType?: string;
        mode?: 'receipt' | 'menu';
      };
      if (!body.imageBase64) {
        return Response.json({ ok: false, error: 'Data gambar kosong.' }, { status: 400 });
      }
      mimeType = body.mimeType || 'image/jpeg';
      if (body.mode === 'menu') mode = 'menu';
      const clean = body.imageBase64.includes(',')
        ? body.imageBase64.split(',')[1]
        : body.imageBase64;
      buffer = Buffer.from(clean, 'base64');
    }

    if (buffer.length === 0) {
      return Response.json({ ok: false, error: 'File gambar kosong.' }, { status: 400 });
    }

    const result = await extractImageTextWithGoogle(buffer, mimeType, mode);
    return Response.json({
      ok: true,
      text: result.text,
      engine: `google-${result.model}`,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal membaca foto.';
    return Response.json({ ok: false, error: message }, { status: 500 });
  }
}
