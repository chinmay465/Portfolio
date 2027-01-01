package com.chinmay465.nivant.audio

import java.io.File
import java.io.RandomAccessFile
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MkvIndexTest {
  private fun bytes(vararg values: Int) = ByteArray(values.size) { values[it].toByte() }
  private fun element(id: ByteArray, body: ByteArray) =
    id + bytes(0x10 or (body.size shr 24), body.size shr 16, body.size shr 8, body.size) + body

  private val cluster = bytes(0x1F, 0x43, 0xB6, 0x75)
  private val head = element(bytes(0x1A, 0x45, 0xDF, 0xA3), ByteArray(5))
  private val tracks = element(
    bytes(0x16, 0x54, 0xAE, 0x6B),
    element(bytes(0xAE), element(bytes(0xD7), bytes(2)) + element(bytes(0x83), bytes(2))) +
      element(bytes(0xAE), element(bytes(0xD7), bytes(1)) + element(bytes(0x83), bytes(1))),
  )

  private fun block(track: Int, time: Int, key: Boolean) =
    element(bytes(0xA3), bytes(0x80 or track, time shr 8, time, if (key) 0x80 else 0) + ByteArray(300))

  private fun group(seconds: Int, key: Boolean) = element(
    cluster,
    element(bytes(0xE7), bytes(seconds * 1000 shr 8, seconds * 1000)) + block(2, 0, true) + block(1, 40, key),
  )

  private fun build(body: ByteArray): MkvIndex? {
    val file = File.createTempFile("index", ".mkv")
    file.writeBytes(head + element(bytes(0x18, 0x53, 0x80, 0x67), tracks + body))
    return RandomAccessFile(file, "r").use { MkvIndex.build(it.channel) }.also { file.delete() }
  }

  @Test fun findsPlacesThatStartWithAFullPicture() {
    val index = build(group(0, true) + group(5, false) + group(10, true) + group(20, true))!!
    assertArrayEquals(longArrayOf(40_000, 10_040_000, 20_040_000), index.timesUs)
    val start = head.size + 8L + tracks.size
    assertArrayEquals(LongArray(3) { start + (if (it == 0) 0 else it + 1) * group(0, true).size }, index.positions)
  }

  @Test fun usesEveryPlaceWhenFullPicturesAreRare() {
    assertEquals(4, build(group(0, true) + group(5, false) + group(10, false) + group(15, false))!!.timesUs.size)
  }

  @Test fun carriesOnAfterDamage() {
    val index = build(group(0, true) + bytes(0xFF, 0xFF, 1, 2, 3, 0x1F, 0x43, 9) + group(10, true) + group(20, true))!!
    assertEquals(3, index.timesUs.size)
  }

  @Test fun otherFilesHaveNoIndex() {
    val file = File.createTempFile("other", ".mp4").apply { writeBytes(ByteArray(5_000) { it.toByte() }) }
    assertNull(RandomAccessFile(file, "r").use { MkvIndex.build(it.channel) })
    file.delete()
  }
}
