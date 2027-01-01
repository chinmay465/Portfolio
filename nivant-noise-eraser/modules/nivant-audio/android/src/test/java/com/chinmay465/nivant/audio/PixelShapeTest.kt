package com.chinmay465.nivant.audio

import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PixelShapeTest {
  private fun box(name: String, vararg parts: ByteArray): ByteArray {
    val size = 8 + parts.sumOf { it.size }
    return ByteBuffer.allocate(size).putInt(size).put(name.toByteArray()).apply { parts.forEach { put(it) } }.array()
  }

  private fun ints(vararg values: Int) = ByteBuffer.allocate(values.size * 4).apply { values.forEach { putInt(it) } }.array()

  @Test fun correctsTheShapeAndWidth() {
    val picture = box("avc1", ByteArray(78), box("avcC", ByteArray(20)), box("pasp", ints(65_536, 65_536)))
    val sound = box("trak", box("mdia", box("minf", box("stbl", box("stsd", ints(0, 1), box("mp4a", ByteArray(28)))))))
    val track = box(
      "trak",
      box("tkhd", ByteArray(20), ints(720 shl 16, 576 shl 16)),
      box("mdia", box("minf", box("stbl", box("stsd", ints(0, 1), picture)))),
    )
    val file = File.createTempFile("shape", ".mp4").apply { writeBytes(box("ftyp", ByteArray(4)) + box("moov", sound, track)) }
    RandomAccessFile(file, "rw").use { PixelShape.write(it.channel, it.channel, 1.5f) }
    val after = ByteBuffer.wrap(file.readBytes())
    val text = file.readBytes().toString(Charsets.ISO_8859_1)
    assertEquals(15_000, after.getInt(text.indexOf("pasp") + 4))
    assertEquals(10_000, after.getInt(text.indexOf("pasp") + 8))
    assertEquals(1080 shl 16, after.getInt(text.indexOf("tkhd") + 4 + 20))
    assertEquals(576 shl 16, after.getInt(text.indexOf("tkhd") + 4 + 24))
    file.delete()
  }

  @Test fun roundingIsNotAShape() {
    assertTrue(PixelShape.isSquare(1.002f))
    assertFalse(PixelShape.isSquare(1.0667f))
  }
}
