package com.chinmay465.nivant.audio

import java.nio.ByteBuffer
import java.nio.channels.FileChannel

/**
 * Where each moment of an MKV or WebM sits in the file.
 *
 * Such files normally end with an index. One that was cut short or badly made has none, and
 * players then refuse to skip in it. This makes the index by hopping from block group ("cluster")
 * to block group and reading only the first few bytes of each.
 */
internal class MkvIndex(val timesUs: LongArray, val positions: LongArray) {
  companion object {
    private const val SEGMENT = 0x18538067L
    private const val INFO = 0x1549A966L
    private const val TIME_SCALE = 0x2AD7B1L
    private const val TRACKS = 0x1654AE6BL
    private const val TRACK = 0xAEL
    private const val TRACK_NUMBER = 0xD7L
    private const val TRACK_TYPE = 0x83L
    private const val CLUSTER = 0x1F43B675L
    private const val CLUSTER_TIME = 0xE7L
    private const val SIMPLE_BLOCK = 0xA3L
    private const val BLOCK_GROUP = 0xA0L
    private const val BLOCK = 0xA1L
    private const val REFERENCE = 0xFBL
    private val TOP_LEVEL = setOf(CLUSTER, INFO, TRACKS, 0x1C53BB6BL, 0x114D9B74L, 0x1254C367L, 0x1941A469L, 0x1043A770L)
    private const val UNKNOWN = -1L

    /** How far into a cluster to look for its first picture. */
    private const val BLOCKS_TO_TRY = 60
    private const val PATIENCE_NS = 20_000_000_000L

    /** Null when this isn't such a file or nothing useful was found. */
    fun build(file: FileChannel): MkvIndex? {
      val bytes = Bytes(file)
      val end = file.size()
      val giveUpAt = System.nanoTime() + PATIENCE_NS
      val first = bytes.element(0) ?: return null
      if (first.id != 0x1A45DFA3L || first.size == UNKNOWN) return null
      val segment = bytes.element(first.next) ?: return null
      if (segment.id != SEGMENT) return null

      var scale = 1_000_000L
      var video = UNKNOWN
      val times = ArrayList<Long>()
      val positions = ArrayList<Long>()
      val startsWithPicture = ArrayList<Boolean>()
      var at = segment.data
      while (at < end && System.nanoTime() < giveUpAt) {
        val e = bytes.element(at)
        if (e == null || (e.id !in TOP_LEVEL && e.id != 0xECL && e.id != 0xBFL)) {
          // Damaged here: pick up again at the next cluster.
          at = bytes.findCluster(at + 1, end) ?: break
          continue
        }
        when (e.id) {
          INFO -> bytes.children(e, end) { if (it.id == TIME_SCALE) scale = bytes.number(it) }
          TRACKS -> bytes.children(e, end) { track ->
            if (track.id == TRACK && video == UNKNOWN) {
              var number = 0L
              var type = 0L
              bytes.children(track, end) {
                if (it.id == TRACK_NUMBER) number = bytes.number(it)
                if (it.id == TRACK_TYPE) type = bytes.number(it)
              }
              if (type == 1L) video = number
            }
          }
          CLUSTER -> {
            val start = bytes.clusterStart(e, end, video)
            if (start != null) {
              times += start.time * scale / 1000
              positions += at
              startsWithPicture += start.key
            }
          }
        }
        at = if (e.size != UNKNOWN) e.next else bytes.endOfOpenCluster(e, end, giveUpAt)
      }
      return choose(times, positions, startsWithPicture)
    }

    // Starting at a full picture shows the right moment at once. If too few clusters do, use all:
    // the picture then catches up a moment after the sound.
    private fun choose(times: List<Long>, positions: List<Long>, full: List<Boolean>): MkvIndex? {
      if (times.size < 2) return null
      var keep = times.indices.filter { full[it] }
      val widest = keep.zipWithNext { a, b -> times[b] - times[a] }.maxOrNull() ?: Long.MAX_VALUE
      if (keep.size < times.size / 20 || widest > 60_000_000) keep = times.indices.toList()
      // Times have to climb; a damaged file may jump back.
      val rising = ArrayList<Int>()
      for (i in keep) if (rising.isEmpty() || times[i] > times[rising.last()]) rising += i
      if (rising.size < 2) return null
      return MkvIndex(
        LongArray(rising.size) { times[rising[it]] },
        LongArray(rising.size) { positions[rising[it]] },
      )
    }

    private class Element(val id: Long, val data: Long, val size: Long) {
      val next get() = data + size
    }

    private class Start(val time: Long, val key: Boolean)

    private class Bytes(private val file: FileChannel) {
      private val buffer: ByteBuffer = ByteBuffer.allocate(4096).limit(0) as ByteBuffer
      private var from = 0L

      /** The byte at [at], or -1 past the end. */
      fun get(at: Long): Int {
        if (at < from || at >= from + buffer.limit()) {
          buffer.clear()
          from = at
          while (buffer.hasRemaining()) if (file.read(buffer, from + buffer.position()) < 0) break
          buffer.flip()
          if (!buffer.hasRemaining()) return -1
        }
        return buffer.get((at - from).toInt()).toInt() and 0xFF
      }

      fun element(at: Long): Element? {
        val head = get(at)
        if (head <= 0) return null
        val idLength = Integer.numberOfLeadingZeros(head) - 23
        if (idLength > 4) return null
        var id = 0L
        for (i in 0 until idLength) id = id shl 8 or byte(at + i).toLong()
        val sizeAt = at + idLength
        val sizeHead = get(sizeAt)
        if (sizeHead <= 0) return null
        val length = Integer.numberOfLeadingZeros(sizeHead) - 23
        var size = (sizeHead and (0xFF shr length)).toLong()
        var ones = size == (0xFF shr length).toLong()
        for (i in 1 until length) {
          val b = byte(sizeAt + i)
          ones = ones && b == 0xFF
          size = size shl 8 or b.toLong()
        }
        return Element(id, sizeAt + length, if (ones) UNKNOWN else size)
      }

      fun number(e: Element): Long {
        var n = 0L
        for (i in 0 until minOf(e.size, 8L)) n = n shl 8 or byte(e.data + i).toLong()
        return n
      }

      fun children(parent: Element, end: Long, each: (Element) -> Unit) {
        val stop = if (parent.size == UNKNOWN) end else minOf(end, parent.next)
        var at = parent.data
        while (at < stop) {
          val e = element(at) ?: return
          if (e.size == UNKNOWN) return
          each(e)
          at = e.next
        }
      }

      /** The time of a cluster's first picture, or of the cluster if it has none near its start. */
      fun clusterStart(cluster: Element, end: Long, video: Long): Start? {
        val stop = if (cluster.size == UNKNOWN) end else minOf(end, cluster.next)
        var time = UNKNOWN
        var at = cluster.data
        var tries = 0
        while (at < stop && tries < BLOCKS_TO_TRY) {
          val e = element(at) ?: break
          if (e.size == UNKNOWN || e.id in TOP_LEVEL) break
          if (e.id == CLUSTER_TIME) time = number(e)
          if (e.id == SIMPLE_BLOCK && time != UNKNOWN) {
            tries++
            if (video == UNKNOWN) return Start(time, true)
            val block = block(e.data)
            if (block.track == video) return Start(time + block.time, block.flags and 0x80 != 0)
          }
          if (e.id == BLOCK_GROUP && time != UNKNOWN) {
            tries++
            if (video == UNKNOWN) return Start(time, true)
            var found: Block? = null
            var refers = false
            children(e, end) {
              if (it.id == BLOCK) found = block(it.data)
              if (it.id == REFERENCE) refers = true
            }
            found?.let { if (it.track == video) return Start(time + it.time, !refers) }
          }
          at = e.next
        }
        return if (time == UNKNOWN) null else Start(time, false)
      }

      private class Block(val track: Long, val time: Int, val flags: Int)

      private fun block(at: Long): Block {
        val head = byte(at)
        val length = (Integer.numberOfLeadingZeros(head) - 23).coerceIn(1, 8)
        var track = (head and (0xFF shr length)).toLong()
        for (i in 1 until length) track = track shl 8 or byte(at + i).toLong()
        val time = (byte(at + length) shl 8 or byte(at + length + 1)).toShort().toInt()
        return Block(track, time, byte(at + length + 2))
      }

      /** For a cluster that doesn't say how long it is. */
      fun endOfOpenCluster(cluster: Element, end: Long, giveUpAt: Long): Long {
        var at = cluster.data
        while (at < end && System.nanoTime() < giveUpAt) {
          val e = element(at) ?: return at
          if (e.id in TOP_LEVEL || e.size == UNKNOWN) return at
          at = e.next
        }
        return end
      }

      fun findCluster(start: Long, end: Long): Long? {
        var at = start
        val stop = minOf(end, start + 64L * 1024 * 1024)
        while (at < stop) {
          if (get(at) == 0x1F && get(at + 1) == 0x43 && get(at + 2) == 0xB6 && get(at + 3) == 0x75) return at
          at++
        }
        return null
      }

      private fun byte(at: Long) = maxOf(0, get(at))
    }
  }
}
