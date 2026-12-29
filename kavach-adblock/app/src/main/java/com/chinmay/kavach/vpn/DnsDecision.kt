package com.chinmay.kavach.vpn

/**
 * True when [query] should be answered with NXDOMAIN; otherwise it is forwarded
 * upstream. A query whose question couldn't be parsed is always forwarded:
 * there is no name to check and no question to echo back.
 */
internal fun shouldBlock(query: Packets.DnsQuery, isBlocked: (domain: String) -> Boolean): Boolean {
    val domain = query.domain ?: return false
    return query.questionEnd > 0 && isBlocked(domain)
}
