package com.chinmay465.nivant.audio

import android.content.Context
import android.media.MediaDataSource
import android.net.Uri
import android.os.ParcelFileDescriptor
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.inspector.MediaExtractorCompat
import java.io.Closeable
import java.io.FileInputStream
import java.io.FileNotFoundException
import java.io.IOException
import java.nio.ByteBuffer

/**
 * A file opened for taking samples out of it.
 *
 * Media3's extractor closes a content:// file as soon as it has read the header, and treats a
 * failed read as the end of the file. This keeps the file open and remembers a failed read, so a
 * copy is never cut short without anyone noticing: call [check] when the samples run out.
 */
@OptIn(UnstableApi::class)
internal class OpenMedia(context: Context, uri: Uri) : Closeable {
  private val file: ParcelFileDescriptor =
    context.contentResolver.openFileDescriptor(uri, "r") ?: throw FileNotFoundException(uri.toString())
  private val channel = FileInputStream(file.fileDescriptor).channel

  @Volatile private var failure: IOException? = null

  val extractor = MediaExtractorCompat(context)

  init {
    try {
      extractor.setDataSource(Source())
    } catch (e: Exception) {
      close()
      throw e
    }
  }

  fun check() {
    failure?.let { throw ExportFailure("unreadable", it) }
  }

  override fun close() {
    extractor.release()
    channel.close()
    file.close()
  }

  private inner class Source : MediaDataSource() {
    override fun readAt(position: Long, buffer: ByteArray, offset: Int, size: Int): Int = try {
      if (size == 0) 0 else channel.read(ByteBuffer.wrap(buffer, offset, size), position)
    } catch (e: IOException) {
      failure = e
      throw e
    }

    override fun getSize(): Long = file.statSize

    override fun close() = Unit
  }
}
