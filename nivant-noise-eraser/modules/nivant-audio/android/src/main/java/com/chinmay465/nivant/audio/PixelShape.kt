package com.chinmay465.nivant.audio

import java.io.IOException
import java.nio.ByteBuffer
import java.nio.channels.FileChannel
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Some videos have pixels that aren't square, and would look squeezed if that were lost. The MP4
 * writer always notes down "square", so this corrects the note in the finished file.
 */
internal object PixelShape {
  fun isSquare(ratio: Float) = abs(ratio - 1f) < 0.004f

  /** [ratio] is a pixel's width over its height. */
  fun write(input: FileChannel, output: FileChannel, ratio: Float) {
    val movie = find(input, 0, input.size(), "moov") ?: throw IOException("The new file has no index")
    var at = movie.first
    while (true) {
      val track = find(input, at, movie.second, "trak") ?: throw IOException("The new file has no picture")
      at = track.second
      val table = listOf("mdia", "minf", "stbl", "stsd").fold(track as Pair<Long, Long>?) { box, name ->
        box?.let { find(input, it.first, it.second, name) }
      } ?: continue
      // Inside: a count, then one entry whose own boxes start after 78 bytes of picture details.
      val entry = table.first + 8
      val note = find(input, entry + 8 + 78, entry + size(input, entry), "pasp") ?: continue
      put(output, note.first, (ratio * 10_000).roundToInt(), 10_000)
      // The track's own display width, for players that go by that.
      find(input, track.first, track.second, "tkhd")?.let {
        val width = read(input, it.second - 8, 4).int ushr 16
        output.write(ByteBuffer.allocate(4).putInt((width * ratio).roundToInt() shl 16).flip() as ByteBuffer, it.second - 8)
      }
      return
    }
  }

  /** Start and end of the contents of the first box called [name] between two places. */
  private fun find(input: FileChannel, from: Long, to: Long, name: String): Pair<Long, Long>? {
    var at = from
    while (at + 8 <= to) {
      val head = read(input, at, 8)
      val short = head.int.toLong() and 0xFFFFFFFFL
      val kind = ByteArray(4).also { head.get(it) }.toString(Charsets.ISO_8859_1)
      val long = short == 1L
      val size = if (long) read(input, at + 8, 8).long else if (short == 0L) to - at else short
      if (size < 8) return null
      if (kind == name) return (at + if (long) 16 else 8) to (at + size)
      at += size
    }
    return null
  }

  private fun size(input: FileChannel, at: Long) = read(input, at, 4).int.toLong() and 0xFFFFFFFFL

  private fun read(input: FileChannel, at: Long, count: Int): ByteBuffer {
    val buffer = ByteBuffer.allocate(count)
    while (buffer.hasRemaining()) if (input.read(buffer, at + buffer.position()) < 0) throw IOException("Cut short")
    buffer.flip()
    return buffer
  }

  private fun put(output: FileChannel, at: Long, a: Int, b: Int) {
    val buffer = ByteBuffer.allocate(8).putInt(a).putInt(b)
    buffer.flip()
    output.write(buffer, at)
  }
}
