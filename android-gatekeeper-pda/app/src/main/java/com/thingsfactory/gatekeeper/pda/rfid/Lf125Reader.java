package com.thingsfactory.gatekeeper.pda.rfid;

import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** One foreground reader session; no storage, network calls, passage decisions or UID logging. */
public final class Lf125Reader implements AutoCloseable {
    public enum State { STOPPED, OPENING, READING, LIBRARY_UNAVAILABLE, OPEN_FAILED, READ_FAILED, CLOSE_FAILED }
    public interface Listener {
        void onState(State state);
        void onTag(Lf125FrameDecoder.Tag tag);
    }
    public interface Port extends AutoCloseable {
        InputStream input();
        void close() throws IOException;
    }
    public interface Factory { Port open() throws IOException; }

    private final Factory factory;
    private final Executor callbacks;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "gatekeeper-lf125");
        thread.setDaemon(true);
        return thread;
    });
    private volatile long generation;
    private volatile boolean closed;
    private boolean running;
    private Listener listener;

    public Lf125Reader(Executor callbacks) { this(VendorLf125Port::open, callbacks); }
    // Dependency injection permits JVM tests without loading or simulating native hardware.
    public Lf125Reader(Factory factory, Executor callbacks) {
        this.factory = factory;
        this.callbacks = callbacks;
    }

    public synchronized void start(Listener listener) {
        if (closed || running) return;
        this.listener = listener;
        running = true;
        long session = ++generation;
        state(session, listener, State.OPENING);
        worker.execute(() -> read(session, listener));
    }

    public synchronized void stop() {
        if (closed) return;
        long session = ++generation;
        running = false;
        if (listener != null) state(session, listener, State.STOPPED);
    }

    private boolean active(long session) { return !closed && generation == session; }
    private void state(long session, Listener listener, State state) {
        callbacks.execute(() -> { if (active(session)) listener.onState(state); });
    }

    private void read(long session, Listener listener) {
        Port port = null;
        boolean opened = false;
        State failure = null;
        try {
            if (!active(session)) return;
            port = factory.open();
            opened = true;
            if (!active(session)) return;
            InputStream input = port.input();
            Lf125FrameDecoder decoder = new Lf125FrameDecoder();
            String lastHex = null;
            long lastRead = 0;
            byte[] buffer = new byte[256];
            state(session, listener, State.READING);
            while (active(session)) {
                int available = input.available();
                if (available == 0) { Thread.sleep(20); continue; }
                int count = input.read(buffer, 0, Math.min(available, buffer.length));
                if (count < 0) throw new IOException("RFID stream ended");
                if (count == 0) { Thread.sleep(20); continue; }
                for (Lf125FrameDecoder.Tag tag : decoder.accept(buffer, count)) {
                    long now = System.nanoTime();
                    if (tag.hex40.equals(lastHex) && now - lastRead < TimeUnit.MILLISECONDS.toNanos(1500)) continue;
                    lastHex = tag.hex40;
                    lastRead = now;
                    callbacks.execute(() -> { if (active(session)) listener.onTag(tag); });
                }
            }
        } catch (LinkageError e) {
            failure = State.LIBRARY_UNAVAILABLE;
        } catch (IOException | SecurityException e) {
            failure = opened ? State.READ_FAILED : State.OPEN_FAILED;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (RuntimeException e) {
            failure = opened ? State.READ_FAILED : State.OPEN_FAILED;
        } finally {
            if (port != null) {
                try { port.close(); }
                catch (IOException | RuntimeException | LinkageError e) { failure = State.CLOSE_FAILED; }
            }
            synchronized (this) {
                if (active(session)) running = false;
                // A stopped session's cleanup can fail after stop() invalidated its
                // callbacks. Report that failure unless another session has started.
                if (failure == State.CLOSE_FAILED && !closed && !running && generation == session + 1) {
                    state(generation, listener, failure);
                }
            }
            if (failure != null) state(session, listener, failure);
        }
    }

    @Override public synchronized void close() {
        if (closed) return;
        ++generation;
        closed = true;
        running = false;
        worker.shutdown();
    }
}
