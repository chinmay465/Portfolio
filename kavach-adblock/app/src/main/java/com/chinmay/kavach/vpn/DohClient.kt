package com.chinmay.kavach.vpn

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URI
import java.util.concurrent.atomic.AtomicLongArray

/**
 * DNS-over-HTTPS (RFC 8484) client. Queries leave the phone encrypted, so the
 * Wi-Fi owner, the mobile carrier or anyone on the network can't read or log
 * which domains your apps look up. There is deliberately no plaintext fallback.
 *
 * An endpoint that fails is skipped for [backoffMs], so while Cloudflare is
 * unreachable lookups go straight to Quad9 instead of waiting for Cloudflare
 * to time out on every query. Once the backoff is over, one query re-checks
 * the endpoint while the others keep using the fallback. Safe to call from
 * several threads at once.
 */
class DohClient internal constructor(
    private val endpoints: List<String>,
    private val connectTimeoutMs: Int,
    private val readTimeoutMs: Int,
    private val backoffMs: Long,
    requireHttps: Boolean,
    private val nowMs: () -> Long = { System.nanoTime() / 1_000_000 },
) {
    constructor(endpoints: List<String> = DEFAULT_ENDPOINTS) : this(
        endpoints,
        CONNECT_TIMEOUT_MS,
        READ_TIMEOUT_MS,
        BACKOFF_MS,
        requireHttps = true,
    )

    /** Test constructor: one timeout for connect and read. */
    internal constructor(endpoints: List<String>, timeoutMs: Int, requireHttps: Boolean) :
        this(endpoints, timeoutMs, timeoutMs, BACKOFF_MS, requireHttps)

    /**
     * Per endpoint: 0 when healthy, otherwise the time ([nowMs]) until which it
     * is skipped. Times are offset by [EPOCH] so a real deadline is never 0.
     */
    private val retryAt = AtomicLongArray(endpoints.size)

    init {
        require(endpoints.isNotEmpty())
        if (requireHttps) require(endpoints.all { it.startsWith("https://") }) { "DoH endpoints must be https" }
    }

    /** Sends [query] (a raw DNS message) and returns the raw DNS response. */
    @Throws(IOException::class)
    fun resolve(query: ByteArray): ByteArray {
        var last: IOException? = null
        for (i in attemptOrder()) {
            try {
                val response = post(endpoints[i], query)
                retryAt.set(i, 0)
                return response
            } catch (e: IOException) {
                retryAt.set(i, now() + backoffMs)
                last = e
            }
        }
        throw last ?: IOException("No DoH endpoint")
    }

    /**
     * Healthy endpoints first, in the configured order. An endpoint whose
     * backoff has run out is claimed by this query alone (its deadline is pushed
     * forward), so concurrent queries don't all stall on it again. Endpoints
     * still backing off come last, soonest first, so a query still has
     * somewhere to go when every endpoint has failed recently.
     */
    private fun attemptOrder(): List<Int> {
        val now = now()
        val healthy = ArrayList<Int>(endpoints.size)
        val backingOff = ArrayList<Pair<Int, Long>>()
        for (i in endpoints.indices) {
            val at = retryAt.get(i)
            when {
                at == 0L -> healthy += i
                at <= now && retryAt.compareAndSet(i, at, now + backoffMs) -> healthy += i
                else -> backingOff += i to retryAt.get(i)
            }
        }
        backingOff.sortBy { it.second }
        return healthy + backingOff.map { it.first }
    }

    private fun now(): Long = nowMs() + EPOCH

    private fun post(url: String, query: ByteArray): ByteArray {
        val conn = URI(url).toURL().openConnection() as HttpURLConnection
        conn.connectTimeout = connectTimeoutMs
        conn.readTimeout = readTimeoutMs
        conn.requestMethod = "POST"
        conn.doOutput = true
        conn.instanceFollowRedirects = false
        conn.useCaches = false
        conn.setRequestProperty("Content-Type", DNS_MESSAGE)
        conn.setRequestProperty("Accept", DNS_MESSAGE)
        // Don't send the default User-Agent, which names the phone model and Android version.
        conn.setRequestProperty("User-Agent", "Kavach")
        conn.setFixedLengthStreamingMode(query.size)
        conn.outputStream.use { it.write(query) }

        val code = conn.responseCode
        if (code != HttpURLConnection.HTTP_OK) {
            conn.errorStream?.close()
            throw IOException("DoH HTTP $code")
        }
        val type = conn.contentType ?: ""
        if (!type.startsWith(DNS_MESSAGE)) {
            conn.inputStream.close()
            throw IOException("Unexpected DoH content type")
        }
        // Streams are closed but the connection is kept for reuse (HTTP keep-alive).
        return conn.inputStream.use { input ->
            val body = input.readBytes()
            if (body.size < 12 || body.size > MAX_DNS_MESSAGE) throw IOException("Bad DoH response size")
            body
        }
    }

    companion object {
        private const val DNS_MESSAGE = "application/dns-message"
        private const val MAX_DNS_MESSAGE = 65_535

        /** Short, so two stalled Cloudflare addresses cost about 3 s before Quad9 is tried. */
        private const val CONNECT_TIMEOUT_MS = 1_500
        private const val READ_TIMEOUT_MS = 3_000
        private const val BACKOFF_MS = 30_000L

        /** Keeps deadlines away from 0, which means "healthy", whatever the clock reads. */
        private const val EPOCH = 1L shl 62

        /**
         * Cloudflare first, then Quad9 as a different operator. Both state that
         * they don't store the client IP alongside queries. The IP-literal
         * Cloudflare URLs need no DNS lookup to bootstrap.
         */
        val DEFAULT_ENDPOINTS = listOf(
            "https://1.1.1.1/dns-query",
            "https://1.0.0.1/dns-query",
            "https://dns.quad9.net/dns-query",
        )
    }
}
