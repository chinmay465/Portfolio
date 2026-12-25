package com.chinmay.kavach.vpn

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.IOException
import java.util.Collections
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class DnsLoopTest {

    private val errors: MutableList<String> = Collections.synchronizedList(mutableListOf())

    private fun loop(
        load: () -> Unit = {},
        poll: (Int) -> PollResult,
        readQuery: () -> Unit = {},
    ) = DnsLoop(load, poll, readQuery, onError = { message, _ -> errors += message })

    private fun start(loop: DnsLoop) = Thread(loop, "test-dns").apply {
        isDaemon = true
        start()
    }

    private fun assertExits(thread: Thread) {
        thread.join(5_000)
        assertFalse("DNS thread is still running", thread.isAlive)
    }

    @Test
    fun stopWhileLoadingEndsThreadWithoutPolling() {
        val loading = CountDownLatch(1)
        val release = CountDownLatch(1)
        val polls = AtomicInteger()
        val loop = loop(
            load = { loading.countDown(); release.await() },
            // What polling closed descriptors does: nothing ever wakes it.
            poll = { polls.incrementAndGet(); CountDownLatch(1).await(); PollResult.IDLE },
        )
        val thread = start(loop)
        assertTrue(loading.await(5, TimeUnit.SECONDS))

        loop.stop()
        release.countDown()

        assertExits(thread)
        assertEquals(0, polls.get())
    }

    @Test
    fun stopIsNoticedWhenPollTimesOut() {
        val polling = CountDownLatch(1)
        val timeOut = CountDownLatch(1)
        val timeouts = Collections.synchronizedList(mutableListOf<Int>())
        val loop = loop(poll = { timeouts += it; polling.countDown(); timeOut.await(); PollResult.IDLE })
        val thread = start(loop)
        assertTrue(polling.await(5, TimeUnit.SECONDS))

        loop.stop()
        timeOut.countDown()

        assertExits(thread)
        assertEquals(1, timeouts.size)
        assertTrue("poll must not wait forever", timeouts.single() > 0)
    }

    @Test
    fun closedTunnelEndsLoop() {
        val results = ArrayDeque(listOf(PollResult.READABLE, PollResult.IDLE, PollResult.READABLE, PollResult.CLOSED))
        val reads = AtomicInteger()
        val thread = start(loop(poll = { results.removeFirst() }, readQuery = { reads.incrementAndGet() }))

        assertExits(thread)
        assertEquals(2, reads.get())
        assertEquals(emptyList<String>(), errors)
    }

    @Test
    fun failedLoadStillServesQueries() {
        val results = ArrayDeque(listOf(PollResult.READABLE, PollResult.CLOSED))
        val reads = AtomicInteger()
        val thread = start(
            loop(
                load = { throw IOException("unreadable list") },
                poll = { results.removeFirst() },
                readQuery = { reads.incrementAndGet() },
            ),
        )

        assertExits(thread)
        assertEquals(1, reads.get())
        assertEquals(listOf("Blocklist failed to load"), errors)
    }
}
