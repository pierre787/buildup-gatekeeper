package com.thingsfactory.gatekeeper.pda.rfid;

import cn.pda.serialport.SerialPort;
import java.io.InputStream;
import java.io.IOException;

/** Hardware defaults from LF125kDemo1Com13_Rfid_v1.6_SDK; never probe other power rails. */
final class VendorLf125Port implements Lf125Reader.Port {
    private static final int PORT = 13;
    private static final int BAUD = 9600;
    private final SerialPort serial;

    static VendorLf125Port open() throws IOException {
        SerialPort serial = new SerialPort(PORT, BAUD);
        try {
            serial.rfidPoweron();
            return new VendorLf125Port(serial);
        } catch (RuntimeException | LinkageError failure) {
            try { serial.close(PORT); } catch (RuntimeException | LinkageError ignored) { /* Preserve original failure. */ }
            throw failure;
        }
    }

    private VendorLf125Port(SerialPort serial) { this.serial = serial; }
    public InputStream input() { return serial.getInputStream(); }

    public void close() throws IOException {
        // Each step is attempted even when a previous step fails.
        try {
            serial.rfidPoweroff();
        } finally {
            try { serial.getInputStream().close(); }
            finally { serial.close(PORT); }
        }
    }
}
