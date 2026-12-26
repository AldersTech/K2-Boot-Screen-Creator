#!/bin/sh
# Runs on the printer. install.sh and install.cmd copy this folder to
# /mnt/UDISK/bootscreen/new and then start it with "install" or "restore".
set -eu
LIVE=/usr/res/boot-play
KEEP=/mnt/UDISK/bootscreen
NEW=$KEEP/new

fail() {
    echo "$1" >&2
    rm -rf "$NEW"
    exit 1
}

[ -d "$LIVE" ] || fail "No $LIVE here: is this a K2? Nothing was changed."

if [ "${1:-}" = restore ]; then
    [ -f "$KEEP/original.tar" ] || fail "No saved boot screen on this printer. Nothing was changed."
    tar -tf "$KEEP/original.tar" | grep -q boot-play/desc.txt || fail "The saved boot screen is damaged. Nothing was changed."
    rm -rf "$LIVE/part0" "$LIVE/part1"
    tar -xf "$KEEP/original.tar" -C "${LIVE%/*}"
    rm -rf "$NEW"
    sync
    echo "The saved boot screen is back."
    exit 0
fi

WANT=$(tr -cd 0-9 < "$NEW/frames.txt")
GOT=$(find "$NEW/boot-play/part0" "$NEW/boot-play/part1" -name 'pic_*.jpg' | wc -l)
[ -f "$NEW/boot-play/desc.txt" ] && [ "$GOT" -eq "$WANT" ] || fail "The copy was cut short. Nothing was changed."

if [ ! -f "$KEEP/original.tar" ]; then
    tar -cf "$KEEP/original.tar.part" -C "${LIVE%/*}" boot-play
    mv "$KEEP/original.tar.part" "$KEEP/original.tar"
fi
rm -rf "$KEEP/current"
mv "$NEW/boot-play" "$KEEP/current"
rm -rf "$NEW" "$LIVE/part0" "$LIVE/part1"
cp -r "$KEEP/current/part0" "$KEEP/current/part1" "$LIVE/"
cp "$KEEP/current/desc.txt" "$LIVE/desc.txt"
[ ! -f "$KEEP/current/boot.mp3" ] || cp "$KEEP/current/boot.mp3" "$LIVE/boot.mp3"
sync
echo "Installed $((GOT)) pictures. You will see them the next time the printer starts."
