/*
 * Copyright 2009 Cedric Priscal
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Minimal bridge adapted from the supplier's LF125k v1.6 SerialPort.java.
 * Keep the package, class, mFd field and native method names: the supplied
 * JNI libraries resolve those exact names. No tag data is logged here.
 */
package cn.pda.serialport;

import java.io.FileDescriptor;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;

public final class SerialPort {
    // JNI reads this exact field.
    private FileDescriptor mFd;
    private final FileInputStream input;

    static {
        System.loadLibrary("devapi");
        System.loadLibrary("irdaSerialPort");
    }

    public SerialPort(int port, int baudrate) throws IOException {
        mFd = open(port, baudrate);
        if (mFd == null) throw new IOException("RFID serial port could not be opened");
        input = new FileInputStream(mFd);
    }

    public InputStream getInputStream() { return input; }
    private static native FileDescriptor open(int port, int baudrate);
    // Retained because the vendor JNI bridge overloads this method.
    private static native FileDescriptor open(int port, int baudrate, int parity);
    public native void close(int port);
    public native void rfidPoweron();
    public native void rfidPoweroff();
}
