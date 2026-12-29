package com.chinmay.kavach.vpn

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DnsDecisionTest {

    private val list = DomainSet(setOf("doubleclick.net"))

    private fun parse(packet: ByteArray) = Packets.parseDnsQuery(packet, packet.size)!!

    @Test
    fun blocksListedDomainAndSubdomains() {
        assertTrue(shouldBlock(parse(queryPacket("doubleclick.net")), list::matches))
        assertTrue(shouldBlock(parse(queryPacket("Ad.G.DoubleClick.net")), list::matches))
    }

    @Test
    fun forwardsUnlistedDomain() {
        assertFalse(shouldBlock(parse(queryPacket("example.com")), list::matches))
    }

    @Test
    fun checksTheLowerCasedName() {
        val checked = mutableListOf<String>()
        shouldBlock(parse(queryPacket("Example.COM"))) { checked.add(it) }
        assertEquals(listOf("example.com"), checked)
    }

    @Test
    fun forwardsUnparseableQuestionWithoutCheckingIt() {
        val unparseable = listOf(
            dnsMessage(qname("doubleclick.net")), // no QTYPE/QCLASS
            dnsMessage(qname("doubleclick.net") + typeAndClass(), qdCount = 0),
            dnsMessage(byteArrayOf(0xC0.toByte(), 12) + typeAndClass()),
        )
        for (dns in unparseable) {
            assertFalse(shouldBlock(parse(udpPacket(dns))) { error("checked $it") })
        }
    }
}
