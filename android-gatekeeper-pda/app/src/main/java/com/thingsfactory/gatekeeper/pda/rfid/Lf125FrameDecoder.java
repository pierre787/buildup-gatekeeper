package com.thingsfactory.gatekeeper.pda.rfid;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Incremental, bounded LF125 decoder. Supports the supplier sample's binary-XOR
 * checksum and the two-ASCII-hex checksum variant. Nothing is emitted without
 * STX, ten ASCII hex characters, a matching checksum and ETX.
 */
public final class Lf125FrameDecoder {
    private final byte[] frame = new byte[14];
    private int used;

    public static final class Tag {
        public final String hex40;
        public final String decimal32;
        private Tag(String hex40) {
            this.hex40 = hex40;
            // Match the supplier's decimal card-number convention, without its
            // signed-int overflow or incomplete zero-padding. Retain all 40 raw bits.
            this.decimal32 = String.format(Locale.ROOT, "%010d",
                Long.parseLong(hex40.substring(2), 16));
        }
    }

    public List<Tag> accept(byte[] bytes, int count) {
        if (count < 0 || count > bytes.length) throw new IllegalArgumentException("Invalid byte count");
        List<Tag> tags = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            int value = bytes[i] & 0xff;
            if (used == 0) {
                if (value == 2) frame[used++] = bytes[i];
                continue;
            }
            if (used <= 10 && hexDigit(value) < 0) {
                used = 0;
                if (value == 2) frame[used++] = bytes[i];
                continue;
            }
            frame[used++] = bytes[i];
            // The binary checksum itself can equal STX or ETX.
            if (used == 13 && value == 3) {
                Tag tag = decode(13);
                if (tag != null) tags.add(tag);
                used = 0;
            } else if (used == 14) {
                Tag tag = value == 3 ? decode(14) : null;
                if (tag != null) tags.add(tag);
                used = 0;
                if (value == 2) frame[used++] = bytes[i];
            }
        }
        return tags;
    }

    private Tag decode(int size) {
        int xor = 0;
        StringBuilder hex = new StringBuilder(10);
        for (int i = 1; i <= 10; i++) {
            int digit = hexDigit(frame[i] & 0xff);
            if (digit < 0) return null;
            hex.append("0123456789ABCDEF".charAt(digit));
            if ((i & 1) == 1) xor ^= digit << 4;
            else xor ^= digit;
        }
        int checksum;
        if (size == 13) checksum = frame[11] & 0xff;
        else {
            int high = hexDigit(frame[11] & 0xff), low = hexDigit(frame[12] & 0xff);
            if (high < 0 || low < 0) return null;
            checksum = (high << 4) | low;
        }
        return checksum == xor ? new Tag(hex.toString()) : null;
    }

    private static int hexDigit(int value) {
        if (value >= '0' && value <= '9') return value - '0';
        if (value >= 'A' && value <= 'F') return value - 'A' + 10;
        if (value >= 'a' && value <= 'f') return value - 'a' + 10;
        return -1;
    }
}
