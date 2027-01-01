package com.chinmay465.nivant.audio

import android.content.Context
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.util.MediaFormatUtil
import androidx.media3.common.util.UnstableApi
import androidx.media3.container.Mp4OrientationData
import androidx.media3.inspector.MediaExtractorCompat
import androidx.media3.muxer.BufferInfo
import androidx.media3.muxer.Mp4Muxer
import androidx.media3.muxer.SeekableMuxerOutput
import java.io.FileOutputStream
import java.io.IOException
import java.nio.ByteBuffer

/**
 * Step 3 of saving: puts the cleaned sound beside the original picture in a new MP4.
 *
 * The picture is copied packet by packet. There is no video decoder or encoder anywhere in the
 * app's saving code, so it can't be changed or lose quality.
 */
@OptIn(UnstableApi::class)
internal class Reattacher(
  private val context: Context,
  private val isCancelled: () -> Boolean,
  private val onPosition: (Long) -> Unit,
) {
  /** Called before the long part starts, so a picture that can't be copied fails at once. */
  fun checkPicture(uri: Uri) = withPicture(uri) { _, _ -> }

  /** Returns the shape of the picture's pixels, which the MP4 writer can't note down itself. */
  fun write(uri: Uri, sound: CleanSound, hasPicture: Boolean, out: FileOutputStream): Float {
    var shape = 1f
    if (hasPicture) {
      withPicture(uri) { extractor, format ->
        shape = format.pixelWidthHeightRatio
        mux(extractor, format, sound, out)
      }
    } else {
      mux(null, null, sound, out)
    }
    return shape
  }

  private fun withPicture(uri: Uri, block: (MediaExtractorCompat, Format) -> Unit) {
    OpenMedia(context, uri).use { media ->
      val extractor = media.extractor
      val track = (0 until extractor.trackCount).first { SoundCleaner.mimeOf(extractor, it).startsWith("video/") }
      val format = MediaFormatUtil.createFormatFromMediaFormat(extractor.getTrackFormat(track))
      if (format.sampleMimeType !in Mp4Muxer.SUPPORTED_VIDEO_SAMPLE_MIME_TYPES) {
        throw ExportFailure("picture", IOException("The picture is ${format.sampleMimeType}"))
      }
      extractor.selectTrack(track)
      block(extractor, format)
      media.check()
    }
  }

  private fun mux(picture: MediaExtractorCompat?, format: Format?, sound: CleanSound, out: FileOutputStream) {
    val muxer = Mp4Muxer.Builder(InBigPieces(SeekableMuxerOutput.of(out))).build()
    var finished = false
    try {
      var videoTrack = -1
      if (format != null) {
        videoTrack = muxer.addTrack(format)
        muxer.addMetadataEntry(Mp4OrientationData(format.rotationDegrees))
      }
      val audioTrack = muxer.addTrack(sound.format)
      sound.file.inputStream().buffered(1 shl 16).use { aac ->
        var packet = 0
        var buffer = ByteBuffer.allocateDirect(1 shl 20)
        var hasVideo = picture != null && picture.sampleSize >= 0
        var videoUs = if (hasVideo) picture!!.sampleTime else 0L
        while (true) {
          if (isCancelled()) throw ExportCancelled()
          val hasAudio = packet < sound.sizes.size
          if (!hasVideo && !hasAudio) break
          if (hasVideo && (!hasAudio || videoUs <= sound.timeUs(packet))) {
            val size = picture!!.sampleSize.toInt()
            if (size > buffer.capacity()) buffer = ByteBuffer.allocateDirect(size + size / 2)
            buffer.clear()
            val read = picture.readSampleData(buffer, 0)
            buffer.position(0).limit(read)
            val key = picture.sampleFlags and C.BUFFER_FLAG_KEY_FRAME
            muxer.writeSampleData(videoTrack, buffer, BufferInfo(videoUs, read, key))
            onPosition(videoUs)
            hasVideo = picture.advance()
            if (hasVideo) videoUs = picture.sampleTime
          } else {
            val bytes = ByteArray(sound.sizes[packet])
            var got = 0
            while (got < bytes.size) {
              val n = aac.read(bytes, got, bytes.size - got)
              if (n < 0) throw ExportFailure("failed")
              got += n
            }
            val info = BufferInfo(sound.timeUs(packet), bytes.size, C.BUFFER_FLAG_KEY_FRAME)
            muxer.writeSampleData(audioTrack, ByteBuffer.wrap(bytes), info)
            packet++
          }
        }
      }
      finished = true
    } finally {
      // Closing writes the index. After a failure the file is thrown away, so its errors don't matter.
      if (finished) muxer.close() else runCatching { muxer.close() }
    }
  }
}

/** A film has a million packets. Writing them 4 MB at a time takes seconds, one by one a minute. */
@OptIn(UnstableApi::class)
private class InBigPieces(private val out: SeekableMuxerOutput) : SeekableMuxerOutput by out {
  private val held = ByteBuffer.allocateDirect(4 shl 20)
  private var start = out.position

  override fun write(src: ByteBuffer): Int {
    val size = src.remaining()
    if (size > held.remaining()) flush()
    if (size > held.capacity()) {
      while (src.hasRemaining()) out.write(src)
      start += size
    } else {
      held.put(src)
    }
    return size
  }

  override fun getPosition() = start + held.position()

  override fun setPosition(position: Long) {
    if (position == getPosition()) return
    flush()
    out.position = position
    start = position
  }

  override fun getSize(): Long {
    flush()
    return out.size
  }

  override fun truncate(size: Long) {
    flush()
    out.truncate(size)
    start = out.position
  }

  override fun close() {
    flush()
    out.close()
  }

  private fun flush() {
    held.flip()
    start += held.remaining()
    while (held.hasRemaining()) out.write(held)
    held.clear()
  }
}
