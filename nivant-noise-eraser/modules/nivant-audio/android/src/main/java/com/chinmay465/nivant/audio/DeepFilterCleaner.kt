package com.chinmay465.nivant.audio

import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/** Cleans one part of the sound: returns the voice in [mono], the same length and in place. */
fun interface PartCleaner {
  fun clean(mono: FloatArray): FloatArray
}

/**
 * DeepFilterNet3's three networks. Given features for a run of 10 ms frames, returns a gain for
 * each of 32 bands (frames x 32) and a 5-step complex filter for each of the lowest 96 bins
 * (frames x 96 x 5 x 2).
 */
internal interface DeepFilterNet {
  class Output(val gains: FloatArray, val filters: FloatArray)

  /** [erb] is frames x 32, [spec] is 2 x frames x 96 (real, then imaginary). */
  fun run(erb: FloatArray, spec: FloatArray, frames: Int): Output
}

/**
 * The signal processing around DeepFilterNet3 (https://github.com/Rikorose/DeepFilterNet), which
 * looks at many seconds of sound in one go. That makes it over ten times faster than
 * [SherpaVoiceEngine], for slightly less noise removed.
 */
internal class DeepFilterCleaner(private val net: DeepFilterNet) : PartCleaner {
  private val fft = Fft(FRAME)
  private val re = FloatArray(FRAME)
  private val im = FloatArray(FRAME)

  override fun clean(mono: FloatArray): FloatArray {
    // Half a frame of silence before, so the first samples are in two frames like all others.
    val frames = (mono.size + 4 * HOP) / HOP
    val specRe = FloatArray(frames * BINS)
    val specIm = FloatArray(frames * BINS)
    analyse(mono, frames, specRe, specIm)
    val out = net.run(erbFeatures(specRe, specIm, frames), specFeatures(specRe, specIm, frames), frames)
    apply(out, frames, specRe, specIm)
    return synthesise(specRe, specIm, frames, mono.size)
  }

  // Two frames per FFT: one as the real part, the next as the imaginary part.
  private fun analyse(mono: FloatArray, frames: Int, specRe: FloatArray, specIm: FloatArray) {
    for (t in 0 until frames step 2) {
      for (i in 0 until FRAME) {
        val a = (t - 1) * HOP + i
        re[i] = if (a >= 0 && a < mono.size) mono[a] * WINDOW[i] else 0f
        val b = a + HOP
        im[i] = if (b >= 0 && b < mono.size) mono[b] * WINDOW[i] else 0f
      }
      fft.run(re, im)
      val at = t * BINS
      val scale = 0.5f / FRAME
      for (k in 0 until BINS) {
        val m = if (k == 0) 0 else FRAME - k
        specRe[at + k] = (re[k] + re[m]) * scale
        specIm[at + k] = (im[k] - im[m]) * scale
        if (t + 1 < frames) {
          specRe[at + BINS + k] = (im[k] + im[m]) * scale
          specIm[at + BINS + k] = (re[m] - re[k]) * scale
        }
      }
    }
  }

  private fun synthesise(specRe: FloatArray, specIm: FloatArray, frames: Int, size: Int): FloatArray {
    val out = FloatArray(size)
    for (t in 0 until frames step 2) {
      val a = t * BINS
      val b = a + BINS
      val pair = t + 1 < frames
      for (k in 0 until BINS) {
        val br = if (pair) specRe[b + k] else 0f
        val bi = if (pair) specIm[b + k] else 0f
        re[k] = specRe[a + k] - bi
        im[k] = specIm[a + k] + br
        if (k in 1 until FRAME - BINS + 1) {
          re[FRAME - k] = specRe[a + k] + bi
          im[FRAME - k] = br - specIm[a + k]
        }
      }
      fft.run(im, re)
      for (i in 0 until FRAME) {
        val p = (t - 1) * HOP + i
        if (p in 0 until size) out[p] += re[i] * WINDOW[i]
        if (pair && p + HOP in 0 until size) out[p + HOP] += im[i] * WINDOW[i]
      }
    }
    return out
  }

