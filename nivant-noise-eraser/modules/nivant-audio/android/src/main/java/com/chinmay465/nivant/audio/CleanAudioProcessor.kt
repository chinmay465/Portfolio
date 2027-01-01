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

  private var engine: SherpaVoiceEngine? = null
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
    if (ready != null && mixerChannels == channels) {
      ready.reset()
      return
    }
    val voice = engine ?: SherpaVoiceEngine(assets).also { engine = it }
    voice.reset()
    mixer = VoiceMixer(voice, channels).also { it.levels = levels }
    mixerChannels = channels
  }

  override fun onReset() {
    tail = NONE
    mixer = null
    mixerChannels = 0
    engine?.release()
    engine = null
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
