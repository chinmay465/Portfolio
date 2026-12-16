package com.chinmay.kavach.vpn

/**
 * How the downloaded list, your own blocks and your allows combine.
 *
 * 1. A domain you blocked yourself is always blocked (covers subdomains).
 * 2. Otherwise a domain on the blocklist is blocked unless you allowed it.
 *
 * Blocking a domain removes the same domain from your allows. Allowing a
 * domain removes any block of yours that would still cover it.
 */
object DomainRules {

    fun isBlocked(domain: String, list: DomainSet, custom: DomainSet, allowed: DomainSet): Boolean =
        custom.matches(domain) || (list.matches(domain) && !allowed.matches(domain))

    /** New (custom, allowed) sets after the user blocks [domain]. */
    fun block(domain: String, custom: Set<String>, allowed: Set<String>): Pair<Set<String>, Set<String>> =
        (custom + domain) to (allowed - domain)

    /** New (custom, allowed) sets after the user allows [domain]. */
    fun allow(domain: String, custom: Set<String>, allowed: Set<String>): Pair<Set<String>, Set<String>> =
        custom.filterNot { covers(it, domain) }.toSet() to (allowed + domain)

    private fun covers(rule: String, domain: String) = DomainSet.ruleMatches(rule, domain)

    private val VALID = Regex("^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$")


    /**
     * Turns what the user typed or pasted (a full link with scheme and path,
     * "*.example.com", "example.com.") into a bare domain, or a wildcard
     * pattern like "rr*---sn-ccoa-*.googlevideo.com". Returns null if it isn't
     * a valid domain or safe pattern.
     */
    fun normalize(input: String): String? {
        var s = input.trim().lowercase()
        s = stripScheme(s)
        s = s.substringBefore('/').substringBefore('?').substringBefore('#')
        s = s.substringAfterLast('@').substringBefore(':')
        s = s.removePrefix("*.").removePrefix(".").trimEnd('.')
        if (s in PUBLIC_SUFFIXES) return null
        if ('*' in s) return if (DomainSet.isSafePattern(s)) s else null
        return if (VALID.matches(s)) s else null
    }

    /** Drops "scheme://" only when it starts the input, not when it sits inside a path or query. */
    private fun stripScheme(s: String): String {
        val i = s.indexOf("://")
        if (i < 0) return s
        val firstDelimiter = s.indexOfAny(charArrayOf('/', '?', '#'))
        return if (firstDelimiter in 0 until i) s else s.substring(i + 3)
    }

    /**
     * Multi-label public suffixes. Blocking one would block every site under it
     * (amazon.co.in, bbc.co.uk), so these are rejected as rules. Single-label
     * TLDs are already rejected by [VALID].
     */
    private val PUBLIC_SUFFIXES = setOf(
        "co.in", "net.in", "org.in", "firm.in", "gen.in", "ind.in", "ac.in", "edu.in",
        "res.in", "gov.in", "nic.in", "mil.in",
        "co.uk", "org.uk", "me.uk", "ltd.uk", "plc.uk", "net.uk", "ac.uk", "gov.uk", "sch.uk",
        "com.au", "net.au", "org.au", "edu.au", "gov.au", "asn.au", "id.au",
        "co.nz", "net.nz", "org.nz", "govt.nz", "ac.nz",
        "co.jp", "or.jp", "ne.jp", "ac.jp", "go.jp",
        "co.za", "org.za", "gov.za", "ac.za", "net.za",
        "com.br", "net.br", "org.br", "gov.br", "edu.br",
        "com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn",
        "com.sg", "com.hk", "com.tw", "com.my", "com.mx", "com.ar", "com.tr", "com.pk", "com.bd", "com.ng",
        "co.kr", "or.kr", "co.id", "co.il", "co.th", "co.ke",
    )
}
