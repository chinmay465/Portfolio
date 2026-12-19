package com.chinmay.kavach.vpn

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Collections
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

class ForwarderPoolTest {

    @Test
    fun dropsOldestQueuedTaskWhenFull() {
        val pool = newForwarderPool(threads = 1, queueCapacity = 2)
        val started = CountDownLatch(1)
        val release = CountDownLatch(1)
        val ran = Collections.synchronizedList(mutableListOf<String>())

        pool.execute { started.countDown(); release.await() }
        assertTrue(started.await(5, TimeUnit.SECONDS))
        for (name in listOf("a", "b", "c")) pool.execute { ran += name }
        assertEquals(2, pool.queue.size)

        release.countDown()
        pool.shutdown()
        assertTrue(pool.awaitTermination(5, TimeUnit.SECONDS))
        assertEquals(listOf("b", "c"), ran)
    }

    @Test
    fun staleAfterMaxAge() {
        assertFalse(isStale(queuedAtMs = 1_000, nowMs = 5_000, maxAgeMs = 4_000))
        assertTrue(isStale(queuedAtMs = 1_000, nowMs = 5_001, maxAgeMs = 4_000))
    }
}
