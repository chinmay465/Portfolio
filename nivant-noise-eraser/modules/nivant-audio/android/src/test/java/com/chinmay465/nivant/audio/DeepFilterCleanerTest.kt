package com.chinmay465.nivant.audio

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DeepFilterCleanerTest {
  private val sound = FloatArray(30_011) { (0.3 * sin(it * 0.05) + 0.2 * sin(it * 0.9 + 1)).toFloat() }

  private fun net(gain: Float) = object : DeepFilterNet {
    override fun run(erb: FloatArray, spec: FloatArray, frames: Int): DeepFilterNet.Output {
      assertEquals(frames * 32, erb.size)
      assertEquals(frames * 96 * 2, spec.size)
      // "This frame as it is" for the filters: the third of the five frames, times the gain.
      return DeepFilterNet.Output(FloatArray(frames * 32) { gain }, FloatArray(frames * 960) { if (it % 10 == 4) gain else 0f })
    }
  }

  @Test fun anOpenNetReturnsTheSoundInPlace() {
    for (gain in listOf(1f, 0.25f)) {
      val out = DeepFilterCleaner(net(gain)).clean(sound)
      assertEquals(sound.size, out.size)
      for (i in sound.indices) assertTrue("$i", abs(out[i] - sound[i] * gain) < 1e-5)
    }
  }

  @Test fun bandsCoverEveryBinOnce() {
    assertEquals(DeepFilterCleaner.BINS, DeepFilterCleaner.BAND_WIDTHS.sum())
    assertEquals(67, DeepFilterCleaner.BAND_WIDTHS.last())
  }

  @Test fun fftMatchesTheDefinition() {
    for (n in listOf(8, 15, 60, 960)) {
      val re = FloatArray(n) { sin(it * 1.7).toFloat() }
      val im = FloatArray(n) { cos(it * 0.3).toFloat() }
      val r = re.copyOf()
      val i = im.copyOf()
      Fft(n).run(r, i)
      for (k in listOf(0, 1, n / 2, n - 1)) {
        var sumRe = 0.0
        var sumIm = 0.0
        for (t in 0 until n) {
          val a = -2 * PI * k * t / n
          sumRe += re[t] * cos(a) - im[t] * sin(a)
          sumIm += re[t] * sin(a) + im[t] * cos(a)
        }
        assertEquals(sumRe, r[k].toDouble(), 2e-3)
        assertEquals(sumIm, i[k].toDouble(), 2e-3)
      }
    }
  }
}
