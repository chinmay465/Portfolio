package com.chinmay.kavach.vpn

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.experimental.runners.Enclosed
import org.junit.runner.RunWith
import org.junit.runners.Parameterized
import org.junit.runners.Parameterized.Parameters

/** Parameterized edge cases for [Packets]. */
@RunWith(Enclosed::class)
class PacketsEdgeCasesTest {

    /** Queries that reach the DNS server: the name is either parsed or null (forwarded as is). */
    @RunWith(Parameterized::class)
    class Questions(
        @Suppress("unused") private val case: String,
        private val dns: ByteArray,
        private val domain: String?,
        /** Expected end of the question within the DNS message, or -1. */
        private val questionEnd: Int,
    ) {
        private val packet = udpPacket(dns)
        private val query = Packets.parseDnsQuery(packet, packet.size)

        @Test
        fun parses() {
            assertNotNull(query)
            assertEquals(domain, query!!.domain)
            assertEquals(questionEnd, query.questionEnd)
            assertArrayEquals(dns, query.dnsPayload())
        }

        @Test
        fun blockedResponseKeepsOnlyHeaderAndQuestion() {
            if (questionEnd < 0) return
            val response = Packets.blockedDnsResponse(query!!)
            assertEquals(questionEnd, response.size)
            assertEquals(0x1234, Packets.u16(response, 0))
            assertEquals(0x8183, Packets.u16(response, 2)) // QR, RD, RA, NXDOMAIN
            assertEquals(1, Packets.u16(response, 4)) // QDCOUNT
            assertEquals(0, Packets.u16(response, 6))
            assertEquals(0, Packets.u16(response, 8))
            assertEquals(0, Packets.u16(response, 10))
            assertArrayEquals(dns.copyOfRange(12, questionEnd), response.copyOfRange(12, questionEnd))
        }

        companion object {
            private val pointer = byteArrayOf(0xC0.toByte(), 12)

            /** An EDNS0 OPT record: root name, type 41, 1232-byte UDP size, no options. */
            private val opt = byteArrayOf(0, 0, 41, 0x04, 0xD0.toByte(), 0, 0, 0, 0, 0, 0)

            /** Labels of the given lengths joined with dots. */
            private fun name(vararg labels: Int) = labels.joinToString(".") { "a".repeat(it) }

            private fun parsed(case: String, name: String, after: ByteArray = ByteArray(0), arCount: Int = 0): Array<Any?> {
                val question = qname(name) + typeAndClass()
                return arrayOf(case, dnsMessage(question + after, arCount = arCount), name, 12 + question.size)
            }

            private fun unparsed(case: String, body: ByteArray, qdCount: Int = 1): Array<Any?> =
                arrayOf(case, dnsMessage(body, qdCount = qdCount), null, -1)

            @JvmStatic
            @Parameters(name = "{0}")
            fun cases(): List<Array<Any?>> = listOf(
                parsed("root name", ""),
                parsed("63-byte label", name(63, 3)),
                parsed("253-character name", name(63, 63, 63, 61)),
                parsed("EDNS OPT record", "example.com", after = opt, arCount = 1),
                unparsed("254-character name", qname(name(63, 63, 63, 62)) + typeAndClass()),
                unparsed("QDCOUNT=0", qname("example.com") + typeAndClass(), qdCount = 0),
                unparsed("truncated inside a label", byteArrayOf(7, 'e'.code.toByte(), 'x'.code.toByte())),
                unparsed("truncated before the root byte", qname("example.com").dropLast(1).toByteArray()),
                unparsed("truncated before QTYPE", qname("example.com")),
                unparsed("truncated inside QCLASS", qname("example.com") + typeAndClass().copyOf(3)),
                unparsed("compression pointer as the name", pointer + typeAndClass()),
                unparsed("compression pointer after a label", byteArrayOf(3, 'w'.code.toByte(), 'w'.code.toByte(), 'w'.code.toByte()) + pointer + typeAndClass()),
                unparsed("reserved label type 0x40", byteArrayOf(0x40) + ByteArray(68)),
                unparsed("reserved label type 0x80", byteArrayOf(0x80.toByte()) + ByteArray(132)),
            )
        }
    }

    /** UDP length fields that disagree with the number of bytes actually read. */
    @RunWith(Parameterized::class)
    class UdpLength(
        @Suppress("unused") private val case: String,
        private val udpLength: Int,
        /** Expected DNS message length, or null if the packet is dropped. */
        private val dnsLength: Int?,
        private val domain: String?,
    ) {
        @Test
        fun parses() {
            val packet = udpPacket(DNS, udpLength = udpLength)
            val query = Packets.parseDnsQuery(packet, packet.size)
            if (dnsLength == null) {
                assertNull(query)
                return
            }
            assertNotNull(query)
            assertEquals(dnsLength, query!!.dnsLength)
            assertEquals(dnsLength, query.dnsPayload().size)
            assertEquals(domain, query.domain)
        }

        companion object {
            private val DNS = dnsMessage(qname("example.com") + typeAndClass())
            private val EXACT = 8 + DNS.size

            @JvmStatic
            @Parameters(name = "{0}")
            fun cases(): List<Array<Any?>> = listOf(
                arrayOf("longer than the data is clamped", EXACT + 100, DNS.size, "example.com"),
                arrayOf("maximum value is clamped", 0xFFFF, DNS.size, "example.com"),
                arrayOf("shorter than the data cuts the question", EXACT - 1, DNS.size - 1, null),
                arrayOf("header only has no name", 8 + 12, 12, null),
                arrayOf("shorter than a DNS header", 8 + 11, null, null),
                arrayOf("shorter than the UDP header", 7, null, null),
                arrayOf("zero", 0, null, null),
            )
        }
    }

