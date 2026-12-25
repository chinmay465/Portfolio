package com.chinmay.kavach.vpn

/** What one poll() of the tunnel found. */
internal enum class PollResult { IDLE, READABLE, CLOSED }

/**
 * The DNS thread's life cycle: load the blocklist, then read queries until
 * [stop] is called or the tunnel closes. Has no Android dependencies, so unit
 * tests can run it.
 *
 * [stop] can arrive while the blocklist is still loading, and the descriptors
 * may be closed by the time loading ends. poll() ignores closed descriptors
 * instead of reporting them, so the loop checks a flag rather than relying on
 * poll() to notice.
 */
internal class DnsLoop(
    private val load: () -> Unit,
    private val poll: (timeoutMs: Int) -> PollResult,
    private val readQuery: () -> Unit,
    private val onError: (message: String, e: Exception) -> Unit,
) : Runnable {
    @Volatile private var stopped = false

    fun stop() {
        stopped = true
    }

    override fun run() {
        try {
            load()
        } catch (e: Exception) {
            // Keep going: with the VPN up, ending here would leave the phone without DNS.
            onError("Blocklist failed to load", e)
        }

        try {
            while (!stopped) {
                when (poll(POLL_TIMEOUT_MS)) {
                    PollResult.IDLE -> Unit
                    PollResult.READABLE -> if (!stopped) readQuery()
                    PollResult.CLOSED -> return
                }
            }
        } catch (e: Exception) {
            onError("DNS loop stopped", e)
        }
    }

    companion object {
        /** stop() normally wakes poll() at once; this is only the fallback, so it's long to save battery. */
        const val POLL_TIMEOUT_MS = 30_000
    }
}