  private fun erbFeatures(specRe: FloatArray, specIm: FloatArray, frames: Int): FloatArray {
    val features = FloatArray(frames * BANDS)
    val mean = FloatArray(BANDS) { -60f - 30f * it / (BANDS - 1) }
    for (t in 0 until frames) {
      var bin = t * BINS
      for (b in 0 until BANDS) {
        var power = 0f
        repeat(BAND_WIDTHS[b]) {
          power += specRe[bin] * specRe[bin] + specIm[bin] * specIm[bin]
          bin++
        }
        val db = 10f * log10(power / BAND_WIDTHS[b] + 1e-10f)
        mean[b] = db * (1 - KEEP) + mean[b] * KEEP
        // The networks look two frames ahead, so each row holds the features of two frames later.
        if (t >= AHEAD) features[(t - AHEAD) * BANDS + b] = (db - mean[b]) / 40f
      }
    }
    return features
  }

  private fun specFeatures(specRe: FloatArray, specIm: FloatArray, frames: Int): FloatArray {
    val features = FloatArray(2 * frames * LOW)
    val size = FloatArray(LOW) { 0.001f - 0.0009f * it / (LOW - 1) }
    val imaginary = frames * LOW
    for (t in 0 until frames) {
      for (k in 0 until LOW) {
        val r = specRe[t * BINS + k]
        val i = specIm[t * BINS + k]
        size[k] = sqrt(r * r + i * i) * (1 - KEEP) + size[k] * KEEP
        if (t >= AHEAD) {
          val scale = 1f / sqrt(size[k])
          val to = (t - AHEAD) * LOW + k
          features[to] = r * scale
          features[imaginary + to] = i * scale
        }
      }
    }
    return features
  }

  /** Filters the lowest bins over five frames and scales the rest band by band, in place. */
  private fun apply(out: DeepFilterNet.Output, frames: Int, specRe: FloatArray, specIm: FloatArray) {
    val lowRe = FloatArray(frames * LOW)
    val lowIm = FloatArray(frames * LOW)
    for (t in 0 until frames) {
      for (k in 0 until LOW) {
        var sumRe = 0f
        var sumIm = 0f
        for (o in 0 until ORDER) {
          val from = t + o - (ORDER - 1 - AHEAD)
          if (from < 0 || from >= frames) continue
          val r = specRe[from * BINS + k]
          val i = specIm[from * BINS + k]
          val c = ((t * LOW + k) * ORDER + o) * 2
          val fr = out.filters[c]
          val fi = out.filters[c + 1]
          sumRe += r * fr - i * fi
          sumIm += r * fi + i * fr
        }
        lowRe[t * LOW + k] = sumRe
        lowIm[t * LOW + k] = sumIm
      }
    }
    for (t in 0 until frames) {
      val row = t * BINS
      lowRe.copyInto(specRe, row, t * LOW, (t + 1) * LOW)
      lowIm.copyInto(specIm, row, t * LOW, (t + 1) * LOW)
      for (k in LOW until BINS) {
        val gain = out.gains[t * BANDS + BAND_OF[k]]
        specRe[row + k] *= gain
        specIm[row + k] *= gain
      }
    }
  }

  companion object {
    const val FRAME = 960
    const val HOP = 480
    const val BINS = 481
    const val BANDS = 32
    const val LOW = 96
    private const val ORDER = 5
    private const val AHEAD = 2
    private const val KEEP = 0.99f

    private val WINDOW = FloatArray(FRAME) {
      val s = sin(PI * (it + 0.5) / FRAME)
      sin(PI / 2 * s * s).toFloat()
    }

    /** Bins per band: even steps on the ear's own (ERB) scale, at least two bins each. */
    internal val BAND_WIDTHS: IntArray = run {
      val top = 9.265 * ln(1 + 24_000 / (24.7 * 9.265))
      val widths = IntArray(BANDS)
      var before = 0
      var over = 0
      for (b in 1..BANDS) {
        val hz = 24.7 * 9.265 * (exp(top * b / BANDS / 9.265) - 1)
        val edge = (hz / 50).roundToInt()
        var width = edge - before - over
        over = maxOf(0, 2 - width)
        width = maxOf(2, width)
        widths[b - 1] = width
        before = edge
      }
      widths[BANDS - 1] += BINS - widths.sum()
      widths
    }

    private val BAND_OF = IntArray(BINS).also {
      var bin = 0
      for (b in 0 until BANDS) repeat(BAND_WIDTHS[b]) { _ -> it[bin++] = b }
    }
  }
}
