#!/usr/bin/env bash
set -euo pipefail
project="$(cd "$(dirname "$0")/.." && pwd)"
classes="$(mktemp -d)"
trap 'rm -rf "$classes"' EXIT
sources="$project/app/src/main/java"
javac --release 17 -d "$classes" \
  "$sources/cn/pda/serialport/SerialPort.java" \
  "$sources/com/thingsfactory/gatekeeper/pda/rfid/Lf125FrameDecoder.java" \
  "$sources/com/thingsfactory/gatekeeper/pda/rfid/Lf125Reader.java" \
  "$sources/com/thingsfactory/gatekeeper/pda/rfid/VendorLf125Port.java" \
  "$project/tests/Lf125ReaderTest.java"
java -cp "$classes" com.thingsfactory.gatekeeper.pda.rfid.Lf125ReaderTest
