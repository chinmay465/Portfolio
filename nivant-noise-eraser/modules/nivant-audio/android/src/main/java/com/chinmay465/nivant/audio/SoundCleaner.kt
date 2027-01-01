package com.chinmay465.nivant.audio

import android.content.Context
import android.media.AudioFormat as PlatformAudioFormat
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.Format
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.SonicAudioProcessor
import androidx.media3.common.util.MediaFormatUtil
import androidx.media3.common.util.UnstableApi
import androidx.media3.inspector.MediaExtractorCompat
import java.io.BufferedOutputStream
import java.io.File
import java.io.IOException
import java.io.OutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Which model to save with. AUTO takes the better one if this phone would be done in a few minutes. */
internal enum class SaveModel {
  AUTO, BETTER, FAST;

  companion object {
    fun of(name: String?) = entries.find { it.name.equals(name, ignoreCase = true) } ?: AUTO
  }
}

/** Why a save stopped; [code] is one of types.ts's ExportErrorCode. */
internal class ExportFailure(val code: String, cause: Throwable? = null) : Exception(code, cause)

internal class ExportCancelled : Exception()

/** Cleaned AAC sound in a plain file, one entry in [sizes] per 1024-frame packet. */
internal class CleanSound(val file: File, val format: Format, val sizes: IntArray, private val firstUs: Long) {
  fun timeUs(packet: Int) = firstUs + packet * 1024L * 1_000_000 / SherpaVoiceEngine.SAMPLE_RATE
}

/**
 * Step 1 and 2 of saving: takes the sound out of a file, cleans it and encodes it.
 *
 * Reading, mixing and encoding each have their own thread, and the cleaning in the middle has
 * all but one of the phone's cores.
 */
