package com.chinmay465.nivant.audio

import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.pow

/** What the user has dialled in. [strength] is 0..100, [voiceBoostDb] is 0..12. */
data class CleanLevels(
  val enabled: Boolean = true,
  val strength: Float = 80f,
  val voiceBoostDb: Float = 0f,
) {
  /** Gain on everything that isn't voice. 100 mutes it; below that, 0.3 dB less per step. */
  val backgroundGain: Float
    get() = when {
      !enabled -> 1f
      strength >= 100f -> 0f
      else -> dbToGain(-MAX_CUT_DB * strength.coerceAtLeast(0f) / 100f)
    }

  val voiceGain: Float
    get() = if (enabled) dbToGain(voiceBoostDb.coerceIn(0f, 12f)) else 1f

  companion object {
    private const val MAX_CUT_DB = 30f
    private fun dbToGain(db: Float) = 10f.pow(db / 20f)
  }
}

/** Takes 48 kHz mono and returns only the voice in it, [latencyFrames] late. */
interface VoiceEngine {
  val latencyFrames: Int
  fun run(mono: FloatArray): FloatArray
  fun flush(): FloatArray
  fun reset()
}

/**
 * Splits audio into voice and background and mixes them back at the chosen levels.
 *
 * The model hears one mono mix, so a stereo or 5.1 file costs one pass, not two or six. The
 * background is what is left after taking the voice out of each side, so with both gains at 1 the
 * output is the input. Everything is streamed: memory use does not depend on the file's length.
 */
class VoiceMixer(private val engine: VoiceEngine, private val channels: Int) {
  @Volatile var levels = CleanLevels()

  private val dry = FloatFifo()
  private var toSkip = engine.latencyFrames
  private var voiceGain = Float.NaN
  private var backgroundGain = Float.NaN

  /** Interleaved 16-bit input with [channels] channels; interleaved 16-bit stereo output. */
  fun process(input: ShortArray): ShortArray {
    val frames = input.size / channels
    if (frames == 0) return EMPTY
    val stereo = FloatArray(frames * 2)
    val mono = FloatArray(frames)
    for (f in 0 until frames) {
      downmix(input, f * channels, stereo, f * 2)
      mono[f] = (stereo[f * 2] + stereo[f * 2 + 1]) * 0.5f
    }
    dry.push(stereo)
    return mix(engine.run(mono))
  }

  /** The end of the audio: returns what is still inside, so output length equals input length. */
  fun finish(): ShortArray {
    if (dry.size == 0) return EMPTY
    val padding = FloatArray(engine.latencyFrames + PAD_FRAMES)
    val head = mix(engine.run(padding))
    val tail = mix(engine.flush())
    // Should the engine come up short, the last samples go out unprocessed rather than missing.
    val rest = mix(FloatArray(dry.size / 2 + toSkip))
    return head + tail + rest
  }

  fun reset() {
    engine.reset()
    dry.clear()
    toSkip = engine.latencyFrames
    voiceGain = Float.NaN
    backgroundGain = Float.NaN
  }

  private fun mix(voice: FloatArray): ShortArray {
    val skip = minOf(toSkip, voice.size)
    toSkip -= skip
    val frames = minOf(voice.size - skip, dry.size / 2)
    if (frames <= 0) return EMPTY
    val now = levels
    val targetVoice = now.voiceGain
    val targetBackground = now.backgroundGain
    if (voiceGain.isNaN()) {
      voiceGain = targetVoice
      backgroundGain = targetBackground
    }
    val out = ShortArray(frames * 2)
    for (f in 0 until frames) {
      // Glide to new levels over about 20 ms, so moving a slider doesn't click.
      voiceGain += (targetVoice - voiceGain) * GLIDE
      backgroundGain += (targetBackground - backgroundGain) * GLIDE
      val v = voice[skip + f]
      for (c in 0..1) {
        val background = dry.pop() - v
        out[f * 2 + c] = toPcm(v * voiceGain + background * backgroundGain, ease = now.enabled)
      }
    }
    return out
  }

  private fun downmix(src: ShortArray, at: Int, dst: FloatArray, to: Int) {
    fun s(c: Int) = src[at + c] / 32768f
    when {
      channels == 1 -> {
        dst[to] = s(0)
        dst[to + 1] = s(0)
      }
      // Android's 5.1 and 7.1 order: FL FR FC LFE BL BR (SL SR). Dialogue is in the centre.
      channels >= 6 -> {
        val centre = s(2) * 0.707f
        var left = s(0) + centre + s(4) * 0.5f
        var right = s(1) + centre + s(5) * 0.5f
        if (channels >= 8) {
          left += s(6) * 0.5f
          right += s(7) * 0.5f
        }
        dst[to] = left * 0.6f
        dst[to + 1] = right * 0.6f
      }
      else -> {
        dst[to] = s(0)
        dst[to + 1] = s(1)
      }
    }
  }

  companion object {
    private val EMPTY = ShortArray(0)
    private const val PAD_FRAMES = 960
    private val GLIDE = 1f - exp(-1f / (48_000f * 0.005f))
    private const val KNEE = 0.85f

    /** Untouched up to the knee, then eased towards full scale, so a voice boost can't crackle. */
    internal fun toPcm(x: Float, ease: Boolean): Short {
      val a = abs(x)
      if (!ease || a <= KNEE) return Math.round(x * 32768f).coerceIn(-32768, 32767).toShort()
      val room = 1f - KNEE
      val eased = KNEE + room * (1f - exp(-(a - KNEE) / room))
      val signed = if (x < 0) -eased else eased
      return Math.round(signed * 32768f).coerceIn(-32768, 32767).toShort()
    }
  }
}

/** A growable ring of floats. */
internal class FloatFifo {
  private var data = FloatArray(1 shl 14)
  private var head = 0
  var size = 0
    private set

  fun push(values: FloatArray) {
    if (size + values.size > data.size) grow(size + values.size)
    var tail = (head + size) % data.size
    for (v in values) {
      data[tail] = v
      if (++tail == data.size) tail = 0
    }
    size += values.size
  }

  fun pop(): Float {
    check(size > 0) { "FloatFifo is empty" }
    val v = data[head]
    if (++head == data.size) head = 0
    size--
    return v
  }

  fun clear() {
    head = 0
    size = 0
  }

  private fun grow(needed: Int) {
    var capacity = data.size
    while (capacity < needed) capacity *= 2
    val bigger = FloatArray(capacity)
    for (i in 0 until size) bigger[i] = data[(head + i) % data.size]
    data = bigger
    head = 0
  }
}
