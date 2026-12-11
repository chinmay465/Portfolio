package com.chinmay.kavach.vpn

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DomainSetTest {

    private fun set(vararg lines: String) =
        DomainSet(HashSet<String>().also { DomainSet.parseInto(lines.asSequence(), it) })

    @Test
    fun matchesSubdomains() {
        val s = set("doubleclick.net")
        assertTrue(s.matches("doubleclick.net"))
        assertTrue(s.matches("ad.g.doubleclick.net"))
        assertFalse(s.matches("notdoubleclick.net"))
        assertFalse(s.matches("net"))
    }

    @Test
    fun parsesHostsFileFormat() {
        val s = set(
            "# comment",
            "127.0.0.1 localhost",
            "0.0.0.0 0.0.0.0",
            "0.0.0.0 ads.example.com   # trailing comment",
            "tracker.example.org",
            "::1 ip6-localhost",
        )
        assertEquals(2, s.size)
        assertTrue(s.matches("ads.example.com"))
        assertTrue(s.matches("tracker.example.org"))
        assertFalse(s.matches("example.com"))
    }

    @Test
    fun wildcardPatternsMatchWithinOneLabel() {
        val s = set("rr*---sn-ccoa-*.googlevideo.com")
        assertTrue(s.matches("rr2---sn-ccoa-cagz.googlevideo.com"))
        assertTrue(s.matches("rr1---sn-ccoa-cags.googlevideo.com"))
        assertTrue(s.matches("rr10---sn-ccoa-x9.googlevideo.com"))
        assertFalse(s.matches("rr2---sn-2ocvhc-50.googlevideo.com"))
        assertFalse(s.matches("googlevideo.com"))
        // * never crosses a dot
        assertFalse(s.matches("rr2.evil---sn-ccoa-x.googlevideo.com"))
    }

    @Test
    fun exactDomainsMatchThemselvesAndTheirSubdomainsOnly() {
        val s = set("ads.example.com")
        assertTrue(s.matches("ads.example.com"))
        assertTrue(s.matches("x.ads.example.com"))
        assertTrue(s.matches("a.b.ads.example.com"))
        assertFalse(s.matches("example.com"))           // parent
        assertFalse(s.matches("www.example.com"))       // sibling
        assertFalse(s.matches("badads.example.com"))    // same suffix, different label
        assertFalse(s.matches("ads.example.co"))
        assertFalse(s.matches("ads.example.com.evil.net"))
        assertFalse(s.matches(""))
    }

    @Test
    fun leadingStarInAListCoversOneLabelBelowTheDomain() {
        val s = set("*.example.com")
        assertTrue(s.matches("cdn.example.com"))
        assertTrue(s.matches("ads-1.example.com"))
        // * stands for one label, so neither the bare domain nor deeper names match.
        assertFalse(s.matches("example.com"))
        assertFalse(s.matches("a.b.example.com"))
        assertFalse(s.matches("badexample.com"))
        assertFalse(s.matches("cdn.example.com.evil.net"))
        assertFalse(s.matches("cdn.example.org"))
    }

    @Test
    fun patternsMatchTheWholeHostButNotItsSubdomains() {
        val s = set("ads*.example.com")
        assertTrue(s.matches("ads.example.com"))        // * may be empty
        assertTrue(s.matches("ads2.example.com"))
        assertTrue(s.matches("ads-eu-1.example.com"))
        assertFalse(s.matches("x.ads2.example.com"))
        assertFalse(s.matches("myads2.example.com"))    // anchored at the start
        assertFalse(s.matches("ads2.example.com.evil.net"))
        assertFalse(s.matches("ads_2.example.com"))     // only letters, digits, hyphens
    }

    @Test
    fun listEntriesIgnoreCaseAndTrailingDots() {
        val s = set(
            "0.0.0.0 ADS.Example.COM.",
            "RR*---SN-ccoa-*.GoogleVideo.com",
            "*.Tracker.ORG.",
        )
        assertEquals(3, s.size)
        assertTrue(s.matches("ads.example.com"))
        assertTrue(s.matches("rr2---sn-ccoa-cagz.googlevideo.com"))
        assertTrue(s.matches("cdn.tracker.org"))
    }

    @Test
    fun matchingIgnoresCaseAndTrailingDotOfTheHost() {
        val s = set("ads.example.com", "rr*---sn-ccoa-*.googlevideo.com", "*.tracker.org")
        assertTrue(s.matches("Ads.Example.COM"))
        assertTrue(s.matches("ads.example.com."))
        assertTrue(s.matches("X.ADS.example.com."))
        assertTrue(s.matches("RR2---SN-CCOA-CAGZ.googlevideo.com."))
        assertTrue(s.matches("CDN.Tracker.Org."))
        assertFalse(s.matches("Example.COM."))
        assertFalse(s.matches("."))
        assertFalse(s.matches(".."))
    }

    @Test
    fun singleRulesMatchLikeTheSet() {
        assertTrue(DomainSet.ruleMatches("example.com", "example.com"))
        assertTrue(DomainSet.ruleMatches("example.com", "WWW.Example.com."))
        assertFalse(DomainSet.ruleMatches("example.com", "badexample.com"))
        assertFalse(DomainSet.ruleMatches("ads.example.com", "example.com"))
        assertTrue(DomainSet.ruleMatches("*.example.com", "Cdn.Example.com."))
        assertFalse(DomainSet.ruleMatches("*.example.com", "example.com"))
        assertFalse(DomainSet.ruleMatches("*.example.com", "a.b.example.com"))
    }

    @Test
    fun unsafePatternsInListsAreIgnored() {
        val s = set("*.com", "*", "ads.*.com", "*.example.com")
        assertFalse(s.matches("google.com"))
        assertTrue(s.matches("cdn.example.com"))
    }
}
