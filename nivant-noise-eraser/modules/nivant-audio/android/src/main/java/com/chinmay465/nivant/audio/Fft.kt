package com.chinmay465.nivant.audio

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Complex FFT for sizes made of 2, 3 and 5, as the noise model works in frames of 960. Keeps its
 * own working space, so each thread needs its own.
 */
internal class Fft(private val n: Int) {
  private val factors = buildList {
    var left = n
    for (f in intArrayOf(4, 2, 3, 5)) {
      while (left % f == 0) {
        add(f)
        left /= f
      }
    }
    require(left == 1) { "$n has factors other than 2, 3 and 5" }
  }
  private val cosines = FloatArray(n) { cos(2 * PI * it / n).toFloat() }
  private val sines = FloatArray(n) { -sin(2 * PI * it / n).toFloat() }
  private val spareRe = FloatArray(n)
  private val spareIm = FloatArray(n)
  private val partRe = FloatArray(5)
  private val partIm = FloatArray(5)

  /** In place, forward. For the inverse (without the division by n) swap the two arguments. */
  fun run(re: FloatArray, im: FloatArray) {
    var fromRe = re
    var fromIm = im
    var toRe = spareRe
    var toIm = spareIm
    // Stockham: every pass also reorders, so there is no shuffling at the end.
    var size = n
    var stride = 1
    for (f in factors) {
      val m = size / f
      for (p in 0 until m) {
        for (q in 0 until stride) {
          val at = q + stride * p
          val step = stride * m
          val to = q + stride * f * p
          if (f == 4) {
            val r0 = fromRe[at]; val i0 = fromIm[at]
            val r1 = fromRe[at + step]; val i1 = fromIm[at + step]
            val r2 = fromRe[at + 2 * step]; val i2 = fromIm[at + 2 * step]
            val r3 = fromRe[at + 3 * step]; val i3 = fromIm[at + 3 * step]
            val sr = r0 + r2; val si = i0 + i2
            val dr = r0 - r2; val di = i0 - i2
            val tr = r1 + r3; val ti = i1 + i3
            val ur = i1 - i3; val ui = r3 - r1
            put(toRe, toIm, to, sr + tr, si + ti, 0)
            put(toRe, toIm, to + stride, dr + ur, di + ui, p * stride)
            put(toRe, toIm, to + 2 * stride, sr - tr, si - ti, 2 * p * stride)
            put(toRe, toIm, to + 3 * stride, dr - ur, di - ui, 3 * p * stride)
          } else {
            for (k in 0 until f) {
              partRe[k] = fromRe[at + k * step]
              partIm[k] = fromIm[at + k * step]
            }
            for (j in 0 until f) {
              var sumRe = partRe[0]
              var sumIm = partIm[0]
              for (k in 1 until f) {
                val t = j * k % f * (n / f)
                sumRe += partRe[k] * cosines[t] - partIm[k] * sines[t]
                sumIm += partRe[k] * sines[t] + partIm[k] * cosines[t]
              }
              put(toRe, toIm, to + j * stride, sumRe, sumIm, j * p * stride)
            }
          }
        }
      }
      size = m
      stride *= f
      val r = fromRe; fromRe = toRe; toRe = r
      val i = fromIm; fromIm = toIm; toIm = i
    }
    if (fromRe !== re) {
      fromRe.copyInto(re)
      fromIm.copyInto(im)
    }
  }

  private fun put(re: FloatArray, im: FloatArray, at: Int, r: Float, i: Float, turn: Int) {
    if (turn == 0) {
      re[at] = r
      im[at] = i
    } else {
      re[at] = r * cosines[turn] - i * sines[turn]
      im[at] = r * sines[turn] + i * cosines[turn]
    }
  }
}
