package com.chinmay465.nivant.audio

import android.content.Context
import android.net.Uri
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.media3.extractor.DefaultExtractorsFactory
import androidx.media3.extractor.Extractor
import androidx.media3.extractor.ExtractorOutput
import androidx.media3.extractor.ExtractorsFactory
import androidx.media3.extractor.ForwardingExtractor
import androidx.media3.extractor.ForwardingExtractorOutput
import androidx.media3.extractor.SeekMap
import androidx.media3.extractor.SeekPoint
import androidx.media3.extractor.mkv.MatroskaExtractor
import androidx.media3.extractor.text.SubtitleParser
import java.io.FileInputStream
import java.io.IOException

/** The player's usual file readers, except that an MKV without an index can be skipped through. */
@OptIn(UnstableApi::class)
internal class SkippableExtractors(private val context: Context) : ExtractorsFactory {
  private val usual = DefaultExtractorsFactory()

  override fun setSubtitleParserFactory(subtitleParserFactory: SubtitleParser.Factory): ExtractorsFactory {
    usual.setSubtitleParserFactory(subtitleParserFactory)
    return this
  }

  override fun createExtractors(): Array<Extractor> = usual.createExtractors()

  override fun createExtractors(uri: Uri, responseHeaders: Map<String, List<String>>): Array<Extractor> =
    usual.createExtractors(uri, responseHeaders).map { extractor ->
      if (extractor.underlyingImplementation is MatroskaExtractor) Indexed(extractor, uri) else extractor
    }.toTypedArray()

  private inner class Indexed(extractor: Extractor, private val uri: Uri) : ForwardingExtractor(extractor) {
    override fun init(output: ExtractorOutput) = super.init(object : ForwardingExtractorOutput(output) {
      override fun seekMap(seekMap: SeekMap) {
        // Called while the file is being loaded, off the main thread, so there is time to look.
        super.seekMap(if (seekMap.isSeekable) seekMap else index(seekMap.durationUs) ?: seekMap)
      }
    })

    private fun index(durationUs: Long): SeekMap? = try {
      val began = System.nanoTime()
      context.contentResolver.openFileDescriptor(uri, "r")?.use { file ->
        FileInputStream(file.fileDescriptor).channel.use { MkvIndex.build(it) }
      }?.let {
        Log.i("NivantIndex", "${it.positions.size} places found in ${(System.nanoTime() - began) / 1_000_000} ms")
        Places(it, durationUs)
      }
    } catch (e: IOException) {
      null
    } catch (e: RuntimeException) {
      null
    }
  }

  private class Places(private val index: MkvIndex, private val lengthUs: Long) : SeekMap {
    override fun isSeekable() = true
    override fun getDurationUs() = lengthUs

    override fun getSeekPoints(timeUs: Long): SeekMap.SeekPoints {
      val found = index.timesUs.binarySearch(timeUs)
      val at = (if (found >= 0) found else -found - 2).coerceIn(0, index.timesUs.size - 1)
      val here = SeekPoint(index.timesUs[at], index.positions[at])
      if (here.timeUs >= timeUs || at == index.timesUs.size - 1) return SeekMap.SeekPoints(here)
      return SeekMap.SeekPoints(here, SeekPoint(index.timesUs[at + 1], index.positions[at + 1]))
    }
  }
}
