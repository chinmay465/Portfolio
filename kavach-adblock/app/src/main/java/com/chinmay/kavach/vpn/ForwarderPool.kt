package com.chinmay.kavach.vpn

import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit

/**
 * Runs DNS forwards on a fixed number of threads with a bounded queue. When
 * the upstream is slow and the queue fills, the oldest waiting query is
 * dropped: the app that sent it has most likely retried already, and the
 * newer query is the one worth answering.
 */
internal fun newForwarderPool(threads: Int, queueCapacity: Int): ThreadPoolExecutor =
    ThreadPoolExecutor(
        threads,
        threads,
        0L,
        TimeUnit.MILLISECONDS,
        ArrayBlockingQueue(queueCapacity),
        ThreadPoolExecutor.DiscardOldestPolicy(),
    )

/** True when a query queued at [queuedAtMs] waited so long that its answer is no longer wanted. */
internal fun isStale(queuedAtMs: Long, nowMs: Long, maxAgeMs: Long): Boolean = nowMs - queuedAtMs > maxAgeMs
