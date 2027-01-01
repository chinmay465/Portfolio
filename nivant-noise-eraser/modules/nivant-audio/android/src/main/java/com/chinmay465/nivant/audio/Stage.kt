package com.chinmay465.nivant.audio

import java.io.Closeable
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * One worker of an assembly line: does the work it is given in order, on its own thread. Giving
 * it work waits while [waiting] pieces are queued, and throws whatever went wrong in earlier work.
 */
internal class Stage(name: String, waiting: Int) : Closeable {
  private val queue = ArrayBlockingQueue<() -> Unit>(waiting)
  private val end: () -> Unit = {}
  private val unfinished = AtomicInteger()
  @Volatile private var failure: Throwable? = null
  @Volatile private var stopped = false

  private val thread = Thread({
    try {
      while (!stopped) {
        val work = queue.take()
        if (work === end) break
        work()
        unfinished.decrementAndGet()
      }
    } catch (e: Throwable) {
      // Being interrupted is how close() stops it.
      if (!stopped) failure = e
    }
  }, name).apply { start() }

  /** All work done. Also true once something failed; [finish] then says what. */
  val isIdle get() = failure != null || unfinished.get() == 0

  fun give(work: () -> Unit) {
    unfinished.incrementAndGet()
    put(work)
  }

  /** Waits for all work given so far. */
  fun finish() {
    put(end)
    thread.join()
    failure?.let { throw it }
  }

  override fun close() {
    stopped = true
    thread.interrupt()
    thread.join(5_000)
  }

  private fun put(work: () -> Unit) {
    while (true) {
      failure?.let { throw it }
      if (stopped) throw ExportCancelled()
      if (queue.offer(work, 100, TimeUnit.MILLISECONDS)) return
    }
  }
}
