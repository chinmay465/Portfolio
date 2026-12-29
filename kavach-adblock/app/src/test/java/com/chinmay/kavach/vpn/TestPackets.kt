package com.chinmay.kavach.vpn

/** Builders for the DNS messages and IPv4/UDP packets the tests feed to [Packets]. */

/** A name in wire format: length-prefixed labels and the root byte. An empty [name] is the root. */
internal fun qname(name: String): ByteArray =
    name.split('.').filter { it.isNotEmpty() }
        .flatMap { listOf(it.length.toByte()) + it.toByteArray().toList() }
        .toByteArray() + 0.toByte()

/** QTYPE and QCLASS (IN). */
internal fun typeAndClass(qtype: Int = 1): ByteArray = byteArrayOf(0, qtype.toByte(), 0, 1)

/** A query header (id 0x1234, RD set) followed by [body]. */
internal fun dnsMessage(body: ByteArray, qdCount: Int = 1, arCount: Int = 0): ByteArray =
    byteArrayOf(0x12, 0x34, 0x01, 0x00, 0, qdCount.toByte(), 0, 0, 0, 0, 0, arCount.toByte()) + body

/**
 * IPv4/UDP packet carrying [dns] from 10.111.222.1:40000 to 10.111.222.53:53.
 * [ipOptions] must be a multiple of 4 bytes long. [udpLength] overrides the UDP
 * length field to make it disagree with the data.
 */
internal fun udpPacket(
    dns: ByteArray,
    ipOptions: ByteArray = ByteArray(0),
    udpLength: Int = 8 + dns.size,
): ByteArray {
    val ihl = 20 + ipOptions.size
    val total = ihl + 8 + dns.size
    val p = ByteArray(total)
    p[0] = (0x40 or (ihl / 4)).toByte()
    Packets.put16(p, 2, total)
    p[8] = 64
    p[9] = 17
    byteArrayOf(10, 111, 222.toByte(), 1).copyInto(p, 12)
    byteArrayOf(10, 111, 222.toByte(), 53).copyInto(p, 16)
    ipOptions.copyInto(p, 20)
    Packets.put16(p, 10, Packets.checksum(p, 0, ihl, 0))
    Packets.put16(p, ihl, 40000)
    Packets.put16(p, ihl + 2, 53)
    Packets.put16(p, ihl + 4, udpLength)
    dns.copyInto(p, ihl + 8)
    return p
}

/** A well-formed query packet for [name]. */
internal fun queryPacket(name: String, qtype: Int = 1): ByteArray =
    udpPacket(dnsMessage(qname(name) + typeAndClass(qtype)))
