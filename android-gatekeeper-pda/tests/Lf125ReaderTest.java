package com.thingsfactory.gatekeeper.pda.rfid;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BooleanSupplier;

/** JVM-only regression tests. No Android, JNI, physical hardware or API is used. */
public final class Lf125ReaderTest {
    private static int passed;
    interface Check { void run() throws Exception; }
    static void test(String title, Check check) throws Exception {
        check.run();
        passed++;
        System.out.println("PASS " + title);
    }
    static void require(boolean ok) { if (!ok) throw new AssertionError("Reader regression failed"); }
    static void waitUntil(BooleanSupplier check) throws Exception {
        long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(3);
        while (!check.getAsBoolean() && System.nanoTime() < deadline) Thread.sleep(5);
        require(check.getAsBoolean());
    }
    static byte[] frame(String hex, boolean asciiChecksum) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(2);
        out.writeBytes(hex.getBytes(StandardCharsets.US_ASCII));
        int xor = 0;
        for (int i = 0; i < 10; i += 2) xor ^= Integer.parseInt(hex.substring(i, i + 2), 16);
        if (asciiChecksum) out.writeBytes(String.format("%02X", xor).getBytes(StandardCharsets.US_ASCII));
        else out.write(xor);
        out.write(3);
        return out.toByteArray();
    }
    static byte[] concat(byte[]... chunks) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        for (byte[] chunk : chunks) out.writeBytes(chunk);
        return out.toByteArray();
    }
    static List<Lf125FrameDecoder.Tag> decode(byte[] bytes) {
        return new Lf125FrameDecoder().accept(bytes, bytes.length);
    }
    static final class FakePort implements Lf125Reader.Port {
        final InputStream stream;
        final CountDownLatch closed = new CountDownLatch(1);
        FakePort(byte[] bytes) { stream = new ByteArrayInputStream(bytes); }
        FakePort(InputStream stream) { this.stream = stream; }
        public InputStream input() { return stream; }
        public void close() throws IOException { try { stream.close(); } finally { closed.countDown(); } }
    }
    static final class Listener implements Lf125Reader.Listener {
        final List<Lf125Reader.State> states = Collections.synchronizedList(new ArrayList<>());
        final List<Lf125FrameDecoder.Tag> tags = Collections.synchronizedList(new ArrayList<>());
        public void onState(Lf125Reader.State state) { states.add(state); }
        public void onTag(Lf125FrameDecoder.Tag tag) { tags.add(tag); }
    }
    public static void main(String[] args) throws Exception {
        test("supplier binary-checksum example and full 40-bit ID", () -> {
            byte[] sample = {2, '7','9','0','0','8','8','8','D','1','F', 0x63, 3};
            Lf125FrameDecoder.Tag tag = decode(sample).get(0);
            require(tag.hex40.equals("7900888D1F"));
            require(tag.decimal32.equals("0008949023"));
        });
        test("unsigned conversion and all ten decimal digits", () -> {
            String[][] vectors = {{"00FFFFFFFF","4294967295"}, {"0080000000","2147483648"},
                {"0000000001","0000000001"}, {"0000000000","0000000000"}};
            for (String[] vector : vectors) require(decode(frame(vector[0], false)).get(0).decimal32.equals(vector[1]));
        });
        test("ASCII checksum, lowercase payload and split serial reads", () -> {
            byte[] bytes = frame("7900888d1f", true);
            Lf125FrameDecoder decoder = new Lf125FrameDecoder();
            List<Lf125FrameDecoder.Tag> tags = new ArrayList<>();
            for (byte value : bytes) tags.addAll(decoder.accept(new byte[]{value}, 1));
            require(tags.size() == 1 && tags.get(0).hex40.equals("7900888D1F"));
        });
        test("full HEX identifiers retain bits that supplier decimal conversion omits", () -> {
            Lf125FrameDecoder.Tag first = decode(frame("0100000001", false)).get(0);
            Lf125FrameDecoder.Tag second = decode(frame("0200000001", false)).get(0);
            require(!first.hex40.equals(second.hex40));
            require(first.decimal32.equals(second.decimal32));
        });
        test("binary checksum may itself contain frame markers", () -> {
            for (String hex : new String[]{"0000000002", "0000000003"}) require(decode(frame(hex, false)).size() == 1);
        });
        test("invalid checksums, non-hex data and truncated packets are rejected", () -> {
            byte[] invalid = frame("0000000001", false);
            invalid[11] ^= 1;
            require(decode(invalid).isEmpty());
            byte[] nonHex = frame("0000000001", false);
            nonHex[4] = '@';
            require(decode(nonHex).isEmpty());
            require(decode(Arrays.copyOf(frame("0000000001", true), 9)).isEmpty());
            require(decode(new byte[4096]).isEmpty());
        });
        test("parser recovers from noise and malformed data before consecutive frames", () -> {
            byte[] bytes = concat(new byte[]{99, 2, 'x', 0}, frame("0000000001", false), frame("0000000002", true));
            List<Lf125FrameDecoder.Tag> tags = decode(bytes);
            require(tags.size() == 2 && tags.get(1).decimal32.equals("0000000002"));
        });
        test("byte count validation cannot read outside the caller buffer", () -> {
            for (int count : new int[]{-1, 3}) {
                try { new Lf125FrameDecoder().accept(new byte[2], count); throw new AssertionError(); }
                catch (IllegalArgumentException expected) { /* correct */ }
            }
        });
        test("reader suppresses immediate duplicate transmissions and closes its port", () -> {
            FakePort port = new FakePort(concat(frame("0000000001", false), frame("0000000001", true), frame("0000000002", false)));
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> port, Runnable::run)) {
                reader.start(listener);
                waitUntil(() -> listener.tags.size() == 2);
                reader.stop();
                require(port.closed.await(3, TimeUnit.SECONDS));
                require(listener.states.contains(Lf125Reader.State.READING));
            }
        });
        test("double start does not open two physical sessions", () -> {
            AtomicInteger opens = new AtomicInteger();
            FakePort port = new FakePort(new byte[0]);
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> { opens.incrementAndGet(); return port; }, Runnable::run)) {
                reader.start(listener); reader.start(listener);
                waitUntil(() -> listener.states.contains(Lf125Reader.State.READING));
                require(opens.get() == 1);
            }
            require(port.closed.await(3, TimeUnit.SECONDS));
        });
        test("stop during native open closes the port without delivering a tag", () -> {
            CountDownLatch opening = new CountDownLatch(1), release = new CountDownLatch(1);
            FakePort port = new FakePort(frame("0000000001", false));
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> {
                opening.countDown();
                try { require(release.await(3, TimeUnit.SECONDS)); }
                catch (InterruptedException e) { throw new IOException(e); }
                return port;
            }, Runnable::run)) {
                reader.start(listener);
                require(opening.await(3, TimeUnit.SECONDS));
                reader.stop(); release.countDown();
                require(port.closed.await(3, TimeUnit.SECONDS));
                require(listener.tags.isEmpty());
            } finally { release.countDown(); }
        });
        test("queued UI callbacks cannot deliver old cards after stop", () -> {
            Queue<Runnable> ui = new ConcurrentLinkedQueue<>();
            FakePort port = new FakePort(frame("0000000001", false));
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> port, ui::add)) {
                reader.start(listener);
                waitUntil(() -> ui.size() >= 3);
                reader.stop();
                for (Runnable callback; (callback = ui.poll()) != null;) callback.run();
                require(listener.tags.isEmpty());
                require(listener.states.equals(List.of(Lf125Reader.State.STOPPED)));
            }
            require(port.closed.await(3, TimeUnit.SECONDS));
        });
        test("missing native library reports an explicit failure without opening hardware", () -> {
            for (LinkageError failure : new LinkageError[]{new UnsatisfiedLinkError("synthetic"),
                    new NoClassDefFoundError("synthetic"), new ExceptionInInitializerError("synthetic")}) {
                Listener listener = new Listener();
                try (Lf125Reader reader = new Lf125Reader(() -> { throw failure; }, Runnable::run)) {
                    reader.start(listener);
                    waitUntil(() -> listener.states.contains(Lf125Reader.State.LIBRARY_UNAVAILABLE));
                    require(listener.tags.isEmpty());
                }
            }
        });
        test("I/O failure reports read failure and still closes the device", () -> {
            FakePort port = new FakePort(new InputStream() {
                public int read() { return -1; }
                public int available() throws IOException { throw new IOException("synthetic"); }
            });
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> port, Runnable::run)) {
                reader.start(listener);
                waitUntil(() -> listener.states.contains(Lf125Reader.State.READ_FAILED));
                require(port.closed.await(3, TimeUnit.SECONDS));
            }
        });
        test("stop followed by restart closes the old port before opening another", () -> {
            FakePort first = new FakePort(frame("0000000001", false));
            FakePort second = new FakePort(frame("0000000002", false));
            AtomicInteger opens = new AtomicInteger();
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> {
                if (opens.incrementAndGet() == 1) return first;
                require(first.closed.getCount() == 0);
                return second;
            }, Runnable::run)) {
                reader.start(listener);
                waitUntil(() -> listener.tags.size() == 1);
                reader.stop(); reader.start(listener);
                waitUntil(() -> listener.tags.size() == 2);
                require(listener.tags.get(1).decimal32.equals("0000000002"));
            }
            require(second.closed.await(3, TimeUnit.SECONDS));
        });
        test("shutdown failure is surfaced even when stop was requested", () -> {
            CountDownLatch closing = new CountDownLatch(1), release = new CountDownLatch(1);
            Listener listener = new Listener();
            try (Lf125Reader reader = new Lf125Reader(() -> new Lf125Reader.Port() {
                public InputStream input() { return new ByteArrayInputStream(new byte[0]); }
                public void close() throws IOException {
                    closing.countDown();
                    try { require(release.await(3, TimeUnit.SECONDS)); }
                    catch (InterruptedException e) { throw new IOException(e); }
                    throw new IOException("synthetic");
                }
            }, Runnable::run)) {
                reader.start(listener);
                waitUntil(() -> listener.states.contains(Lf125Reader.State.READING));
                reader.stop();
                require(closing.await(3, TimeUnit.SECONDS));
                release.countDown();
                waitUntil(() -> listener.states.contains(Lf125Reader.State.CLOSE_FAILED));
            } finally { release.countDown(); }
        });
        System.out.println("LF125 JVM regressions: " + passed + " passed; hardware not tested.");
    }
}