    /** IPv4 options move the UDP header; the reply is built without them. */
    @RunWith(Parameterized::class)
    class IpOptions(private val optionBytes: Int) {
        private val dns = dnsMessage(qname("ads.example.com") + typeAndClass())
        private val packet = udpPacket(dns, ipOptions = ByteArray(optionBytes) { 1 }) // 1 = no-op

        @Test
        fun parsesAndRepliesToTheSender() {
            val query = Packets.parseDnsQuery(packet, packet.size)!!
            assertEquals(20 + optionBytes, query.ipHeaderLen)
            assertEquals("ads.example.com", query.domain)
            assertArrayEquals(dns, query.dnsPayload())

            val response = Packets.blockedDnsResponse(query)
            val reply = Packets.buildReply(query, response)
            assertEquals(0x45, reply[0].toInt())
            assertEquals(28 + response.size, reply.size)
            assertEquals(53, Packets.u16(reply, 20))
            assertEquals(40000, Packets.u16(reply, 22))
            assertArrayEquals(response, reply.copyOfRange(28, reply.size))
        }

        companion object {
            @JvmStatic
            @Parameters(name = "{0} option bytes")
            fun cases(): List<Int> = listOf(4, 8, 40)
        }
    }

    /** Header lengths that can't be right are dropped. */
    @RunWith(Parameterized::class)
    class BadHeaderLength(private val words: Int) {
        @Test
        fun isDropped() {
            val packet = queryPacket("example.com")
            packet[0] = (0x40 or words).toByte()
            assertNull(Packets.parseDnsQuery(packet, packet.size))
        }

        companion object {
            /** 0 and 4 words are under the 20-byte minimum; 15 words is longer than this packet. */
            @JvmStatic
            @Parameters(name = "IHL {0}")
            fun cases(): List<Int> = listOf(0, 4, 15)
        }
    }

    /** RFC 1071: an odd trailing byte is padded with a zero byte. */
    @RunWith(Parameterized::class)
    class Checksum(
        @Suppress("unused") private val case: String,
        private val bytes: ByteArray,
        private val expected: Int,
    ) {
        @Test
        fun matches() {
            assertEquals(expected, Packets.checksum(bytes, 0, bytes.size, 0))
        }

        @Test
        fun ignoresBytesOutsideTheRange() {
            val padded = byteArrayOf(0x55) + bytes + 0x55
            assertEquals(expected, Packets.checksum(padded, 1, bytes.size, 0))
        }

        companion object {
            private fun of(vararg v: Int) = ByteArray(v.size) { v[it].toByte() }

            @JvmStatic
            @Parameters(name = "{0}")
            fun cases(): List<Array<Any>> = listOf(
                arrayOf("empty", of(), 0xFFFF),
                arrayOf("RFC 1071 example", of(0x00, 0x01, 0xF2, 0x03, 0xF4, 0xF5, 0xF6, 0xF7), 0x220D),
                arrayOf("single byte", of(0xFF), 0x00FF),
                arrayOf("three bytes", of(0x00, 0x01, 0xF2), 0x0DFE),
                arrayOf("odd length with carries", of(0xFF, 0xFF, 0xFF, 0xFF, 0xFF), 0x00FF),
            )
        }
    }

    /** The UDP checksum of a reply verifies for both odd and even payload lengths. */
    @RunWith(Parameterized::class)
    class ReplyChecksum(private val payloadLength: Int) {
        @Test
        fun verifies() {
            val packet = queryPacket("example.com")
            val query = Packets.parseDnsQuery(packet, packet.size)!!
            val payload = ByteArray(payloadLength) { (0xFF - it).toByte() }
            val reply = Packets.buildReply(query, payload)

            val udpLength = 8 + payloadLength
            assertEquals(udpLength, Packets.u16(reply, 24))
            // Sum the pseudo-header and datagram here, padding by hand, so an
            // error in checksum()'s odd-byte handling can't cancel itself out.
            val pseudoHeader = reply.copyOfRange(12, 20) + byteArrayOf(0, 17) +
                reply.copyOfRange(24, 26)
            var data = pseudoHeader + reply.copyOfRange(20, reply.size)
            if (data.size % 2 != 0) data += 0
            var sum = (data.indices step 2).sumOf { Packets.u16(data, it) }
            while (sum > 0xFFFF) sum = (sum and 0xFFFF) + (sum ushr 16)
            assertEquals(0xFFFF, sum)
        }

        companion object {
            @JvmStatic
            @Parameters(name = "{0}-byte payload")
            fun cases(): List<Int> = listOf(12, 13, 511, 512)
        }
    }
}
