package com.chinmay465.nivant.audio

import java.io.Closeable
import java.util.ArrayDeque
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.ExecutionException
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.TimeUnit

/**
 * Cleans several parts of the sound at once, for saving, where the whole file is at hand.
 *
 * The model remembers what it has heard, so each part is given a run-up of the sound before it;
 * with a second or more the joins can't be heard. Parts come out in
 * order and lined up with the input, so to [VoiceMixer] this is an engine without delay.
 */
class ParallelVoiceEngine(
  private val workers: Int,
  private val partFrames: Int = 8 * 48_000,
  private val runUpFrames: Int = 72_000,
  private val newCleaner: () -> PartCleaner,
) : VoiceEngine {
  override val latencyFrames = 0

  private val pool = Executors.newFixedThreadPool(workers) { Thread(it, "nivant-clean") }
  private val idle = ConcurrentLinkedQueue<PartCleaner>()
  private val made = ConcurrentLinkedQueue<PartCleaner>()
  private val parts = ArrayDeque<Future<FloatArray>>()

  // The run-up, then the part being collected, then the little the model needs to hear after it.
  private var held = FloatArray(0)
  private var heldFrames = 0
  private var runUp = 0

  override fun run(mono: FloatArray): FloatArray {
    append(mono)
    while (heldFrames >= runUp + partFrames + AFTER_FRAMES) submit(partFrames)
    return collect(all = false)
  }

  override fun flush(): FloatArray {
    while (heldFrames > runUp) submit(minOf(partFrames, heldFrames - runUp))
    return collect(all = true)
  }

  override fun reset() {
    parts.forEach { it.cancel(false) }
    parts.clear()
    heldFrames = 0
    runUp = 0
  }

  /** [last] runs once no thread is cleaning any more, when native things can be freed. */
  fun release(last: () -> Unit = {}) {
    reset()
    pool.shutdown()
    Thread({
      pool.awaitTermination(1, TimeUnit.MINUTES)
      made.forEach { (it as? Closeable)?.close() }
      last()
    }, "nivant-release").start()
  }

  private fun append(mono: FloatArray) {
    val needed = heldFrames + mono.size
    if (needed > held.size) held = held.copyOf(maxOf(needed, held.size * 2, partFrames + runUpFrames))
    mono.copyInto(held, heldFrames)
    heldFrames = needed
  }

  private fun submit(frames: Int) {
    val before = runUp
    val end = minOf(heldFrames, before + frames + AFTER_FRAMES)
    // Zeros stand in for what comes after the end of the file.
    val input = held.copyOf(end).copyOf(before + frames + AFTER_FRAMES)
    parts.add(pool.submit(Callable { clean(input, before, frames) }))
    val done = before + frames
    val keepFrom = maxOf(0, done - runUpFrames)
    held.copyInto(held, 0, keepFrom, heldFrames)
    heldFrames -= keepFrom
    runUp = done - keepFrom
  }

  private fun clean(input: FloatArray, before: Int, frames: Int): FloatArray {
    val cleaner = idle.poll() ?: newCleaner().also { made.add(it) }
    val voice = cleaner.clean(input)
    idle.add(cleaner)
    return voice.copyOfRange(before, before + frames)
  }

  // Waits only when every worker has its next part queued, which also bounds memory.
  private fun collect(all: Boolean): FloatArray {
    val ready = ArrayList<FloatArray>()
    while (parts.isNotEmpty() && (all || parts.size > workers + 1 || parts.peek()!!.isDone)) {
      ready += try {
        parts.poll()!!.get()
      } catch (e: ExecutionException) {
        throw e.cause ?: e
      }
    }
    if (ready.size == 1) return ready[0]
    val joined = FloatArray(ready.sumOf { it.size })
    var at = 0
    for (part in ready) {
      part.copyInto(joined, at)
      at += part.size
    }
    return joined
  }

  companion object {
    private const val AFTER_FRAMES = 2880

    /** Leaves one core for decoding, encoding and the phone itself. */
    fun workersFor(cores: Int) = (cores - 1).coerceIn(1, 7)
  }
}

/** Cleans a part with an engine made for live sound, and lines the result up with the input. */
internal class StreamingCleaner(private val engine: VoiceEngine) : PartCleaner, Closeable {
  override fun clean(mono: FloatArray): FloatArray {
    engine.reset()
    val out = FloatArray(mono.size)
    var at = -engine.latencyFrames
    fun take(voice: FloatArray) {
      for (v in voice) {
        if (at in out.indices) out[at] = v
        at++
      }
    }
    for (i in mono.indices step STEP) take(engine.run(mono.copyOfRange(i, minOf(mono.size, i + STEP))))
    take(engine.flush())
    return out
  }

  override fun close() {
    (engine as? Closeable)?.close()
  }

  private companion object {
    const val STEP = 1152
  }
}
