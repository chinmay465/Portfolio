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
import android.os.SystemClock
import android.util.Log
import androidx.core.app.NotificationCompat
import java.io.File
import java.io.IOException
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * Saves a cleaned copy: takes the sound out, cleans it, and puts it back beside the untouched
 * picture. A foreground service, so a long video finishes with the screen off.
 */
class ExportService : Service() {
  private val main = Handler(Looper.getMainLooper())
  private var wakeLock: PowerManager.WakeLock? = null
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
    val stopFlag = AtomicBoolean(false).also { cancelled = it }
    wakeLock = getSystemService(PowerManager::class.java)
      .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "nivant:export")
      .apply { acquire(MAX_EXPORT_MS) }
    ExportCenter.set(ExportState.Running(name, 0f, null))
    val levels = CleanLevels(
      enabled = true,
      strength = intent.getFloatExtra(EXTRA_STRENGTH, 80f),
      voiceBoostDb = intent.getFloatExtra(EXTRA_BOOST, 0f),
    )
    val audioTrack = intent.getIntExtra(EXTRA_TRACK, 0)
    val model = SaveModel.of(intent.getStringExtra(EXTRA_MODEL))
    thread(name = "nivant-export") {
      val result = runCatching { save(uri, name, audioTrack, levels, model, stopFlag) }
      main.post {
        // After a cancel there is nobody to tell.
        if (!stopFlag.get()) result.fold(::done) { fail(name, codeFor(it), it) }
      }
    }
    return START_NOT_STICKY
  }

  private fun save(
    uri: Uri,
    name: String,
    audioTrack: Int,
    levels: CleanLevels,
    model: SaveModel,
    stopFlag: AtomicBoolean,
  ): SavedCopy {
    val details = try {
      MediaFiles.inspect(this, uri)
    } catch (e: Exception) {
      throw ExportFailure("unreadable", e)
    }
    if (details.audioMime == null) throw ExportFailure("no-audio")
    if (!details.audioPlayable) throw ExportFailure("unsupported")
    val exports = File(cacheDir, "export")
    // Left behind only if the phone killed an earlier export.
    exports.deleteRecursively()
    val folder = File(exports, System.nanoTime().toString()).apply { mkdirs() }
    try {
      if (StatFs(folder.path).availableBytes < (details.sizeBytes ?: 0L) + SPARE_BYTES) throw ExportFailure("no-space")
      val hasPicture = details.videoMime != null
      val progress = Progress(name, details.durationMs ?: 0L, stopFlag)
      val reattacher = Reattacher(this, stopFlag::get) { progress.at(it, CLEANING_SHARE, 1f) }
      if (hasPicture) reattacher.checkPicture(uri)

      val began = SystemClock.elapsedRealtime()
      val cleaner = SoundCleaner(this, levels, stopFlag::get) { progress.at(it, 0f, CLEANING_SHARE) }
      val sound = cleaner.clean(uri, audioTrack, details.durationMs ?: 0L, model, File(folder, "sound.aac"))
      val cleaned = SystemClock.elapsedRealtime()
      val copyName = MediaFiles.copyName(name, if (hasPicture) "mp4" else "m4a")
      val copy = MediaFiles.create(this, copyName, hasPicture) { reattacher.write(uri, sound, hasPicture, it) }
      val ended = SystemClock.elapsedRealtime()
      Log.i(TAG, "Saved ${details.durationMs} ms with the ${if (cleaner.usedFast) "fast" else "better"} model: cleaned in ${cleaned - began} ms, reattached in ${ended - cleaned} ms")
      return copy.copy(tookMs = ended - began, fast = cleaner.usedFast)
    } finally {
      folder.deleteRecursively()
    }
  }

  /** Turns a position in the file into a percentage and a guess at the time left. */
  private inner class Progress(
    private val name: String,
    private val durationMs: Long,
    private val stopFlag: AtomicBoolean,
  ) {
    private val began = SystemClock.elapsedRealtime()
    private var last = 0L

    fun at(positionUs: Long, from: Float, to: Float) {
      val now = SystemClock.elapsedRealtime()
      if (now - last < 500 || durationMs <= 0) return
      last = now
      val part = (positionUs / 1000f / durationMs).coerceIn(0f, 1f)
      val progress = from + (to - from) * part
      val spent = now - began
      val left = if (spent > 5_000 && progress > 0.01f) (spent / 1000f * (1 - progress) / progress).toInt() else null
      main.post { if (!stopFlag.get()) report(name, progress, left) }
    }
  }

  private fun report(name: String, progress: Float, secondsLeft: Int?) {
    ExportCenter.set(ExportState.Running(name, progress, secondsLeft))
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
    ExportCenter.set(ExportState.Idle)
    stop()
  }

  private fun done(copy: SavedCopy) {
    ExportCenter.set(ExportState.Done(copy))
    notifyResult("Saved without the noise", copy.name)
    stop()
  }

  private fun fail(name: String, code: String, cause: Throwable?) {
    if (cause != null) Log.w(TAG, "Save failed: $code", cause)
    val detail = generateSequence(cause) { it.cause }.take(4).joinToString(" < ") {
      "${it.javaClass.simpleName}: ${it.message}"
    }
    ExportCenter.set(ExportState.Failed(name, code, detail))
    notifyResult("Couldn't save the copy", name)
    stop()
  }

  private fun stop() {
    busy = false
    wakeLock?.let { if (it.isHeld) it.release() }
    wakeLock = null
    stopForeground(STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  // Android 15 and later give this kind of work six hours a day.
  override fun onTimeout(startId: Int, fgsType: Int) {
    val name = (ExportCenter.state as? ExportState.Running)?.name ?: "video"
    cancelled.set(true)
    fail(name, "timeout", null)
  }

  override fun onDestroy() {
    cancelled.set(true)
    super.onDestroy()
  }

  private fun codeFor(e: Throwable): String = when {
    isOutOfSpace(e) -> "no-space"
    e is ExportFailure -> e.code
    e is SecurityException || e is java.io.FileNotFoundException -> "unreadable"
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
    private const val TAG = "NivantExport"
    private const val CHANNEL = "export"
    private const val NOTE_RUNNING = 1
    private const val NOTE_RESULT = 2
    private const val ACTION_CANCEL = "com.chinmay465.nivant.CANCEL"
    private const val EXTRA_NAME = "name"
    private const val EXTRA_STRENGTH = "strength"
    private const val EXTRA_BOOST = "boost"
    private const val EXTRA_TRACK = "track"
    private const val EXTRA_MODEL = "model"
    private const val CLEANING_SHARE = 0.92f
    private const val SPARE_BYTES = 200L * 1024 * 1024
    private const val MAX_EXPORT_MS = 6L * 60 * 60 * 1000

    internal fun start(context: Context, uri: Uri, name: String, levels: CleanLevels, audioTrack: Int, model: String) {
      context.startForegroundService(
        Intent(context, ExportService::class.java)
          .setData(uri)
          // Keeps the file readable for the service even if the app's screen is closed.
          .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
          .putExtra(EXTRA_NAME, name)
          .putExtra(EXTRA_STRENGTH, levels.strength)
          .putExtra(EXTRA_BOOST, levels.voiceBoostDb)
          .putExtra(EXTRA_TRACK, audioTrack)
          .putExtra(EXTRA_MODEL, model),
      )
    }

    internal fun cancel(context: Context) {
      if (ExportCenter.state !is ExportState.Running) return
      context.startService(Intent(context, ExportService::class.java).setAction(ACTION_CANCEL))
    }
  }
}
