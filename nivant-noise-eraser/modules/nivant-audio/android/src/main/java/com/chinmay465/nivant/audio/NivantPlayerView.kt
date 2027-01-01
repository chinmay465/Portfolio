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
import androidx.media3.common.TrackSelectionOverride
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView

/** Plays a file with the noise taken out as it plays. */
@OptIn(UnstableApi::class)
class NivantPlayerView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onPlayback by EventDispatcher()
  private val onTracks by EventDispatcher()
  private val onPlayerError by EventDispatcher()

  private val clean = CleanAudioProcessor(context.assets)
  private var source: String? = null

  private val playerView = PlayerView(context).apply {
    // The controls are the app's own, drawn over this view in React Native.
    useController = false
  }
  private var player: ExoPlayer? = null
  private val ticker = object : Runnable {
    override fun run() {
      tell()
      if (player?.isPlaying == true) postDelayed(this, TICK_MS)
    }
  }

  // PlayerView resizes the picture itself, which React Native would otherwise not lay out.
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

  fun setFast(fast: Boolean) {
    if (clean.fast == fast) return
    clean.fast = fast
    // Seeking to where it is makes the sound already on its way be cleaned again, by the new model.
    player?.let { if (it.playbackState != Player.STATE_IDLE) it.seekTo(it.currentPosition) }
  }

  fun play() {
    val active = player ?: return
    if (active.playbackState == Player.STATE_ENDED) active.seekTo(0)
    active.play()
  }

  fun pause() {
    player?.pause()
  }

  fun seekTo(positionMs: Long) {
    val active = player ?: return
    active.seekTo(if (active.duration > 0) positionMs.coerceIn(0, active.duration) else positionMs.coerceAtLeast(0))
  }

  fun setSpeed(speed: Float) {
    player?.setPlaybackSpeed(speed.coerceIn(0.5f, 2f))
  }

  fun selectAudio(index: Int) {
    val active = player ?: return
    val group = groups(active, C.TRACK_TYPE_AUDIO).getOrNull(index) ?: return
    active.trackSelectionParameters = active.trackSelectionParameters.buildUpon()
      .setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, 0))
      .build()
  }

  fun selectSubtitle(index: Int?) {
    val active = player ?: return
    val group = index?.let { groups(active, C.TRACK_TYPE_TEXT).getOrNull(it) }
    val choice = active.trackSelectionParameters.buildUpon()
      .clearOverridesOfType(C.TRACK_TYPE_TEXT)
      .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, group == null)
    if (group != null) choice.setOverrideForType(TrackSelectionOverride(group.mediaTrackGroup, 0))
    active.trackSelectionParameters = choice.build()
  }

  private fun groups(active: ExoPlayer, type: Int) = active.currentTracks.groups.filter { it.type == type }

  private fun tell() {
    val active = player ?: return
    onPlayback(
      mapOf(
        "playing" to (active.playWhenReady && active.playbackState in listOf(Player.STATE_BUFFERING, Player.STATE_READY)),
        "buffering" to (active.playbackState == Player.STATE_BUFFERING),
        "ended" to (active.playbackState == Player.STATE_ENDED),
        "positionMs" to active.currentPosition.toDouble(),
        "durationMs" to active.duration.coerceAtLeast(0).toDouble(),
        "seekable" to active.isCurrentMediaItemSeekable,
        "speed" to active.playbackParameters.speed.toDouble(),
      ),
    )
  }

  private fun tellTracks() {
    val active = player ?: return
    fun list(type: Int): List<Map<String, Any?>> = groups(active, type).mapIndexed { index, group ->
      val format = group.getTrackFormat(0)
      mapOf(
        "index" to index,
        "label" to format.label,
        "language" to format.language?.takeIf { it != C.LANGUAGE_UNDETERMINED },
        "selected" to group.isSelected,
      )
    }
    onTracks(mapOf("audio" to list(C.TRACK_TYPE_AUDIO), "subtitles" to list(C.TRACK_TYPE_TEXT)))
  }

  fun release() {
    playing.remove(this)
    removeCallbacks(ticker)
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

    return ExoPlayer.Builder(context, renderers)
      .setMediaSourceFactory(DefaultMediaSourceFactory(context, SkippableExtractors(context)))
      .build()
      .apply {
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

        override fun onTracksChanged(tracks: Tracks) = tellTracks()

        // Any change at all: say where things stand, and keep saying it while playing.
        override fun onEvents(player: Player, events: Player.Events) {
          removeCallbacks(ticker)
          ticker.run()
        }
      })
      playerView.player = this
      playing.add(this@NivantPlayerView)
    }
  }

  companion object {
    // Touched on the main thread only.
    private val playing = mutableSetOf<NivantPlayerView>()
    private const val TICK_MS = 250L

    fun pauseAll() {
      playing.forEach { it.player?.pause() }
    }
  }
}
