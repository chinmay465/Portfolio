package com.chinmay465.nivant.audio

import android.content.ContentValues
import android.content.Context
import android.media.MediaCodecList
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Environment
import android.provider.MediaStore
import android.provider.OpenableColumns
import java.io.File
import java.io.IOException

internal data class MediaDetails(
  val name: String,
  val sizeBytes: Long?,
  val durationMs: Long?,
  val videoMime: String?,
  val audioMime: String?,
  val audioPlayable: Boolean,
)

internal data class SavedCopy(val uri: Uri, val name: String, val folder: String)

internal object MediaFiles {
  fun inspect(context: Context, uri: Uri): MediaDetails {
    val (name, size) = nameAndSize(context, uri)
    var videoMime: String? = null
    var audioMime: String? = null
    var audioPlayable = false
    var durationUs = -1L
    val extractor = MediaExtractor()
    try {
      extractor.setDataSource(context, uri, null)
      for (i in 0 until extractor.trackCount) {
        val format = extractor.getTrackFormat(i)
        val mime = format.getString(MediaFormat.KEY_MIME) ?: continue
        if (format.containsKey(MediaFormat.KEY_DURATION)) {
          durationUs = maxOf(durationUs, format.getLong(MediaFormat.KEY_DURATION))
        }
        if (mime.startsWith("video/") && videoMime == null) videoMime = mime
        if (mime.startsWith("audio/")) {
          if (audioMime == null) audioMime = mime
          if (hasDecoder(mime)) audioPlayable = true
        }
      }
    } finally {
      extractor.release()
    }
    return MediaDetails(
      name = name,
      sizeBytes = size,
      durationMs = if (durationUs > 0) durationUs / 1000 else durationFromMetadata(context, uri),
      videoMime = videoMime,
      audioMime = audioMime,
      audioPlayable = audioPlayable,
    )
  }

  // By type only: a full format can be refused over a detail such as an odd bit rate.
  private fun hasDecoder(mime: String) =
    mime == MediaFormat.MIMETYPE_AUDIO_RAW ||
      MediaCodecList(MediaCodecList.REGULAR_CODECS).codecInfos.any { codec ->
        !codec.isEncoder && codec.supportedTypes.any { it.equals(mime, ignoreCase = true) }
      }

  private fun durationFromMetadata(context: Context, uri: Uri): Long? {
    val retriever = MediaMetadataRetriever()
    return try {
      retriever.setDataSource(context, uri)
      retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull()
    } catch (_: RuntimeException) {
      null
    } finally {
      retriever.release()
    }
  }

  private fun nameAndSize(context: Context, uri: Uri): Pair<String, Long?> {
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
    try {
      context.contentResolver.query(uri, columns, null, null, null)?.use { c ->
        if (c.moveToFirst()) {
          val name = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            .takeIf { it >= 0 && !c.isNull(it) }?.let(c::getString)
          val size = c.getColumnIndex(OpenableColumns.SIZE)
            .takeIf { it >= 0 && !c.isNull(it) }?.let(c::getLong)?.takeIf { it > 0 }
          return (name ?: uri.lastPathSegment ?: "video") to size
        }
      }
    } catch (_: RuntimeException) {
      // Some providers refuse the query but still let the file be read.
    }
    return (uri.lastPathSegment ?: "video") to null
  }

  /** "Trek vlog.mkv" becomes "Trek vlog (Nivant).mp4". */
  fun copyName(original: String, extension: String): String {
    val base = original.substringBeforeLast('.', original)
      .replace(Regex("[\\\\/:*?\"<>|\\p{Cntrl}]"), " ").trim().ifEmpty { "video" }.take(100)
    return "$base (Nivant).$extension"
  }

  /** Copies a finished export into the phone's own Movies or Music folder. */
  fun publish(
    context: Context,
    file: File,
    name: String,
    isVideo: Boolean,
    onProgress: (Float) -> Unit,
    isCancelled: () -> Boolean,
  ): SavedCopy {
    val parent = if (isVideo) Environment.DIRECTORY_MOVIES else Environment.DIRECTORY_MUSIC
    val folder = "$parent/Nivant"
    val collection = if (isVideo) {
      MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    } else {
      MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
    }
    val resolver = context.contentResolver
    val target = resolver.insert(
      collection,
      ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, name)
        put(MediaStore.MediaColumns.MIME_TYPE, if (isVideo) "video/mp4" else "audio/mp4")
        put(MediaStore.MediaColumns.RELATIVE_PATH, folder)
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      },
    ) ?: throw IOException("The media library refused the new file")
    try {
      val total = file.length().coerceAtLeast(1)
      resolver.openOutputStream(target).use { out ->
        if (out == null) throw IOException("The new file can't be written")
        file.inputStream().use { input ->
          val buffer = ByteArray(1 shl 20)
          var copied = 0L
          while (true) {
            if (isCancelled()) throw InterruptedException("cancelled")
            val n = input.read(buffer)
            if (n < 0) break
            out.write(buffer, 0, n)
            copied += n
            onProgress(copied.toFloat() / total)
          }
        }
      }
      resolver.update(
        target,
        ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) },
        null,
        null,
      )
    } catch (e: Exception) {
      resolver.delete(target, null, null)
      throw e
    }
    // Android may have added "(1)" to keep an older copy.
    val savedName = nameAndSize(context, target).first
    return SavedCopy(target, savedName, folder)
  }
}
