package com.chinmay465.nivant.audio

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.content.res.AssetManager
import java.io.Closeable
import java.nio.FloatBuffer

/** DeepFilterNet3 from the APK, run by ONNX Runtime on the CPU. Safe to call from many threads. */
internal class OnnxDeepFilterNet(assets: AssetManager) : DeepFilterNet, Closeable {
  private val env = OrtEnvironment.getEnvironment()
  private val options = OrtSession.SessionOptions().apply {
    // The parts of the sound run side by side; one thread each is the fastest way to use them.
    setIntraOpNumThreads(1)
    setInterOpNumThreads(1)
  }
  private val encoder = open(assets, "enc.onnx")
  private val gains = open(assets, "erb_dec.onnx")
  private val filters = open(assets, "df_dec.onnx")

  override fun run(erb: FloatArray, spec: FloatArray, frames: Int): DeepFilterNet.Output {
    val t = frames.toLong()
    OnnxTensor.createTensor(env, FloatBuffer.wrap(erb), longArrayOf(1, 1, t, 32)).use { erbIn ->
      OnnxTensor.createTensor(env, FloatBuffer.wrap(spec), longArrayOf(1, 2, t, 96)).use { specIn ->
        encoder.run(mapOf("feat_erb" to erbIn, "feat_spec" to specIn)).use { seen ->
          fun pass(vararg names: String) = names.associateWith { seen.get(it).get() as OnnxTensor }
          return DeepFilterNet.Output(
            first(gains, pass("emb", "e3", "e2", "e1", "e0")),
            first(filters, pass("emb", "c0")),
          )
        }
      }
    }
  }

  private fun first(session: OrtSession, inputs: Map<String, OnnxTensor>): FloatArray =
    session.run(inputs).use { result ->
      val buffer = (result.get(0) as OnnxTensor).floatBuffer
      FloatArray(buffer.remaining()).also { buffer.get(it) }
    }

  private fun open(assets: AssetManager, name: String) =
    env.createSession(assets.open("deepfilternet3/$name").use { it.readBytes() }, options)

  override fun close() {
    encoder.close()
    gains.close()
    filters.close()
    options.close()
  }
}
