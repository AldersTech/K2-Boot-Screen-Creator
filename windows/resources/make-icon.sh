#!/bin/sh
# Rebuild icon.ico from the Mac app's icon.svg (needs macOS' sips).
set -eu
cd "$(dirname "$0")"
TMP=$(mktemp -d)
for size in 16 24 32 48 64 128 256; do
    sips -s format png -z $size $size ../../mac/icon.svg --out "$TMP/$size.png" >/dev/null
done
python3 - "$TMP" <<'PY'
import struct, sys
sizes = [16, 24, 32, 48, 64, 128, 256]
data = [open(f"{sys.argv[1]}/{s}.png", "rb").read() for s in sizes]
out, at = struct.pack("<HHH", 0, 1, len(sizes)), 6 + 16 * len(sizes)
for s, d in zip(sizes, data):
    out += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(d), at)
    at += len(d)
open("icon.ico", "wb").write(out + b"".join(data))
PY
rm -rf "$TMP"
