package com.chinmay.bachat.core

import java.net.URI

/** Short and affiliate links, and which addresses are safe to follow. Keep in step with shared/links.ts. */
object Links {
    private val INTERNAL = Regex("""(?:^|\.)(?:localhost|local|internal|lan|home|corp|intranet)$""")
    private val DIGITS = Regex("""^[\d.]+$""")

    fun isShortLink(catalog: Catalog, url: String) = catalog.shorteners.any { Platforms.onDomain(url, it) }

    /** Only plain web addresses on public host names: no IP addresses, localhost or internal names. */
    fun isPublicWebUrl(url: String): Boolean {
        val u = try {
            URI(url.trim())
        } catch (e: Exception) {
            return false
        }
        val scheme = u.scheme?.lowercase()
        if (scheme != "https" && scheme != "http") return false
        if (u.rawUserInfo != null) return false
        val host = u.host?.lowercase() ?: return false
        if (!host.contains('.') || host.startsWith("[") || DIGITS.matches(host)) return false
        return !INTERNAL.containsMatchIn(host)
    }

    /**
     * Follows a short link's redirects (at most [maxHops]) with [next], which returns the
     * redirect target of one address or null. Returns the store page, or null.
     */
    fun resolve(catalog: Catalog, url: String, maxHops: Int = 5, next: (String) -> String?): String? {
        if (!isShortLink(catalog, url)) return null
        var current = url
        for (hop in 0 until maxHops) {
            if (!isPublicWebUrl(current)) return null
            val location = try {
                next(current)
            } catch (e: Exception) {
                null
            } ?: break
            current = try {
                URI(current).resolve(location.trim()).toString()
            } catch (e: Exception) {
                break
            }
        }
        return if (current != url && isPublicWebUrl(current) && !isShortLink(catalog, current)) current else null
    }
}
