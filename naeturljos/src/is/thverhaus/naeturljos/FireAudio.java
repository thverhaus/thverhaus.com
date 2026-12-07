package is.thverhaus.naeturljos;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;

/**
 * Plays FireSound on the media stream, so the remote's volume keys control it.
 * Gain changes (sleep timer fade, on/off) are ramped to avoid clicks.
 */
public final class FireAudio {
    private static final int RATE = 44100;
    private volatile float target;        // 0..1
    private volatile boolean running;
    private Thread thread;

    public void setTarget(float gain) { target = Math.max(0f, Math.min(1f, gain)); }

    public synchronized void start() {
        if (running) return;
        running = true;
        thread = new Thread(new Runnable() { public void run() { loop(); } }, "NaeturljosAudio");
        thread.setPriority(Thread.MAX_PRIORITY);
        thread.start();
    }

    public synchronized void stop() {
        running = false;
        if (thread != null) {
            try { thread.join(800); } catch (InterruptedException ignored) {}
            thread = null;
        }
    }

    private void loop() {
        AudioTrack track = null;
        try {
            int min = AudioTrack.getMinBufferSize(RATE, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            int bytes = Math.max(min * 2, RATE / 5 * 2);
            track = new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                .setAudioFormat(new AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(RATE)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setBufferSizeInBytes(bytes)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build();
            FireSound fire = new FireSound(RATE);
            int chunk = 1024;
            float[] f = new float[chunk];
            short[] pcm = new short[chunk];
            float gain = 0f;
            // Ramp of ~0.4 s from silence to full.
            float step = 1f / (RATE * 0.4f);
            track.play();
            float stopStep = 1f / (RATE * 0.08f);
            while (running || gain > 0f) {
                fire.fill(f, chunk);
                boolean on = running;
                float t = on ? target : 0f;
                if (!on) step = stopStep;
                for (int i = 0; i < chunk; i++) {
                    if (gain < t) gain = Math.min(t, gain + step); else if (gain > t) gain = Math.max(t, gain - step);
                    pcm[i] = (short) (f[i] * gain * 32767f);
                }
                track.write(pcm, 0, chunk);
            }
            track.stop();
        } catch (Exception e) {
            android.util.Log.w("Naeturljos", "Fire sound unavailable", e);
        } finally {
            if (track != null) track.release();
        }
    }
}
