"""Takes the index out of an MKV, as in a download that stopped early: break_mkv.py in.mkv out.mkv"""
import sys

CUES, SEEK_HEAD = b"\x1c\x53\xbb\x6b", b"\x11\x4d\x9b\x74"
data = bytearray(open(sys.argv[1], "rb").read())


def element(at):
    """id, start of contents, end"""
    n = 9 - data[at].bit_length()
    m = 9 - data[at + n].bit_length()
    size = int.from_bytes(data[at + n:at + n + m], "big") & ((1 << 7 * m) - 1)
    unknown = size == (1 << 7 * m) - 1
    return bytes(data[at:at + n]), at + n + m, len(data) if unknown else at + n + m + size


at = element(0)[2]
at = element(at)[1]
gone = 0
while at < len(data):
    name, _, end = element(at)
    if name in (CUES, SEEK_HEAD):
        # A "nothing here" element of the same length.
        data[at:at + 9] = b"\xec\x01" + (end - at - 9).to_bytes(7, "big")
        gone += 1
    at = end
open(sys.argv[2], "wb").write(data)
print(f"Took out {gone} index parts")
assert gone == 2
