package com.chinmay465.nivant.audio

import java.util.concurrent.CopyOnWriteArraySet

internal sealed interface ExportState {
  data object Idle : ExportState
  data class Running(val name: String, val progress: Float, val secondsLeft: Int?) : ExportState
  data class Done(val copy: SavedCopy) : ExportState
  data class Failed(val name: String, val code: String, val detail: String) : ExportState

  fun toMap(): Map<String, Any?> = when (this) {
    Idle -> mapOf("status" to "idle")
    is Running -> mapOf(
      "status" to "running",
      "name" to name,
      "progress" to progress.toDouble(),
      "secondsLeft" to secondsLeft,
    )
    is Done -> mapOf(
      "status" to "done",
      "name" to copy.name,
      "uri" to copy.uri.toString(),
      "folder" to copy.folder,
      "seconds" to copy.tookMs / 1000.0,
      "model" to if (copy.fast) "fast" else "better",
    )
    is Failed -> mapOf("status" to "failed", "name" to name, "code" to code, "detail" to detail)
  }
}

/** The one export in progress. The service writes it; the app's screens read it. */
internal object ExportCenter {
  private val listeners = CopyOnWriteArraySet<(ExportState) -> Unit>()

  @Volatile
  var state: ExportState = ExportState.Idle
    private set

  fun set(next: ExportState) {
    state = next
    listeners.forEach { it(next) }
  }

  fun listen(listener: (ExportState) -> Unit) = listeners.add(listener)
  fun unlisten(listener: (ExportState) -> Unit) = listeners.remove(listener)
}
