package com.chinmay465.nivant.audio

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Stands in for the model: hands back [keep] of the input, late, in uneven pieces. */
internal class FakeEngine(private val keep: Float, private val swallow: Int = 0) : VoiceEngine {
  override val latencyFrames = 1920
  private val held = ArrayDeque<Float>()
  private var seen = 0
  private var given = 0
  var resets = 0

  init { refill() }

  private fun refill() {
    held.clear()
    repeat(latencyFrames) { held.add(0f) }
    seen = 0
    given = 0
  }

  override fun run(mono: FloatArray): FloatArray {
    mono.forEach { held.add(it * keep) }
    seen += mono.size
    val ready = seen / 480 * 480 - given
    given += ready
    return FloatArray(ready) { held.removeFirst() }
  }

  override fun flush(): FloatArray {
    val n = (seen - given - swallow).coerceAtLeast(0)
    given += n
    return FloatArray(n) { held.removeFirst() }
  }

  override fun reset() {
    resets++
    refill()
  }
}

class VoiceMixerTest {
  private fun tone(frames: Int, channels: Int, level: Double = 0.5) = ShortArray(frames * channels) {
    (sin(2 * PI * 440 * (it / channels) / 48_000 + (it % channels)) * level * 32767).toInt().toShort()
  }

  private fun VoiceMixer.runAll(input: ShortArray, channels: Int, chunk: Int = 1024): ShortArray {
    var out = ShortArray(0)
    var at = 0
    while (at < input.size) {
      val end = minOf(input.size, at + chunk * channels)
      out += process(input.copyOfRange(at, end))
      at = end
    }
    return out + finish()
  }

  private fun assertClose(expected: ShortArray, actual: ShortArray, by: Int) {
    assertEquals(expected.size, actual.size)
    for (i in expected.indices) {
      assertTrue("sample $i: ${expected[i]} vs ${actual[i]}", abs(expected[i] - actual[i]) <= by)
    }
  }

  @Test fun originalIsTheInputInSync() {
    val input = tone(50_123, 2)
    val mixer = VoiceMixer(FakeEngine(0.4f), 2).apply { levels = CleanLevels(enabled = false) }
    assertClose(input, mixer.runAll(input, 2), 1)
  }

  @Test fun originalKeepsLoudPeaks() {
    val input = tone(9_600, 2, level = 1.0)
    val mixer = VoiceMixer(FakeEngine(0.4f), 2).apply { levels = CleanLevels(enabled = false) }
    assertClose(input, mixer.runAll(input, 2), 1)
  }

  @Test fun fullStrengthLeavesOnlyVoice() {
    val input = tone(20_000, 1)
    val mixer = VoiceMixer(FakeEngine(0.5f), 1).apply { levels = CleanLevels(strength = 100f) }
    val out = mixer.runAll(input, 1)
    assertClose(ShortArray(40_000) { (input[it / 2] / 2).toShort() }, out, 2)
  }

  @Test fun outputLengthMatchesForAnyChunkSize() {
    for (chunk in listOf(1, 7, 480, 4096, 100_000)) {
      val out = VoiceMixer(FakeEngine(1f), 2).runAll(tone(9_601, 2), 2, chunk)
      assertEquals("chunk $chunk", 9_601 * 2, out.size)
    }
  }

  @Test fun anEngineThatEndsShortLosesNoAudio() {
    val out = VoiceMixer(FakeEngine(1f, swallow = 2_000), 2).runAll(tone(9_601, 2), 2)
    assertEquals(9_601 * 2, out.size)
  }

  @Test fun surroundBecomesStereoWithDialogueInBothEars() {
    val frames = 4_800
    val input = ShortArray(frames * 6) { if (it % 6 == 2) 10_000 else 0 }
    val out = VoiceMixer(FakeEngine(1f), 6).runAll(input, 6)
    assertEquals(frames * 2, out.size)
    assertEquals(4_242.0, out[2_000].toDouble(), 3.0)
    assertEquals(out[2_000], out[2_001])
  }

  @Test fun seekingStartsClean() {
    val engine = FakeEngine(0.4f)
    val mixer = VoiceMixer(engine, 2).apply { levels = CleanLevels(enabled = false) }
    mixer.process(tone(5_000, 2))
    mixer.reset()
    val input = tone(9_600, 2, level = 0.2)
    assertClose(input, mixer.runAll(input, 2), 1)
    assertEquals(1, engine.resets)
  }

  @Test fun boostNeverWraps() {
    val input = tone(9_600, 1, level = 1.0)
    val mixer = VoiceMixer(FakeEngine(1f), 1).apply { levels = CleanLevels(voiceBoostDb = 12f) }
    val out = mixer.runAll(input, 1)
    for (i in input.indices) {
      if (abs(input[i].toInt()) > 3_000) assertTrue(out[i * 2] * input[i] > 0)
    }
  }

  @Test fun levelsMapToGains() {
    assertEquals(0f, CleanLevels(strength = 100f).backgroundGain)
    assertEquals(1f, CleanLevels(strength = 0f).backgroundGain)
    assertEquals(1f, CleanLevels(enabled = false, strength = 100f, voiceBoostDb = 9f).voiceGain)
    assertEquals(3.98f, CleanLevels(voiceBoostDb = 40f).voiceGain, 0.01f)
  }

  @Test fun fifoKeepsOrderWhileGrowing() {
    val fifo = FloatFifo()
    fifo.push(FloatArray(10_000) { it.toFloat() })
    repeat(9_000) { fifo.pop() }
    fifo.push(FloatArray(40_000) { 10_000f + it })
    assertArrayEquals(
      FloatArray(41_000) { 9_000f + it },
      FloatArray(fifo.size) { fifo.pop() },
      0f,
    )
  }
}
