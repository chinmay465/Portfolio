package com.chinmay465.nivant.audio

import java.util.concurrent.atomic.AtomicInteger
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class ParallelVoiceEngineTest {
  private fun ramp(frames: Int) = FloatArray(frames) { (it % 20_011) / 20_011f }

  private fun VoiceEngine.all(input: FloatArray, chunk: Int): FloatArray {
    var out = FloatArray(0)
    for (at in input.indices step chunk) out += run(input.copyOfRange(at, minOf(input.size, at + chunk)))
    return out + flush()
  }

  private fun engine(workers: Int = 4) =
    ParallelVoiceEngine(workers, partFrames = 9_600, runUpFrames = 2_400) { StreamingCleaner(FakeEngine(0.5f)) }

  @Test fun partsComeBackInOrderAndInPlace() {
    for (frames in listOf(0, 1, 500, 9_600, 9_601, 12_480, 100_003)) {
      val input = ramp(frames)
      val engine = engine()
      assertArrayEquals("$frames", FloatArray(frames) { input[it] * 0.5f }, engine.all(input, 1_024), 1e-6f)
      engine.release()
    }
  }

  @Test fun oneBigPieceWorksToo() {
    val input = ramp(70_000)
    val engine = engine(1)
    assertArrayEquals(FloatArray(70_000) { input[it] * 0.5f }, engine.all(input, 70_000), 1e-6f)
    engine.release()
  }

  @Test fun startsAfreshAfterReset() {
    val engine = engine()
    engine.run(ramp(33_000))
    engine.reset()
    val input = ramp(20_000)
    assertArrayEquals(FloatArray(20_000) { input[it] * 0.5f }, engine.all(input, 999), 1e-6f)
    engine.release()
  }

  @Test fun worksUnderTheMixer() {
    val input = ShortArray(60_000 * 2) { (it % 9_000 - 4_500).toShort() }
    val engine = engine()
    val mixer = VoiceMixer(engine, 2).apply { levels = CleanLevels(enabled = false) }
    var out = ShortArray(0)
    for (at in input.indices step 2_048) out += mixer.process(input.copyOfRange(at, minOf(input.size, at + 2_048)))
    out += mixer.finish()
    assertEquals(input.size, out.size)
    for (i in input.indices) assertTrue(Math.abs(input[i] - out[i]) <= 1)
    engine.release()
  }

  @Test fun usesNoMoreEnginesThanWorkers() {
    val made = AtomicInteger()
    val engine = ParallelVoiceEngine(3, 9_600, 2_400) { made.incrementAndGet(); StreamingCleaner(FakeEngine(1f)) }
    engine.all(ramp(200_000), 4_096)
    assertTrue("${made.get()}", made.get() in 1..3)
    engine.release()
  }
}
