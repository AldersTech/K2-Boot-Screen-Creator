#!/bin/sh
# Mac and Linux: put this boot screen on a Creality K2, or take it off again.
#
#   sh install.sh PRINTER_ADDRESS            install (saves the current one first)
#   sh install.sh PRINTER_ADDRESS restore    put back the one saved first
#
# It asks for the printer's root password once.
set -eu
HOST="${1:-}"
MODE="${2:-install}"
case "$HOST" in ''|-*) echo "Usage: sh install.sh PRINTER_ADDRESS [restore]" >&2; exit 1;; esac
case "$MODE" in install|restore) ;; *) echo "Unknown option: $MODE" >&2; exit 1;; esac
cd "$(dirname "$0")"
[ -f boot-play/desc.txt ] || { echo "The boot-play folder next to this script is missing." >&2; exit 1; }

# Klipper's own web address says whether a print is running
if curl -s -m 5 "http://$HOST:7126/printer/objects/query?print_stats" 2>/dev/null |
        grep -Eq '"state": *"(printing|paused)"'; then
    echo "The printer is printing. Try again when it has finished." >&2
    exit 1
fi

# COPYFILE_DISABLE keeps macOS from adding hidden "._" files, which the
# printer would try to play as pictures.
NEW=/mnt/UDISK/bootscreen/new
COPYFILE_DISABLE=1 tar --format ustar -cf - boot-play frames.txt printer.sh | ssh "root@$HOST" \
    "rm -rf $NEW && mkdir -p $NEW && tar -xf - -C $NEW && sh $NEW/printer.sh $MODE"
