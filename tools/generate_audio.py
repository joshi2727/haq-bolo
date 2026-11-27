#!/usr/bin/env python3
from __future__ import annotations

"""
generate_audio.py — Pre-generate warm, natural voice audio for Haq Bolo.

Reads /data/strings.json, generates /audio/<lang>/<id>.mp3, and updates
/audio/manifest.json (id -> { file, duration, hash }) so only changed strings
are regenerated.

Default provider: edge-tts (no API key required).
Optional provider: elevenlabs (reads ELEVENLABS_API_KEY from environment).
"""

import argparse
import asyncio
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path

# ---------------------------------------------------------------------------
# Pluggable Provider Configuration
# ---------------------------------------------------------------------------
PROVIDER = os.getenv("HAQ_BOLO_TTS_PROVIDER", "edge-tts")  # "edge-tts" | "elevenlabs"

EDGE_VOICES = {
    "hi": "hi-IN-SwaraNeural",
    "en": "en-IN-NeerjaNeural",
    "mr": "mr-IN-AarohiNeural",
    "ta": "ta-IN-PallaviNeural",
    "te": "te-IN-ShrutiNeural",
    "bn": "bn-IN-TanishaaNeural",
    "kn": "kn-IN-SapnaNeural",
    "gu": "gu-IN-DhwaniNeural",
}
EDGE_RATE = "-8%"
EDGE_RATE_BY_LANG = {
    "gu": "+0%",  # gu-IN-DhwaniNeural sounds most natural at default speed
}
EDGE_PITCH = "+0Hz"

# Optional ElevenLabs provider (key MUST come from environment variable)
ELEVENLABS_VOICE_ID = os.getenv("ELEVENLABS_VOICE_ID", "21m00Tcm4TlvDq8ikWAM")
ELEVENLABS_MODEL_ID = os.getenv("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2")

ROOT = Path(__file__).resolve().parent.parent
STRINGS_PATH = ROOT / "data" / "strings.json"
AUDIO_DIR = ROOT / "audio"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"
HAS_FFMPEG = shutil.which("ffmpeg") is not None
HAS_FFPROBE = shutil.which("ffprobe") is not None


def text_hash(spoken_text: str) -> str:
    return hashlib.sha256(spoken_text.encode("utf-8")).hexdigest()[:16]


def collect_strings(data: dict, target_langs: list[str]) -> dict[str, dict[str, str]]:
    """Return { lang: { string_id: spoken_text } }."""
    result: dict[str, dict[str, str]] = {lang: {} for lang in target_langs}

    for lang in target_langs:
        ui_pack = data.get("ui", {}).get(lang, {})
        for sid, entry in ui_pack.items():
            if sid == "labels" or not isinstance(entry, dict):
                continue
            if entry.get("spoken"):
                result[lang][sid] = entry["spoken"]

    for _sit, sit_langs in data.get("situations", {}).items():
        for lang in target_langs:
            lang_pack = sit_langs.get(lang, {})
            for sid, entry in lang_pack.get("strings", {}).items():
                if entry.get("spoken"):
                    result[lang][sid] = entry["spoken"]

    return result


async def synth_edge_tts(spoken: str, voice: str, out_mp3: Path, rate: str = EDGE_RATE) -> None:
    import edge_tts

    communicate = edge_tts.Communicate(
        text=spoken,
        voice=voice,
        rate=rate,
        pitch=EDGE_PITCH,
    )
    await communicate.save(str(out_mp3))


