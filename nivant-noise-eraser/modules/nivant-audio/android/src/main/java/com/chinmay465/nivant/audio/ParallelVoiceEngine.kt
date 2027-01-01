package com.chinmay465.nivant.audio

import java.util.ArrayDeque
import java.util.concurrent.Callable
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.ExecutionException
import java.util.concurrent.Executors
import java.util.concurrent.Future

/**
 * Cleans several parts of the sound at once, for saving, where the whole file is at hand.
 *
 * The model remembers what it has heard, so each part is given a run-up of the sound before it;
 * with a second or more the result is the same to the ear as cleaning in one go. Parts come out in
 * order and lined up with the input, so to [VoiceMixer] this is an engine without delay.
 */
class ParallelVoiceEngine(
  private val workers: Int,
  private val partFrames: Int = 12 * 48_000,
  private val runUpFrames: Int = 72_000,
  private val newEngine: () -> VoiceEngine,
) : VoiceEngine {
  override val latencyFrames = 0

  private val pool = Executors.newFixedThreadPool(workers) { Thread(it, "nivant-clean") }
  private val idle = ConcurrentLinkedQueue<VoiceEngine>()
  private val made = ConcurrentLinkedQueue<VoiceEngine>()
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

  fun release() {
    reset()
    pool.shutdownNow()
    // Native engines can only be freed once no thread is inside them.
    Thread({
      pool.awaitTermination(1, java.util.concurrent.TimeUnit.MINUTES)
      made.forEach { (it as? SherpaVoiceEngine)?.release() }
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
    val engine = idle.poll() ?: newEngine().also { made.add(it) }
    engine.reset()
    val out = FloatArray(frames)
    var at = -(engine.latencyFrames + before)
    fun take(voice: FloatArray) {
      for (v in voice) {
        if (at in 0 until frames) out[at] = v
        at++
      }
    }
    var i = 0
    while (i < input.size) {
      if (Thread.currentThread().isInterrupted) throw InterruptedException()
      val end = minOf(input.size, i + STEP)
      take(engine.run(input.copyOfRange(i, end)))
      i = end
    }
    take(engine.flush())
    idle.add(engine)
    return out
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
    private const val STEP = 1152
    private const val AFTER_FRAMES = 2880

    /** Leaves two cores for decoding, encoding and the phone itself. */
    fun workersFor(cores: Int) = (cores - 2).coerceIn(1, 6)
  }
}
