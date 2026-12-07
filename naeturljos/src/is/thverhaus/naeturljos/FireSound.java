package is.thverhaus.naeturljos;

import java.util.Random;

/**
 * Procedural fireplace sound (no recordings, no licences).
 * Follows Farnell's "Designing Sound" fire model: lapping (low turbulent roar),
 * hissing (outgassing) and crackling (random short bursts), mixed together.
 * Pure Java so it can be tested off-device.
 */
public final class FireSound {
    final int rate;
    private final Random rnd = new Random();

    /** RBJ biquad. */
    static final class Biquad {
        double b0, b1, b2, a1, a2, x1, x2, y1, y2;
        void bandpass(double f, double q, double rate) {
            double w = 2 * Math.PI * f / rate, al = Math.sin(w) / (2 * q), a0 = 1 + al;
            b0 = al / a0; b1 = 0; b2 = -al / a0; a1 = -2 * Math.cos(w) / a0; a2 = (1 - al) / a0;
        }
        void highpass(double f, double q, double rate) {
            double w = 2 * Math.PI * f / rate, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
            b0 = (1 + c) / 2 / a0; b1 = -(1 + c) / a0; b2 = b0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
        }
        void lowpass(double f, double q, double rate) {
            double w = 2 * Math.PI * f / rate, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al;
            b0 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; b2 = b0; a1 = -2 * c / a0; a2 = (1 - al) / a0;
        }
        double run(double x) {
            double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1; x1 = x; y2 = y1; y1 = y;
            return y;
        }
    }

    // Lapping: noise -> bandpass 30 Hz -> gain -> soft clip -> highpass -> lowpass.
    private final Biquad lapBp = new Biquad(), lapHp = new Biquad(), lapLp = new Biquad();
    // Hiss: noise -> highpass, gusty envelope from very low noise.
    private final Biquad hissHp = new Biquad(), hissLp = new Biquad(), gustLp = new Biquad(), gustLp2 = new Biquad();
    // Slow overall "breathing" of the fire.
    private final Biquad breathLp = new Biquad(), breathLp2 = new Biquad();

    private static final int VOICES = 10;
    private final Biquad[] vf = new Biquad[VOICES];
    private final double[] vamp = new double[VOICES], vdecay = new double[VOICES];
    private double burst;          // probability multiplier for clustered crackles
    private final Biquad dc = new Biquad();

    public FireSound(int rate) {
        this.rate = rate;
        lapBp.bandpass(30, 5, rate);
        lapHp.highpass(70, 0.7, rate);
        lapLp.lowpass(1200, 0.7, rate);
        hissHp.highpass(1800, 0.7, rate);
        hissLp.lowpass(7000, 0.7, rate);
        gustLp.lowpass(1.2, 0.7, rate); gustLp2.lowpass(1.2, 0.7, rate);
        breathLp.lowpass(0.25, 0.7, rate); breathLp2.lowpass(0.25, 0.7, rate);
        dc.highpass(20, 0.7, rate);
        for (int i = 0; i < VOICES; i++) vf[i] = new Biquad();
    }

    private double noise() { return rnd.nextDouble() * 2 - 1; }

    private void trigger() {
        for (int i = 0; i < VOICES; i++) {
            if (vamp[i] > 1e-4) continue;
            boolean pop = rnd.nextDouble() < 0.12;
            double f = pop ? 350 + rnd.nextDouble() * 900 : 1400 + rnd.nextDouble() * 4500;
            vf[i] = new Biquad();
            vf[i].bandpass(f, pop ? 1.5 : 2.5 + rnd.nextDouble() * 3, rate);
            double r = rnd.nextDouble();
            vamp[i] = (pop ? 0.9 : 0.55) * (0.08 + r * r * r);   // mostly small, a few loud
            double ms = pop ? 8 + rnd.nextDouble() * 22 : 0.8 + rnd.nextDouble() * 6;
            vdecay[i] = Math.exp(-1.0 / (ms * 0.001 * rate / 4.6));
            return;
        }
    }

    /** Fills out[] with mono samples in -1..1. gain is applied per sample with smoothing by the caller. */
    public void fill(float[] out, int n) {
        double baseRate = 7.0 / rate;   // ~5 crackles per second on average
        for (int s = 0; s < n; s++) {
            double breath = breathLp2.run(breathLp.run(noise())) * 60 + 1.0;   // ~0.6..1.4, very slow
            breath = Math.max(0.55, Math.min(1.45, breath));

            double lap = lapBp.run(noise()) * 30.0;
            lap = Math.tanh(lap);
            lap = lapLp.run(lapHp.run(lap)) * 0.13 * breath;

            double gust = gustLp2.run(gustLp.run(noise())) * 40;
            gust = gust * gust;
            double hiss = hissLp.run(hissHp.run(noise())) * Math.min(1.0, 0.15 + gust) * 0.035;

            burst = burst * 0.99998 + (rnd.nextDouble() < 1.0 / rate ? rnd.nextDouble() * 4 : 0);
            if (rnd.nextDouble() < baseRate * breath * (0.4 + burst)) trigger();
            double cr = 0;
            for (int i = 0; i < VOICES; i++) {
                if (vamp[i] <= 1e-4) continue;
                cr += vf[i].run(noise() * vamp[i]);
                vamp[i] *= vdecay[i];
            }
            double x = dc.run(lap + hiss * 1.5 + cr * 3.5);
            out[s] = (float) Math.tanh(x * 2.6) * 0.85f;
        }
    }
}
