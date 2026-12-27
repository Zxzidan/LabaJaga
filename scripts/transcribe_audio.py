"""Local Bahasa Indonesia Speech-to-Text helper for LabaJaga Surabaya.

Usage:
    py scripts/transcribe_audio.py <audio_wav_path>

Outputs a single JSON line to stdout:
    {"text": "...", "engine": "faster-whisper" | "speech-recognition"}
"""

import json
import sys
import warnings
import wave

warnings.filterwarnings("ignore")

INITIAL_PROMPT = (
    "Beli cabai rawit, bawang merah, bawang putih, ayam potong, bebek potong, "
    "daging sapi, telur ayam, minyak goreng, beras, kluwek, tahu, tempe, petis, "
    "gula merah, Pasar Wonokromo, Pasar Keputran, Pasar Soponyono, Pasar Pabean, "
    "kilo, kilogram, gram, liter, ekor, pak, ribu, rupiah."
)


def load_wav_float32(audio_path: str):
    """Read 16kHz mono PCM WAV into float32 numpy array without relying on PyAV."""
    import numpy as np

    with wave.open(audio_path, "rb") as wf:
        channels = wf.getnchannels()
        sample_width = wf.getsampwidth()
        frames = wf.readframes(wf.getnframes())

    if sample_width == 2:
        pcm = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    elif sample_width == 4:
        pcm = np.frombuffer(frames, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        pcm = (np.frombuffer(frames, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0

    if channels > 1:
        pcm = pcm.reshape(-1, channels).mean(axis=1)
    return pcm


def transcribe_with_faster_whisper(audio_path: str) -> str:
    from faster_whisper import WhisperModel

    audio_np = load_wav_float32(audio_path)
    model = WhisperModel("base", device="cpu", compute_type="int8")
    segments, _ = model.transcribe(
        audio_np,
        language="id",
        beam_size=1,
        vad_filter=True,
        initial_prompt=INITIAL_PROMPT,
    )
    parts = [seg.text.strip() for seg in segments if seg.text and seg.text.strip()]
    return " ".join(parts).strip()


def transcribe_with_speech_recognition(audio_path: str) -> str:
    import speech_recognition as sr

    recognizer = sr.Recognizer()
    with sr.AudioFile(audio_path) as source:
        audio = recognizer.record(source)
    return recognizer.recognize_google(audio, language="id-ID").strip()


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing audio path", "text": ""}))
        return 1

    audio_path = sys.argv[1]

    try:
        text = transcribe_with_faster_whisper(audio_path)
        print(json.dumps({"text": text, "engine": "faster-whisper"}, ensure_ascii=False))
        return 0
    except ImportError:
        pass
    except Exception as exc:
        fw_err = str(exc)
        try:
            text = transcribe_with_speech_recognition(audio_path)
            print(
                json.dumps(
                    {"text": text, "engine": "speech-recognition", "warning": fw_err},
                    ensure_ascii=False,
                )
            )
            return 0
        except Exception:
            print(json.dumps({"error": fw_err, "text": ""}, ensure_ascii=False))
            return 1

    try:
        text = transcribe_with_speech_recognition(audio_path)
        print(json.dumps({"text": text, "engine": "speech-recognition"}, ensure_ascii=False))
        return 0
    except Exception as exc:
        print(json.dumps({"error": str(exc), "text": ""}, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
