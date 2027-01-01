"""The saved copy must have the same picture, the same length and clearly less noise."""
import array
import json
import math
import subprocess
import sys

original, copy = sys.argv[1:3]


def run(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout


def probe(path):
    return json.loads(run("ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", path))


def picture(path):
    return run("ffmpeg", "-v", "error", "-i", path, "-map", "0:v:0", "-f", "md5", "-").strip()


def levels(path):
    """Loudness in dB of each 20 ms of the sound."""
    raw = array.array("h", run("ffmpeg", "-v", "error", "-i", path, "-map", "0:a:0", "-ac", "1", "-ar", "16000",
                               "-f", "s16le", "-"))
    step = 320
    return sorted(
        20 * math.log10(math.sqrt(sum(v * v for v in raw[i:i + step]) / step) / 32768 + 1e-6)
        for i in range(0, len(raw) - step, step)
    )


a, b = probe(original), probe(copy)
seconds = [float(p["format"]["duration"]) for p in (a, b)]
sound = next(s for s in b["streams"] if s["codec_type"] == "audio")
print("duration", seconds, "| sound", sound["codec_name"], sound["sample_rate"], sound["channels"])
assert abs(seconds[0] - seconds[1]) < 0.3, "length changed"
assert (sound["codec_name"], sound["channels"]) == ("aac", 2)
assert picture(original) == picture(copy), "the picture changed"

before, after = levels(original), levels(copy)
quiet = [x[len(x) // 10] for x in (before, after)]
loud = [x[len(x) * 95 // 100] for x in (before, after)]
print(f"between words: {quiet[0]:.1f} -> {quiet[1]:.1f} dB | speech: {loud[0]:.1f} -> {loud[1]:.1f} dB")
assert quiet[1] < quiet[0] - 10, "the noise is still there"
assert loud[1] > loud[0] - 5, "the voice was lost"
print("Saved copy is good.")
