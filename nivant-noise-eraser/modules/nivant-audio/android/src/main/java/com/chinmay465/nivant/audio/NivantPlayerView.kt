package com.chinmay465.nivant.audio

import android.content.Context
import android.net.Uri
import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.ui.PlayerView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/** Plays a file with the noise taken out as it plays. */
@OptIn(UnstableApi::class)
class NivantPlayerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onPlayerError by EventDispatcher()

  private val clean = CleanAudioProcessor(context.assets)
  private var source: String? = null

  private val playerView = PlayerView(context).apply {
    setShowNextButton(false)
    setShowPreviousButton(false)
    setShowSubtitleButton(true)
    setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
  }
  private var player: ExoPlayer? = null

  // PlayerView shows and hides its own controls, which React Native would otherwise not lay out.
  override val shouldUseAndroidLayout = true

  init {
    addView(
      playerView,
      LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
    )
  }

  fun setSource(uri: String?) {
    if (uri == source) return
    source = uri
    if (uri == null) {
      release()
      return
    }
    val active = player ?: createPlayer().also { player = it }
    active.setMediaItem(MediaItem.fromUri(Uri.parse(uri)))
    active.prepare()
    active.playWhenReady = true
  }

  fun setLevels(levels: CleanLevels) {
    clean.levels = levels
  }

  fun release() {
    playing.remove(this)
    playerView.player = null
    player?.release()
    player = null
  }

  private fun createPlayer(): ExoPlayer {
    val renderers = object : DefaultRenderersFactory(context) {
      override fun buildAudioSink(
        context: Context,
        enableFloatOutput: Boolean,
        enableAudioOutputPlaybackParams: Boolean,
      ): AudioSink = DefaultAudioSink.Builder(context)
        .setAudioProcessors(CleanAudioProcessor.chain(clean))
        .build()
    }.setEnableDecoderFallback(true)

    return ExoPlayer.Builder(context, renderers).build().apply {
      setAudioAttributes(
        AudioAttributes.Builder()
          .setUsage(C.USAGE_MEDIA)
          .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
          .build(),
        /* handleAudioFocus= */ true,
      )
      setHandleAudioBecomingNoisy(true)
      addListener(object : Player.Listener {
        override fun onPlayerError(error: PlaybackException) {
          this@NivantPlayerView.onPlayerError(
            mapOf("code" to error.errorCodeName, "detail" to (error.cause?.message ?: "")),
          )
        }

        override fun onIsPlayingChanged(isPlaying: Boolean) {
          playerView.keepScreenOn = isPlaying
        }
      })
      playerView.player = this
      playing.add(this@NivantPlayerView)
    }
  }

  companion object {
    // Touched on the main thread only.
    private val playing = mutableSetOf<NivantPlayerView>()

    fun pauseAll() {
      playing.forEach { it.player?.pause() }
    }
  }
}
