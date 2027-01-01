package com.chinmay465.nivant.audio

import android.content.ClipData
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.net.Uri
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

class CleanSettings : Record {
  @Field val enabled: Boolean = true
  @Field val strength: Float = 80f
  @Field val voiceBoostDb: Float = 0f
  @Field val playModel: String = "better"
  @Field val saveModel: String = "auto"

  fun toLevels() = CleanLevels(enabled, strength, voiceBoostDb)
}

class NivantAudioModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val forward: (ExportState) -> Unit = { sendEvent("onExport", it.toMap()) }

  override fun definition() = ModuleDefinition {
    Name("NivantAudio")
    Events("onExport")

    OnStartObserving { ExportCenter.listen(forward) }
    OnStopObserving { ExportCenter.unlisten(forward) }
    // A video shouldn't talk on from the background. Saving is separate and carries on.
    OnActivityEntersBackground { NivantPlayerView.pauseAll() }
    OnDestroy { ExportCenter.unlisten(forward) }

    AsyncFunction("inspect") { uri: String ->
      val details = MediaFiles.inspect(context, Uri.parse(uri))
      mapOf(
        "name" to details.name,
        "sizeBytes" to details.sizeBytes?.toDouble(),
        "durationMs" to details.durationMs?.toDouble(),
        "videoMime" to details.videoMime,
        "audioMime" to details.audioMime,
        "audioPlayable" to details.audioPlayable,
        "freeBytes" to context.cacheDir.usableSpace.toDouble(),
      )
    }

    AsyncFunction("startExport") { uri: String, name: String, settings: CleanSettings, audioTrack: Int ->
      ExportService.start(context, Uri.parse(uri), name, settings.toLevels(), audioTrack, settings.saveModel)
    }

    AsyncFunction("cancelExport") { ExportService.cancel(context) }

    Function("getExportState") { ExportCenter.state.toMap() }

    Function("clearExport") {
      if (ExportCenter.state !is ExportState.Running) ExportCenter.set(ExportState.Idle)
    }

    AsyncFunction("openSaved") { uri: String ->
      val target = Uri.parse(uri)
      context.startActivity(
        Intent(Intent.ACTION_VIEW)
          .setDataAndType(target, context.contentResolver.getType(target))
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }

    AsyncFunction("shareSaved") { uri: String ->
      val target = Uri.parse(uri)
      val send = Intent(Intent.ACTION_SEND)
        .setType(context.contentResolver.getType(target))
        .putExtra(Intent.EXTRA_STREAM, target)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      send.clipData = ClipData.newRawUri(null, target)
      context.startActivity(
        Intent.createChooser(send, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
      )
    }

    AsyncFunction("setFullscreen") { on: Boolean ->
      val activity = appContext.throwingActivity
      activity.requestedOrientation = if (on) {
        ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
      } else {
        ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
      }
      val window = activity.window
      val bars = WindowCompat.getInsetsController(window, window.decorView)
      bars.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      if (on) bars.hide(WindowInsetsCompat.Type.systemBars()) else bars.show(WindowInsetsCompat.Type.systemBars())
      // The last value is sent to JavaScript, which only takes simple ones.
      Unit
    }.runOnQueue(Queues.MAIN)

    View(NivantPlayerView::class) {
      Events("onPlayback", "onTracks", "onPlayerError")
      Prop("source") { view: NivantPlayerView, source: String? -> view.setSource(source) }
      Prop("settings") { view: NivantPlayerView, settings: CleanSettings ->
        view.setLevels(settings.toLevels())
        view.setFast(settings.playModel == "fast")
      }
      AsyncFunction("play") { view: NivantPlayerView -> view.play() }
      AsyncFunction("pause") { view: NivantPlayerView -> view.pause() }
      AsyncFunction("seekTo") { view: NivantPlayerView, positionMs: Double -> view.seekTo(positionMs.toLong()) }
      AsyncFunction("setSpeed") { view: NivantPlayerView, speed: Float -> view.setSpeed(speed) }
      AsyncFunction("selectAudio") { view: NivantPlayerView, index: Int -> view.selectAudio(index) }
      AsyncFunction("selectSubtitle") { view: NivantPlayerView, index: Int? -> view.selectSubtitle(index) }
      OnViewDestroys { view: NivantPlayerView -> view.release() }
    }
  }
}
