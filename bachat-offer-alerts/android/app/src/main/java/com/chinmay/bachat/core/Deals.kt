package com.chinmay.bachat.core

// Port of shared/deal.ts.

enum class Tier { EXTRAORDINARY, NORMAL }

data class Match(val notify: Boolean, val matches: Boolean, val tier: Tier?, val reason: String)

object Deals {
    private val NOT_STORE = Regex(
        """^https?://(?:[a-z0-9-]+\.)*(?:t\.me|telegram\.(?:me|org)|telesco\.pe|reddit\.com|redd\.it|whatsapp\.com|wa\.me|instagram\.com|youtube\.com|youtu\.be|x\.com|twitter\.com)(?:[/?#]|$)""",
        RegexOption.IGNORE_CASE,
    )
    val ONLY_DISCOUNT = Regex("""^(?:flat|upto|up to|extra|get)?\s*\d{1,3}\s*%\s*(?:off|discount|cashback)?\s*[!.]*$""", RegexOption.IGNORE_CASE)
    private val LEAD = Regex("""^[^\p{L}\p{N}₹\[(]+""")
    private val LETTER = Regex("""\p{L}""")

    fun stripLead(line: String) = LEAD.replace(line, "")

    /** Hype like "Grab this deal now!": short, no numbers, no store, ends in "!". */
    private val HYPE = Regex("""^[^0-9]{1,70}!$""")
    private val TRAIL = Regex("""[^\p{L}\p{N})\]!?.%₹]+$""")

    private fun isHype(line: String, catalog: Catalog?) =
        HYPE.matches(line) && line.split(Regex("\\s+")).size <= 9 && (catalog == null || Platforms.detect(catalog, line) == "other")

    fun titleOf(text: String, catalog: Catalog? = null): String {
        var fallback = ""
        for (raw in text.split('\n')) {
            val line = TRAIL.replace(stripLead(raw.replace("~~", "")), "").trim()
            if (!LETTER.containsMatchIn(line) || line.startsWith("http://", true) || line.startsWith("https://", true)) continue
            if (ONLY_DISCOUNT.matches(line) || isHype(line, catalog)) {
                if (fallback.isEmpty()) fallback = line
                continue
            }
            return if (line.length > 120) line.substring(0, 117).trimEnd() + "…" else line
        }
        return fallback.ifEmpty { text.take(120) }
    }

    fun toDeal(catalog: Catalog, post: RawPost, sourceId: String, sourceName: String, now: Long = System.currentTimeMillis()): Deal {
        val store = post.links.firstOrNull { !NOT_STORE.containsMatchIn(it) }
        return Deal(
            id = "$sourceId:${post.id}",
            source = sourceId,
            sourceName = sourceName,
            title = titleOf(post.text, catalog),
            text = if (post.text.length > 700) post.text.substring(0, 697) + "…" else post.text,
            url = store ?: post.postUrl,
            postUrl = post.postUrl,
            image = post.image,
            postedAt = post.postedAt,
            firstSeen = now,
            platform = Platforms.detect(catalog, post.text, post.links),
            d = Discount.extract(post.text),
        )
    }

    private val NON_WORD = Regex("[^\\p{L}\\p{N}]+")

    /**
     * The same deal posted more than once (by several channels, or twice by one): same store,
     * discount, price and title words. A post with no discount or price, or no title, keys on
     * its own id, so vague posts ("Mega Loot Deals") are never merged.
     */
    fun repostKey(deal: Deal): String {
        val words = NON_WORD.replace(deal.title.lowercase(), " ").trim()
        if (words.isEmpty() || (deal.percent == null && deal.d.price == null)) return deal.id
        return "${deal.platform}|${deal.percent ?: ""}|${deal.d.price ?: ""}|$words"
    }

    /** Each deal once: for reposts, keep the earliest post. Order is kept. */
    fun dedupe(deals: List<Deal>): List<Deal> {
        val first = HashMap<String, Deal>()
        for (d in deals) {
            val key = repostKey(d)
            val seen = first[key]
            if (seen == null || d.postedAt < seen.postedAt) first[key] = d
        }
        val keep = first.values.mapTo(HashSet()) { it.id }
        return deals.filter { it.id in keep }
    }

