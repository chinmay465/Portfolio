package com.chinmay465.nivant.audio

import android.content.res.AssetManager
import java.io.Closeable

/** DeepFilterNet3 on the phone's CPU, see cpp/deepfilternet.c. Safe to call from many threads. */
internal class NativeDeepFilterNet(read: (String) -> ByteArray) : DeepFilterNet, Closeable {
  private var handle = open(read("enc.onnx"), read("erb_dec.onnx"), read("df_dec.onnx"))

  override fun run(erb: FloatArray, spec: FloatArray, frames: Int): DeepFilterNet.Output {
    val out = DeepFilterNet.Output(FloatArray(frames * 32), FloatArray(frames * 96 * 10))
    run(handle, erb, spec, frames, out.gains, out.filters)
    return out
  }

  /** Only once nothing is running any more. */
  override fun close() {
    close(handle)
    handle = 0
  }

  private external fun open(encoder: ByteArray, gains: ByteArray, filters: ByteArray): Long
  private external fun run(
    handle: Long,
    erb: FloatArray,
    spec: FloatArray,
    frames: Int,
    gains: FloatArray,
    filters: FloatArray,
  )
  private external fun close(handle: Long)

  companion object {
    init {
      System.loadLibrary("onnxruntime")
      System.loadLibrary("nivant-net")
    }

    fun from(assets: AssetManager) =
      NativeDeepFilterNet { name -> assets.open("deepfilternet3/$name").use { it.readBytes() } }
  }
}
