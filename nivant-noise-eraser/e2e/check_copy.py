"""The saved copy must hold the original's picture packet for packet, and its sound in sync, the
same length and with clearly less noise."""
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
    """The compressed picture itself, not decoded: any re-encoding would change it."""
    return run("ffmpeg", "-v", "error", "-i", path, "-map", "0:v:0", "-c", "copy", "-bsf:v", "h264_mp4toannexb",
               "-f", "h264", "-")


def frame_times(path):
    out = run("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", path)
    return [float(t.split(",")[0]) for t in out.decode().split()]


def sound(path, at, seconds):
    raw = run("ffmpeg", "-v", "error", "-i", path, "-ss", str(at), "-t", str(seconds), "-map", "0:a:0", "-ac", "1",
              "-ar", "8000", "-f", "s16le", "-")
    return array.array("h", raw)


def lag_ms(original, copy, at):
    """How late the copy's sound is, from the shift at which the two match best."""
    reach = 800
    a = sound(original, at, 2)
    b = sound(copy, at, 2)
    span = range(reach, min(len(a), len(b)) - reach, 2)
    best = max(range(-reach, reach + 1, 4), key=lambda d: sum(a[i] * b[i + d] for i in span))
    return max(range(best - 4, best + 5), key=lambda d: sum(a[i] * b[i + d] for i in span)) / 8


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
track = next(s for s in b["streams"] if s["codec_type"] == "audio")
print("duration", seconds, "| sound", track["codec_name"], track["sample_rate"], track["channels"])
assert abs(seconds[0] - seconds[1]) < 0.3, "length changed"
assert (track["codec_name"], track["channels"]) == ("aac", 2)
one, two = picture(original), picture(copy)
shapes = [next(s for s in x["streams"] if s["codec_type"] == "video").get("display_aspect_ratio") for x in (a, b)]
wide = [int(w) / int(h) for w, h in (x.split(":") for x in shapes)]
print("shape", shapes)
assert abs(wide[0] - wide[1]) < 0.01, "the picture is squeezed"
print("picture bytes", len(one), len(two))
assert one == two, "the picture changed"
times = [frame_times(p) for p in (original, copy)]
assert len(times[0]) == len(times[1])
drift = max(abs(x - y) for x, y in zip(*times))
spots = [5, round(seconds[0] / 2), round(seconds[0] - 10)]
lags = [lag_ms(original, copy, at) for at in spots]
print(f"frame times differ by at most {drift * 1000:.1f} ms | sound late by {lags} ms at {spots} s")
assert drift < 0.06 and all(abs(lag) < 25 for lag in lags), "sound and picture drifted apart"

before, after = levels(original), levels(copy)
quiet = [x[len(x) // 10] for x in (before, after)]
loud = [x[len(x) * 95 // 100] for x in (before, after)]
print(f"between words: {quiet[0]:.1f} -> {quiet[1]:.1f} dB | speech: {loud[0]:.1f} -> {loud[1]:.1f} dB")
assert quiet[1] < quiet[0] - 10, "the noise is still there"
assert loud[1] > loud[0] - 5, "the voice was lost"
print("Saved copy is good.")
