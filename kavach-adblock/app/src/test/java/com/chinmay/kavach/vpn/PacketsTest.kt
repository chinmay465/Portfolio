package com.chinmay.kavach.vpn

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PacketsTest {

    @Test
    fun parsesQueryName() {
        val p = queryPacket("Ads.DoubleClick.net")
        val q = Packets.parseDnsQuery(p, p.size)
        assertNotNull(q)
        assertEquals("ads.doubleclick.net", q!!.domain)
    }

    @Test
    fun ignoresNonDns() {
        val p = queryPacket("example.com")
        Packets.put16(p, 22, 443)
        assertNull(Packets.parseDnsQuery(p, p.size))
    }

    @Test
    fun blockedReplyIsValidNxdomain() {
        val p = queryPacket("ads.example.com")
        val q = Packets.parseDnsQuery(p, p.size)!!
        val reply = Packets.buildReply(q, Packets.blockedDnsResponse(q))

        // IPv4 header checksum verifies to zero.
        assertEquals(0, Packets.checksum(reply, 0, 20, 0))
        // Addresses and ports are swapped.
        assertEquals(53, Packets.u16(reply, 20))
        assertEquals(40000, Packets.u16(reply, 22))
        assertEquals(10, reply[12].toInt())
        assertEquals(53, reply[15].toInt() and 0xFF)
        // Same transaction id, QR set, RCODE = NXDOMAIN.
        assertEquals(0x1234, Packets.u16(reply, 28))
        assertEquals(0x80, reply[30].toInt() and 0x80)
        assertEquals(3, reply[31].toInt() and 0x0F)
        // UDP checksum verifies to zero with the pseudo-header.
        val udpLen = Packets.u16(reply, 24)
        val pseudo = Packets.u16(reply, 12) + Packets.u16(reply, 14) +
            Packets.u16(reply, 16) + Packets.u16(reply, 18) + 17 + udpLen
        assertEquals(0, Packets.checksum(reply, 20, udpLen, pseudo))
    }
}
