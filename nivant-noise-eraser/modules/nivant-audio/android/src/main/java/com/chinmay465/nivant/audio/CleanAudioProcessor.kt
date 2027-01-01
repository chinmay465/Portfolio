package com.chinmay465.nivant.audio

import android.content.res.AssetManager
import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.AudioProcessor.AudioFormat
import androidx.media3.common.audio.AudioProcessor.StreamMetadata
import androidx.media3.common.audio.AudioProcessor.UnhandledAudioFormatException
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.audio.SonicAudioProcessor
import java.nio.ByteBuffer

/** Puts [VoiceMixer] in a Media3 audio chain. The player and the exporter use the same one. */
class CleanAudioProcessor(private val assets: AssetManager) : BaseAudioProcessor() {
  @Volatile
  var levels = CleanLevels()
    set(value) {
      field = value
      mixer?.levels = value
    }

  /** The faster, slightly rougher model. A change takes effect at the next flush, such as a seek. */
  @Volatile var fast = false

  private class Model(val fast: Boolean, val engine: VoiceEngine, val free: () -> Unit)

  private var model: Model? = null
  private var mixer: VoiceMixer? = null
  private var mixerChannels = 0
  private var tail: ShortArray = NONE

  override fun onConfigure(inputAudioFormat: AudioFormat): AudioFormat {
    if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT ||
      inputAudioFormat.sampleRate != SherpaVoiceEngine.SAMPLE_RATE
    ) {
      throw UnhandledAudioFormatException(inputAudioFormat)
    }
    return AudioFormat(SherpaVoiceEngine.SAMPLE_RATE, 2, C.ENCODING_PCM_16BIT)
  }

  override fun queueInput(inputBuffer: ByteBuffer) {
    val samples = ShortArray(inputBuffer.remaining() / 2)
    if (samples.isEmpty()) return
    inputBuffer.asShortBuffer().get(samples)
    inputBuffer.position(inputBuffer.limit())
    emit(checkNotNull(mixer).process(samples))
  }

  override fun onQueueEndOfStream() {
    tail = mixer?.finish() ?: NONE
  }

  // The tail goes out only once the last normal buffer has been taken.
  override fun getOutput(): ByteBuffer {
    if (super.isEnded() && tail.isNotEmpty()) {
      emit(tail)
      tail = NONE
    }
    return super.getOutput()
  }

  override fun isEnded() = super.isEnded() && tail.isEmpty()

  override fun onFlush(streamMetadata: StreamMetadata) {
    tail = NONE
    if (!isActive) return
    val channels = inputAudioFormat.channelCount
    val ready = mixer
    if (ready != null && mixerChannels == channels && model?.fast == fast) {
      ready.reset()
      return
    }
    if (model?.fast != fast) {
      model?.free?.invoke()
      model = open(fast)
    }
    val engine = model!!.engine
    engine.reset()
    mixer = VoiceMixer(engine, channels).also { it.levels = levels }
    mixerChannels = channels
  }

  private fun open(fast: Boolean): Model {
    if (!fast) {
      val engine = SherpaVoiceEngine(assets)
      return Model(false, engine, engine::close)
    }
    val net = NativeDeepFilterNet.from(assets)
    // Made for whole files, but half a second at a time is quick enough to keep up with playback.
    val engine = ParallelVoiceEngine(workers = 1, partFrames = 24_000) { DeepFilterCleaner(net) }
    return Model(true, engine) { engine.release(net::close) }
  }

  override fun onReset() {
    tail = NONE
    mixer = null
    mixerChannels = 0
    model?.free?.invoke()
    model = null
  }

  private fun emit(samples: ShortArray) {
    if (samples.isEmpty()) return
    val out = replaceOutputBuffer(samples.size * 2)
    out.asShortBuffer().put(samples)
    out.position(0)
    out.limit(samples.size * 2)
  }

  companion object {
    private val NONE = ShortArray(0)

    /** The model wants 48 kHz, so resample first. Sonic steps aside when it's 48 kHz already. */
    fun chain(clean: CleanAudioProcessor): Array<AudioProcessor> {
      val to48k = SonicAudioProcessor()
      to48k.setOutputSampleRateHz(SherpaVoiceEngine.SAMPLE_RATE)
      return arrayOf(to48k, clean)
    }
  }
}
