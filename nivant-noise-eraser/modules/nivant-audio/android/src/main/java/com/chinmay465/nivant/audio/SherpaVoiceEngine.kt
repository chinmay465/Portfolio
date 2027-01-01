package com.chinmay465.nivant.audio

import android.content.res.AssetManager
import com.k2fsa.sherpa.onnx.OfflineSpeechDenoiserDpdfNetModelConfig
import com.k2fsa.sherpa.onnx.OfflineSpeechDenoiserModelConfig
import com.k2fsa.sherpa.onnx.OnlineSpeechDenoiser
import com.k2fsa.sherpa.onnx.OnlineSpeechDenoiserConfig
import java.io.Closeable

/**
 * DPDFNet (48 kHz), run on the phone's own CPU by sherpa-onnx. The model is in the APK.
 * One thread: its steps are so small that a second one only adds waiting.
 */
class SherpaVoiceEngine(
  assets: AssetManager?,
  model: String = MODEL,
  threads: Int = 1,
) : VoiceEngine, Closeable {
  private val denoiser = OnlineSpeechDenoiser(
    assets,
    OnlineSpeechDenoiserConfig(
      OfflineSpeechDenoiserModelConfig(
        dpdfnet = OfflineSpeechDenoiserDpdfNetModelConfig(model = model),
        numThreads = threads,
      ),
    ),
  )

  /** Measured: the voice comes out four 10 ms frames after it goes in. */
  override val latencyFrames = 1920

  override fun run(mono: FloatArray): FloatArray = denoiser.run(mono, SAMPLE_RATE).samples
  override fun flush(): FloatArray = denoiser.flush().samples
  override fun reset() = denoiser.reset()
  override fun close() = denoiser.release()

  companion object {
    const val SAMPLE_RATE = 48_000
    const val MODEL = "dpdfnet2_48khz_hr.onnx"
  }
}