    /** The "Under ₹50" list: deals at or below this price, plus ₹1 and free deals. */
    const val CHEAP_UNDER = 50

    /** A rupee amount in a title ("@ ₹29", "Rs. 49", "₹1,099"), but not an amount off ("₹20 off"). */
    private val STATED_PRICE = Regex(
        """(?:₹|\brs\.?|\binr\b|@)\s*(\d[\d,]*(?:\.\d+)?)(?!\d)(?!,\d)(?!\.\d)(?!\s*(?:/-\s*)?(?:off|cashback|cash back|discount|instant|back)\b)""",
        RegexOption.IGNORE_CASE,
    )

    /** What the deal costs: the price read with the discount, else the lowest amount in the title. */
    fun shownPrice(deal: Deal): Double? =
        deal.d.price ?: STATED_PRICE.findAll(deal.title).mapNotNull { it.groupValues[1].replace(",", "").toDoubleOrNull() }.minOrNull()

    /** For the "Under ₹50" list: ₹1 and free deals, and anything priced below ₹50. */
    fun isUnderPrice(deal: Deal, limit: Int = CHEAP_UNDER): Boolean {
        if (deal.d.kind == Kind.FREE) return true
        val p = shownPrice(deal) ?: return false
        return p < limit
    }

    fun isNow(deal: Deal, nowHours: Int, now: Long) = now - deal.postedAt <= nowHours * 3_600_000L

    private fun quietNow(q: Quiet, hour: Int): Boolean {
        if (!q.enabled || q.from == q.to) return false
        return if (q.from < q.to) hour >= q.from && hour < q.to else hour >= q.from || hour < q.to
    }

    private fun contains(text: String, words: List<String>): String? {
        val t = text.lowercase()
        return words.firstOrNull { t.contains(it) }
    }

    /** Same rules as matchDeal in shared/deal.ts. */
    fun match(deal: Deal, s: Settings, now: Long, localHour: Int): Match {
        fun no(reason: String) = Match(false, false, null, reason)
        contains(deal.text, s.muted)?.let { return no("mentions “$it”, which you muted") }

        val fresh = isNow(deal, s.nowHours, now)
        if (fresh && !s.agesNow) return no("offers posted now are switched off")
        if (!fresh && !s.agesEarlier) return no("posted more than ${s.nowHours} h ago")

        val platformOn = s.platformOn(deal.platform)
        if (s.extraordinary.enabled && Discount.isExtraordinary(deal.d, s.extraordinary.threshold) && (s.extraordinary.anyPlatform || platformOn)) {
            return Match(true, true, Tier.EXTRAORDINARY, if (deal.d.priceError) "price error" else "${deal.percent}% off")
        }
        if (!platformOn) return no("store switched off")
        if (s.keywords.isNotEmpty() && contains(deal.text, s.keywords) == null) return no("none of your keywords")
        val p = deal.percent
        if (p == null) {
            if (!s.includeNoDiscount) return no("no discount stated")
        } else {
            if (deal.d.upTo && !s.includeUpTo) return no("only an “up to” claim")
            if (p < s.minDiscount) return no("$p% is under your ${s.minDiscount}%")
        }
        val quiet = quietNow(s.quiet, localHour)
        return Match(!quiet, true, Tier.NORMAL, if (quiet) "quiet hours" else "matches")
    }

    private fun money(v: Double) = if (v == Math.floor(v)) v.toLong().toString() else v.toString()

    fun notification(catalog: Catalog, deal: Deal, tier: Tier): Pair<String, String> {
        val pct = deal.percent?.let { "${if (deal.d.upTo) "Up to " else ""}$it% off" } ?: ""
        val head = if (tier == Tier.EXTRAORDINARY) (if (deal.d.priceError) "🚨 Price error" else "🚨 $pct") else pct.ifEmpty { "New offer" }
        val store = if (deal.platform == "other") deal.sourceName else catalog.platform(deal.platform).name
        val price = deal.d.price?.let { p -> " · ₹${money(p)}" + (deal.d.mrp?.let { " (MRP ₹${money(it)})" } ?: "") } ?: ""
        return "$head · $store" to "${deal.title}$price"
    }
}
