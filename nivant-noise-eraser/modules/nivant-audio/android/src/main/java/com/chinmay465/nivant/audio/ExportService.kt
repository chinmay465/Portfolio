package com.chinmay465.nivant.audio

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.StatFs
import androidx.annotation.OptIn
import androidx.core.app.NotificationCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.audio.AudioProcessor
import androidx.media3.common.audio.ToInt16PcmAudioProcessor
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import java.io.File
import java.io.IOException
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/** Saves a cleaned copy. A foreground service, so a long video finishes with the screen off. */
@OptIn(UnstableApi::class)
class ExportService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private var transformer: Transformer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private var work: File? = null
  private var cancelled = AtomicBoolean(false)
  private var busy = false
  private var shownPercent = -1

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_CANCEL) {
      cancel()
      return START_NOT_STICKY
    }
    if (busy) return START_NOT_STICKY
    val name = intent?.getStringExtra(EXTRA_NAME) ?: "video"
    goForeground(name)
    val uri = intent?.data
    if (uri == null) {
      stop()
      return START_NOT_STICKY
    }
    busy = true
    shownPercent = -1
    cancelled = AtomicBoolean(false)
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nivant:export")
      .apply { acquire(MAX_EXPORT_MS) }
    ExportCenter.set(ExportState.Running(name, 0f))
    val levels = CleanLevels(
      enabled = true,
      strength = intent.getFloatExtra(EXTRA_STRENGTH, 80f),
      voiceBoostDb = intent.getFloatExtra(EXTRA_BOOST, 0f),
    )
    val stopFlag = cancelled
    thread(name = "nivant-inspect") {
      val details = try {
        MediaFiles.inspect(this, uri)
      } catch (e: Exception) {
        main.post { if (!stopFlag.get()) fail(name, "unreadable", e) }
        return@thread
      }
      main.post { if (!stopFlag.get()) begin(uri, name, details, levels) }
    }
    return START_NOT_STICKY
  }

  private fun begin(uri: Uri, name: String, details: MediaDetails, levels: CleanLevels) {
    if (details.audioMime == null) return fail(name, "no-audio", null)
    if (!details.audioPlayable) return fail(name, "unsupported", null)
    val folder = File(cacheDir, "export").apply {
      // Left behind only if the phone killed an earlier export.
      deleteRecursively()
      mkdirs()
    }
    // Once for the finished export and once more while it is copied to the media library.
    val needed = (details.sizeBytes ?: 0L) * 2 + SPARE_BYTES
    if (StatFs(folder.path).availableBytes < needed) return fail(name, "no-space", null)

    val isVideo = details.videoMime != null
    val out = File(folder, if (isVideo) "copy.mp4" else "copy.m4a").also { work = it }
    val clean = CleanAudioProcessor(assets).also { it.levels = levels }
    val audio = listOf<AudioProcessor>(ToInt16PcmAudioProcessor()) + CleanAudioProcessor.chain(clean)
    // No video effects, so the picture is copied as it is instead of being encoded again.
    val item = EditedMediaItem.Builder(MediaItem.fromUri(uri))
      .setEffects(Effects(audio, emptyList()))
      .build()
    val listener = object : Transformer.Listener {
      override fun onCompleted(composition: Composition, exportResult: ExportResult) {
        transformer = null
        publish(out, name, isVideo)
      }

      override fun onError(
        composition: Composition,
        exportResult: ExportResult,
        exportException: ExportException,
      ) {
        transformer = null
        fail(name, codeFor(exportException), exportException)
      }
    }
    transformer = Transformer.Builder(this)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .setMaxDelayBetweenMuxerSamplesMs(MUXER_PATIENCE_MS)
      .addListener(listener)
      .build()
      .also { it.start(item, out.path) }
    main.post(object : Runnable {
      override fun run() {
        val active = transformer ?: return
        val holder = ProgressHolder()
        if (active.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
          report(name, holder.progress / 100f * CLEANING_SHARE)
        }
        main.postDelayed(this, 500)
      }
    })
  }

  private fun publish(file: File, name: String, isVideo: Boolean) {
    val stopFlag = cancelled
    thread(name = "nivant-save") {
      try {
        val copyName = MediaFiles.copyName(name, if (isVideo) "mp4" else "m4a")
        var last = 0L
        val copy = MediaFiles.publish(
          this,
          file,
          copyName,
          isVideo,
          onProgress = { part ->
            val now = System.currentTimeMillis()
            if (now - last > 400) {
              last = now
              main.post {
                if (busy) report(name, CLEANING_SHARE + (1 - CLEANING_SHARE) * part)
              }
            }
          },
          isCancelled = stopFlag::get,
        )
        main.post {
          ExportCenter.set(ExportState.Done(copy))
          notifyResult("Saved without the noise", copy.name)
          stop()
        }
      } catch (_: InterruptedException) {
        // cancel() has already tidied up.
      } catch (e: Exception) {
        main.post { if (!stopFlag.get()) fail(name, if (isOutOfSpace(e)) "no-space" else "failed", e) }
      }
    }
  }

  private fun report(name: String, progress: Float) {
    ExportCenter.set(ExportState.Running(name, progress))
    val percent = (progress * 100).toInt()
    if (percent != shownPercent) {
      shownPercent = percent
      getSystemService(NotificationManager::class.java)
        .notify(NOTE_RUNNING, runningNote(name, percent))
    }
  }

  private fun cancel() {
    if (!busy) {
      stop()
      return
    }
    cancelled.set(true)
    transformer?.cancel()
    transformer = null
    ExportCenter.set(ExportState.Idle)
    stop()
  }

  private fun fail(name: String, code: String, cause: Throwable?) {
    val detail = generateSequence(cause) { it.cause }.take(4).joinToString(" < ") {
      "${it.javaClass.simpleName}: ${it.message}"
    }
    ExportCenter.set(ExportState.Failed(name, code, detail))
    notifyResult("Couldn't save the copy", name)
    stop()
  }

  private fun stop() {
    busy = false
    work?.delete()
    work = null
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  // Android 15 and later give this kind of work six hours a day.
  override fun onTimeout(startId: Int, fgsType: Int) {
    val name = (ExportCenter.state as? ExportState.Running)?.name ?: "video"
    cancelled.set(true)
    transformer?.cancel()
    transformer = null
    fail(name, "timeout", null)
  }

  override fun onDestroy() {
    transformer?.cancel()
    transformer = null
    super.onDestroy()
  }

  private fun codeFor(e: ExportException): String = when {
    isOutOfSpace(e) -> "no-space"
    e.errorCode == ExportException.ERROR_CODE_IO_FILE_NOT_FOUND ||
      e.errorCode == ExportException.ERROR_CODE_IO_NO_PERMISSION -> "unreadable"
    e.errorCode == ExportException.ERROR_CODE_DECODER_INIT_FAILED ||
      e.errorCode == ExportException.ERROR_CODE_DECODING_FORMAT_UNSUPPORTED ||
      e.errorCode == ExportException.ERROR_CODE_ENCODING_FORMAT_UNSUPPORTED -> "unsupported"
    else -> "failed"
  }

  private fun isOutOfSpace(e: Throwable) =
    generateSequence(e) { it.cause }.take(8).any { it is IOException && it.message?.contains("ENOSPC") == true }

  private fun goForeground(name: String) {
    getSystemService(NotificationManager::class.java).createNotificationChannel(
      NotificationChannel(CHANNEL, "Saving videos", NotificationManager.IMPORTANCE_LOW),
    )
    val note = runningNote(name, 0)
    if (Build.VERSION.SDK_INT >= 35) {
      startForeground(NOTE_RUNNING, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROCESSING)
    } else {
      startForeground(NOTE_RUNNING, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    }
  }

  private fun runningNote(name: String, percent: Int): Notification {
    val cancel = PendingIntent.getService(
      this,
      1,
      Intent(this, ExportService::class.java).setAction(ACTION_CANCEL),
      PendingIntent.FLAG_IMMUTABLE,
    )
    return note("Removing noise · $percent%", name)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setProgress(100, percent, false)
      .addAction(0, "Cancel", cancel)
      .build()
  }

  private fun notifyResult(title: String, text: String) {
    getSystemService(NotificationManager::class.java)
      .notify(NOTE_RESULT, note(title, text).setAutoCancel(true).build())
  }

  private fun note(title: String, text: String): NotificationCompat.Builder {
    val builder = NotificationCompat.Builder(this, CHANNEL)
      .setSmallIcon(R.drawable.nivant_note)
      .setContentTitle(title)
      .setContentText(text)
    packageManager.getLaunchIntentForPackage(packageName)?.let {
      builder.setContentIntent(PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE))
    }
    return builder
  }

  companion object {
    private const val CHANNEL = "export"
    private const val NOTE_RUNNING = 1
    private const val NOTE_RESULT = 2
    private const val ACTION_CANCEL = "com.chinmay465.nivant.CANCEL"
    private const val EXTRA_NAME = "name"
    private const val EXTRA_STRENGTH = "strength"
    private const val EXTRA_BOOST = "boost"
    private const val CLEANING_SHARE = 0.96f
    private const val SPARE_BYTES = 200L * 1024 * 1024
    private const val MUXER_PATIENCE_MS = 120_000L
    private const val MAX_EXPORT_MS = 6L * 60 * 60 * 1000

    internal fun start(context: Context, uri: Uri, name: String, levels: CleanLevels) {
      context.startForegroundService(
        Intent(context, ExportService::class.java)
          .setData(uri)
          // Keeps the file readable for the service even if the app's screen is closed.
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          .putExtra(EXTRA_NAME, name)
          .putExtra(EXTRA_STRENGTH, levels.strength)
          .putExtra(EXTRA_BOOST, levels.voiceBoostDb),
      )
    }

    internal fun cancel(context: Context) {
      if (ExportCenter.state !is ExportState.Running) return
      context.startService(Intent(context, ExportService::class.java).setAction(ACTION_CANCEL))
    }
  }
}