@OptIn(UnstableApi::class)
internal class SoundCleaner(
  private val context: Context,
  private val levels: CleanLevels,
  private val isCancelled: () -> Boolean,
  private val onPosition: (Long) -> Unit,
) {
  /** Whether the last [clean] used the fast model. */
  var usedFast = false
    private set

  fun clean(uri: Uri, audioTrack: Int, durationMs: Long, choice: SaveModel, out: File): CleanSound {
    val workers = ParallelVoiceEngine.workersFor(Runtime.getRuntime().availableProcessors())
    val media = OpenMedia(context, uri)
    val extractor = media.extractor
    var decoder: MediaCodec? = null
    var encoder: AacFile? = null
    var engine: ParallelVoiceEngine? = null
    var fast: NativeDeepFilterNet? = null
    val mixing = Stage("nivant-mix", 64)
    val encoding = Stage("nivant-encode", 3)
    try {
      val sounds = (0 until extractor.trackCount).filter { mimeOf(extractor, it).startsWith("audio/") }
      val track = sounds.getOrNull(audioTrack) ?: sounds.firstOrNull() ?: throw ExportFailure("no-audio")
      extractor.selectTrack(track)
      decoder = openDecoder(extractor.getTrackFormat(track))
      encoder = AacFile(out)
      usedFast = when (choice) {
        SaveModel.BETTER -> false
        SaveModel.FAST -> true
        SaveModel.AUTO -> !fitsTheBestModel(durationMs, workers)
      }
      engine = if (!usedFast) {
        ParallelVoiceEngine(workers) { StreamingCleaner(SherpaVoiceEngine(context.assets)) }
      } else {
        val net = NativeDeepFilterNet.from(context.assets).also { fast = it }
        ParallelVoiceEngine(workers) { DeepFilterCleaner(net) }
      }
      return decodeAll(extractor, decoder, Chain(engine, encoder, encoding), mixing, encoding, encoder, media::check)
    } finally {
      mixing.close()
      encoding.close()
      decoder?.release()
      encoder?.release()
      val net = fast
      engine?.release { net?.close() } ?: net?.close()
      media.close()
    }
  }

  /**
   * The best model removes a little more noise but takes over ten times as long. Times it on this
   * phone for a moment, and uses it only if the whole file would be done in a few minutes.
   */
  private fun fitsTheBestModel(durationMs: Long, workers: Int): Boolean {
    if (durationMs <= 0) return false
    // Even the quickest phone isn't this quick, so there is no need to time it.
    if (durationMs > HOPELESS_MS) return false
    val cleaner = StreamingCleaner(SherpaVoiceEngine(context.assets))
    try {
      val second = FloatArray(SherpaVoiceEngine.SAMPLE_RATE) { ((it * 7919L) % 2000 - 1000) / 20_000f }
      cleaner.clean(second)
      val began = System.nanoTime()
      cleaner.clean(second)
      val timesRealTime = 1e9 / (System.nanoTime() - began)
      // The cores aren't all equally fast, and each part is cleaned with a run-up.
      return durationMs / (timesRealTime * workers * 0.6) < BEST_MODEL_MS
    } finally {
      cleaner.close()
    }
  }

  private fun openDecoder(format: MediaFormat): MediaCodec {
    format.setInteger(MediaFormat.KEY_PCM_ENCODING, PlatformAudioFormat.ENCODING_PCM_16BIT)
    val mime = format.getString(MediaFormat.KEY_MIME)!!
    if (mime == "audio/eac3-joc") format.setString(MediaFormat.KEY_MIME, MediaFormat.MIMETYPE_AUDIO_EAC3)
    try {
      val codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
      try {
        codec.configure(format, null, null, 0)
        codec.start()
      } catch (e: RuntimeException) {
        codec.release()
        throw e
      }
      return codec
    } catch (e: IOException) {
      throw ExportFailure("unsupported", e)
    } catch (e: RuntimeException) {
      throw ExportFailure("unsupported", e)
    }
  }

  private fun decodeAll(
    extractor: MediaExtractorCompat,
    decoder: MediaCodec,
    chain: Chain,
    mixing: Stage,
    encoding: Stage,
    encoder: AacFile,
    checkRead: () -> Unit,
  ): CleanSound {
    val info = MediaCodec.BufferInfo()
    var inputEnded = false
    var firstUs = C.TIME_UNSET
    // Sound decoded since firstUs, to notice holes in the recording.
    var heardUs = 0.0
    var rate = 0
    var channels = 0
    var sampleType = PlatformAudioFormat.ENCODING_PCM_16BIT
    while (true) {
      if (isCancelled()) throw ExportCancelled()
      if (!inputEnded) {
        val slot = decoder.dequeueInputBuffer(0)
        if (slot >= 0) {
          val buffer = decoder.getInputBuffer(slot)!!
          val size = extractor.readSampleData(buffer, 0)
          if (size < 0) {
            decoder.queueInputBuffer(slot, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
            inputEnded = true
          } else {
            decoder.queueInputBuffer(slot, 0, size, extractor.sampleTime, 0)
            extractor.advance()
          }
        }
      }
      val slot = decoder.dequeueOutputBuffer(info, 2_000)
      if (slot == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
        val format = decoder.outputFormat
        rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        sampleType = format.getInteger(MediaFormat.KEY_PCM_ENCODING, PlatformAudioFormat.ENCODING_PCM_16BIT)
        val newRate = rate
        val newChannels = channels
        mixing.give { chain.configure(newRate, newChannels) }
      }
      if (slot < 0) continue
      if (info.size > 0) {
        val buffer = decoder.getOutputBuffer(slot)!!
        buffer.position(info.offset).limit(info.offset + info.size)
        val samples = toShorts(buffer.order(ByteOrder.nativeOrder()), sampleType)
        if (firstUs == C.TIME_UNSET) firstUs = info.presentationTimeUs
        val holeUs = info.presentationTimeUs - firstUs - heardUs
        // A recording with a hole in its sound keeps the hole, or the rest would play too early.
        val silence = if (holeUs > HOLE_US) (holeUs.coerceAtMost(MAX_HOLE_US) * rate / 1e6).toLong() else 0L
        if (silence > 0) {
          val holeChannels = channels
          mixing.give { chain.skip(silence, holeChannels) }
          heardUs += silence * 1e6 / rate
        }
        mixing.give { chain.push(samples) }
        heardUs += samples.size / channels * 1e6 / rate
        onPosition(encoder.encodedUs)
      }
      decoder.releaseOutputBuffer(slot, false)
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
    }
    checkRead()
    if (firstUs == C.TIME_UNSET) throw ExportFailure("no-audio")
    mixing.give { chain.finish() }
    // The last parts are still being cleaned; keep the progress moving meanwhile.
    while (!mixing.isIdle || !encoding.isIdle) {
      if (isCancelled()) throw ExportCancelled()
      onPosition(encoder.encodedUs)
      Thread.sleep(50)
    }
    mixing.finish()
    encoding.finish()
    return encoder.finish(firstUs)
  }

  private fun toShorts(buffer: ByteBuffer, encoding: Int): ShortArray {
    if (encoding == PlatformAudioFormat.ENCODING_PCM_FLOAT) {
      val floats = buffer.asFloatBuffer()
      return ShortArray(floats.remaining()) {
        (floats.get(it) * 32767f).toInt().coerceIn(-32768, 32767).toShort()
      }
    }
    val shorts = buffer.asShortBuffer()
    return ShortArray(shorts.remaining()).also { shorts.get(it) }
  }

  /** Resample to 48 kHz, take the noise out, encode. */
  private inner class Chain(
    private val engine: VoiceEngine,
    private val encoder: AacFile,
    private val encoding: Stage,
  ) {
    private var resampler: SonicAudioProcessor? = null
    private var mixer: VoiceMixer? = null
    private var direct = ByteBuffer.allocateDirect(0)

    fun configure(rate: Int, channels: Int) {
      if (mixer != null) {
        // The sound changed format midway: close what there is and start again.
        finish()
        engine.reset()
      }
      mixer = VoiceMixer(engine, channels).also { it.levels = levels }
      resampler = if (rate == SherpaVoiceEngine.SAMPLE_RATE) {
        null
      } else {
        SonicAudioProcessor().apply {
          setOutputSampleRateHz(SherpaVoiceEngine.SAMPLE_RATE)
          configure(AudioProcessor.AudioFormat(rate, channels, C.ENCODING_PCM_16BIT))
          flush(AudioProcessor.StreamMetadata.DEFAULT)
        }
      }
    }

    fun push(samples: ShortArray) {
      val sonic = resampler ?: return mix(samples)
      val bytes = samples.size * 2
      if (direct.capacity() < bytes) direct = ByteBuffer.allocateDirect(bytes).order(ByteOrder.nativeOrder())
      direct.clear()
      direct.asShortBuffer().put(samples)
      direct.limit(bytes)
      while (direct.hasRemaining()) {
        sonic.queueInput(direct)
        drain(sonic)
      }
    }

    /** Silence for a hole, in pieces. */
    fun skip(frames: Long, channels: Int) {
      var left = frames
      while (left > 0) {
        if (isCancelled()) throw ExportCancelled()
        val n = minOf(left, 48_000L).toInt()
        push(ShortArray(n * channels))
        left -= n
      }
    }

    fun finish() {
      resampler?.let {
        it.queueEndOfStream()
        while (!it.isEnded) if (!drain(it)) break
      }
      mixer?.let { encode(it.finish()) }
    }

    private fun drain(sonic: SonicAudioProcessor): Boolean {
      val out = sonic.output
      if (!out.hasRemaining()) return false
      mix(ShortArray(out.remaining() / 2).also { out.asShortBuffer().get(it) })
      out.position(out.limit())
      return true
    }

    private fun mix(samples: ShortArray) = encode(mixer!!.process(samples))

    private fun encode(samples: ShortArray) {
      if (samples.isNotEmpty()) encoding.give { encoder.write(samples) }
    }
  }

  companion object {
    private const val HOLE_US = 80_000.0
    private const val MAX_HOLE_US = 3_600_000_000.0
    private const val BEST_MODEL_MS = 150_000.0
    private const val HOPELESS_MS = 3_600_000L

    fun mimeOf(extractor: MediaExtractorCompat, track: Int): String =
      extractor.getTrackFormat(track).getString(MediaFormat.KEY_MIME) ?: ""
  }
}

/** Encodes 48 kHz stereo to AAC packets in a file. */
@OptIn(UnstableApi::class)
private class AacFile(private val file: File) {
  private val out: OutputStream = BufferedOutputStream(file.outputStream(), 1 shl 16)
  private val codec = open()
  private val info = MediaCodec.BufferInfo()
  private var sizes = IntArray(1 shl 14)
  private var packets = 0
  @Volatile private var framesIn = 0L
  val encodedUs get() = framesIn * 1_000_000 / SherpaVoiceEngine.SAMPLE_RATE
  private var format: MediaFormat? = null
  private var delay = USUAL_DELAY
  private var silent = 0
  private var ended = false

  fun write(samples: ShortArray) {
    var at = 0
    while (at < samples.size) {
      val slot = codec.dequeueInputBuffer(2_000)
      if (slot >= 0) {
        val buffer = codec.getInputBuffer(slot)!!.order(ByteOrder.nativeOrder())
        val n = minOf(samples.size - at, buffer.capacity() / 4 * 2)
        buffer.clear()
        buffer.asShortBuffer().put(samples, at, n)
        codec.queueInputBuffer(slot, 0, n * 2, framesIn * 1_000_000 / SherpaVoiceEngine.SAMPLE_RATE, 0)
        framesIn += n / 2
        at += n
      }
      drain(0)
    }
  }

  fun finish(firstUs: Long): CleanSound {
    while (!ended) {
      val slot = codec.dequeueInputBuffer(2_000)
      if (slot >= 0) {
        val at = framesIn * 1_000_000 / SherpaVoiceEngine.SAMPLE_RATE
        codec.queueInputBuffer(slot, 0, 0, at, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
        break
      }
      drain(0)
    }
    while (!ended) drain(2_000)
    out.flush()
    val made = format ?: throw ExportFailure("failed")
    return CleanSound(
      file,
      MediaFormatUtil.createFormatFromMediaFormat(made),
      sizes.copyOf(packets),
      firstUs - delay % 1024 * 1_000_000L / SherpaVoiceEngine.SAMPLE_RATE,
    )
  }

  fun release() {
    codec.release()
    out.close()
  }

  private fun drain(waitUs: Long) {
    while (true) {
      val slot = codec.dequeueOutputBuffer(info, waitUs)
      if (slot == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
        val made = codec.outputFormat
        format = made
        delay = made.getInteger(MediaFormat.KEY_ENCODER_DELAY, 0).takeIf { it > 0 } ?: USUAL_DELAY
        silent = delay / 1024
        continue
      }
      if (slot < 0) return
      if (info.size > 0 && info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG == 0) {
        // The encoder puts a little silence of its own first. Leaving it out keeps the sound in
        // step with the picture in every player.
        if (silent > 0) {
          silent--
        } else {
          val bytes = ByteArray(info.size)
          codec.getOutputBuffer(slot)!!.apply { position(info.offset) }.get(bytes)
          out.write(bytes)
          if (packets == sizes.size) sizes = sizes.copyOf(packets * 2)
          sizes[packets++] = info.size
        }
      }
      codec.releaseOutputBuffer(slot, false)
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) {
        ended = true
        return
      }
    }
  }

  private fun open(): MediaCodec {
    val format = MediaFormat.createAudioFormat(MediaFormat.MIMETYPE_AUDIO_AAC, SherpaVoiceEngine.SAMPLE_RATE, 2).apply {
      setInteger(MediaFormat.KEY_BIT_RATE, 192_000)
      setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
      setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 1 shl 15)
    }
    val codec = try {
      // Android's own encoder behaves the same on every phone.
      MediaCodec.createByCodecName("c2.android.aac.encoder")
    } catch (_: Exception) {
      MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
    }
    codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
    codec.start()
    return codec
  }

  companion object {
    /** In frames. What Android's AAC encoder adds, which it doesn't report; measured. */
    private const val USUAL_DELAY = 2048
  }
}
