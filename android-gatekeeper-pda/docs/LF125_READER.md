# Supplier 125 kHz reader integration

## Scope

The user confirmed that the PDA includes both 125 and 134 kHz readers and GateKeeper uses **125 kHz**. This integration uses only `LF125kDemo1Com13_Rfid_v1.6_SDK`. The 134 kHz/UHF packages, BLE last-timestamp rules, backend APIs and original imported starter are untouched.

The Java serial bridge is adapted from the supplier's Apache-licensed `SerialPort.java`. The supplied native binaries are unmodified and retain their vendor licensing; obtain any required redistribution permission before distributing an APK.

## Hardware and build variants

- Supplier defaults: **COM13, 9600 baud, RFID power control**. No port probing, other voltage rails or root escalation.
- `pdaDebug` / `pdaRelease`: include the supplied `arm64-v8a` native libraries.
- `previewDebug` / `previewRelease`: no native binaries; reader controls are disabled. Existing UI can run on x86 emulators without an ARM-only APK install failure.
- The native bridge must remain `cn.pda.serialport.SerialPort`, with its `mFd` field and JNI method names. Release keep rules are included.
- Reading is manually started, runs on one background thread, stops on activity pause/screen disposal/logout, and never restarts automatically. Late callbacks from a stopped session are discarded.
- Hardware errors are explicit; missing libraries, firmware permissions, open/read and shutdown errors are not treated as valid scans.
- The adapter does not log card IDs, authenticate operators, save workers, transmit passages or infer occupancy.

The samples provide a binary-XOR-checksum frame (STX + ten ASCII HEX ID characters + one checksum byte + ETX). The decoder also supports the two-ASCII-HEX checksum variant. It buffers partial/multiple reads and rejects malformed frames/checksums. Confirm actual serial frames against the device in the lab rather than weakening checks to accept arbitrary input.

## Identifier format

**Default: full 40-bit uppercase HEX** (ten characters). This preserves every transmitted ID bit and leading zero.

Device Settings also offers the supplier decimal convention: a ten-digit, zero-padded unsigned conversion of the lower 32 bits. This fixes the sample's signed `Integer.parseInt` overflow and incomplete padding, but intentionally omits the upper byte as the vendor convention does. Two different 40-bit IDs can share that decimal representation.

Both representations are displayed during diagnostics. Select the format that matches the intended card registry **before enrollment**, use it consistently across devices/readers, and verify against physical cards. Changing the setting does not convert stored assignments.

## Lab procedure — not yet executed

1. Confirm the actual Android version and ARM64 firmware. Close Cloudfarm/other reader apps to avoid exclusive serial-port contention; do not uninstall them.
2. Sync in Android Studio with JDK 17, Android SDK 35 and Gradle 8.13. Select `pdaDebug` and install it on the supplier PDA.
3. Enter debug preview for isolated, no-save diagnostics, or use an approved operator after the separate PDA backend authentication endpoint is available.
4. Press **Start reader**, present a known 125 kHz card, and compare full HEX/decimal output with the supplier demo. Test small, leading-zero and high-value IDs.
5. Test Stop/Start, app backgrounding, screen changes, logout and reopening. Confirm no old read appears after stop and the reader is released for the supplier app.
6. Confirm corrupted/partial frames, repeated transmissions and disconnected/error cases do not report valid passages.
7. Test worker UID auto-fill. Debug preview must never save. Authenticated enrollment still depends on the existing PDA API contract; passage recording is not implemented by this adapter.

Physical trigger-key mapping is not guessed; the supplied sample uses on-screen controls. Obtain key codes from the supplier before adding a trigger shortcut.

## Verification

- JVM reader regression suite: `bash tests/run-reader-tests.sh` with JDK 17 or newer (`--release 17`).
- Tests exercise framing/checksums, 40-bit preservation, unsigned decimal conversion, leading zeroes, duplicate transmissions, open/stop/restart/close races, stale callbacks and explicit errors through injected streams. They do **not** load JNI or simulate a successful hardware acceptance test.
- Native static inspection: both supplied libraries are ELF AArch64 with 16 KB LOAD alignment; this is not proof of runtime compatibility on the PDA.
- Full Android/Compose/Gradle build: **not verified in this workspace**, which has no Android SDK, Gradle installation or complete wrapper launcher. No APK build success is claimed.
- Physical reader and firmware permissions: **pending on-device testing**.

## Binary provenance (SHA-256)

Files were copied from the ZIP's `lib/arm64-v8a/` directory, not from the 134 kHz archive:

| Library | SHA-256 |
| --- | --- |
| `libdevapi.so` | `288a24c37272810219cc08932a135f9c4d1f8778ecfc7183cd94865b6937f413` |
| `libirdaSerialPort.so` | `a738f640da33acdaf12d52ea7fd6a6d4924f1a20fef08764f9b320aeadd8335d` |
