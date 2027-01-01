"""Prints the centre of the first UI element containing the given text; exits 1 if none."""
import re
import sys
import xml.etree.ElementTree as ET

path, wanted = sys.argv[1], sys.argv[2].lower()
try:
    nodes = list(ET.parse(path).iter("node"))
except (ET.ParseError, FileNotFoundError):
    sys.exit(1)
for node in nodes:
    if wanted in (node.get("text", "") + " " + node.get("content-desc", "")).lower():
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
        if x2 > x1 and y2 > y1:
            print((x1 + x2) // 2, (y1 + y2) // 2)
            sys.exit(0)
sys.exit(1)