def synth_elevenlabs(spoken: str, out_mp3: Path) -> None:
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key or api_key == "your_key_here":
        print("Error: ELEVENLABS_API_KEY is not set. Set it in your environment or use the default free 'edge-tts' provider.")
        raise SystemExit(1)

    url = f"https://api.elevenlabs.io/v1/text-to-speech/{ELEVENLABS_VOICE_ID}"
    payload = json.dumps({
        "text": spoken,
        "model_id": ELEVENLABS_MODEL_ID,
        "voice_settings": {"stability": 0.65, "similarity_boost": 0.75},
    }).encode("utf-8")

    req = urllib.request.Request(
        url,
        data=payload,
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        out_mp3.write_bytes(resp.read())


def postprocess_audio(raw_mp3: Path, final_mp3: Path) -> float | None:
    """Trim silence, pad 150ms leading/trailing, loudnorm, encode mono MP3 56kbps."""
    final_mp3.parent.mkdir(parents=True, exist_ok=True)
    if HAS_FFMPEG:
        af = (
            "silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,"
            "areverse,silenceremove=start_periods=1:start_threshold=-45dB:detection=peak,areverse,"
            "adelay=150|150,apad=pad_dur=0.15,"
            "loudnorm=I=-16:TP=-1.5:LRA=11"
        )
        cmd = [
            "ffmpeg", "-y", "-i", str(raw_mp3),
            "-af", af,
            "-ac", "1", "-b:a", "56k",
            str(final_mp3),
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    else:
        shutil.copy2(raw_mp3, final_mp3)

    if HAS_FFPROBE:
        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", str(final_mp3)],
            capture_output=True, text=True, check=False,
        )
        try:
            return round(float(probe.stdout.strip()), 2)
        except ValueError:
            return None
    return None


async def generate_for_language(lang: str, strings: dict[str, str], manifest: dict) -> int:
    voice = EDGE_VOICES.get(lang)
    if PROVIDER == "edge-tts" and not voice:
        print(f"[{lang}] Skipping: no voice configured")
        return 0

    lang_manifest = manifest.setdefault(lang, {})
    generated = 0

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)
        for sid, spoken in strings.items():
            h = text_hash(spoken)
            rel_file = f"./audio/{lang}/{sid}.mp3"
            out_path = AUDIO_DIR / lang / f"{sid}.mp3"

            existing = lang_manifest.get(sid)
            if existing and existing.get("hash") == h and out_path.exists():
                continue

            raw_path = tmp / f"{sid}.raw.mp3"
            if PROVIDER == "edge-tts":
                lang_rate = EDGE_RATE_BY_LANG.get(lang, EDGE_RATE)
                await synth_edge_tts(spoken, voice, raw_path, rate=lang_rate)
            elif PROVIDER == "elevenlabs":
                synth_elevenlabs(spoken, raw_path)
            else:
                raise ValueError(f"Unknown provider: {PROVIDER}")

            duration = postprocess_audio(raw_path, out_path)
            lang_manifest[sid] = {
                "file": rel_file,
                "duration": duration,
                "hash": h,
            }
            generated += 1
            print(f"  [{lang}] {sid} -> {out_path.name} ({duration or '?'}s)")

    return generated


def report_sizes(manifest: dict, langs: list[str]) -> None:
    print("\n--- Audio Size Report ---")
    for lang in langs:
        lang_dir = AUDIO_DIR / lang
        if not lang_dir.exists():
            print(f"  {lang}: 0.00 MB (no files)")
            continue
        total_bytes = sum(p.stat().st_size for p in lang_dir.glob("*.mp3"))
        mb = total_bytes / (1024 * 1024)
        flag = " [WARNING > 3 MB]" if mb > 3.0 else " [OK <= 3 MB]"
        print(f"  {lang}: {mb:.2f} MB ({len(list(lang_dir.glob('*.mp3')))} files){flag}")


async def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Haq Bolo audio files.")
    parser.add_argument(
        "--langs",
        nargs="+",
        default=["hi", "en", "mr", "ta", "te", "bn", "kn", "gu"],
        help="Language codes to generate",
    )
    args = parser.parse_args()

    data = json.loads(STRINGS_PATH.read_text(encoding="utf-8"))
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")) if MANIFEST_PATH.exists() else {}

    by_lang = collect_strings(data, args.langs)
    print(f"Provider: {PROVIDER} | ffmpeg: {'yes' if HAS_FFMPEG else 'no (raw MP3)'}")

    for lang in args.langs:
        print(f"\nGenerating {lang} ({len(by_lang[lang])} strings)...")
        await generate_for_language(lang, by_lang[lang], manifest)
        MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    report_sizes(manifest, args.langs)


if __name__ == "__main__":
    asyncio.run(main())
