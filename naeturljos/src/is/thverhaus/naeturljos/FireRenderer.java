package is.thverhaus.naeturljos;

import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.os.SystemClock;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.util.Random;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/**
 * Draws either a calm full-screen light or a procedural fireplace.
 * All time-dependent values are wrapped on the CPU so the shader works with
 * mediump floats on older Mali GPUs (Mi Box 3 / Mi Box S).
 */
public final class FireRenderer implements GLSurfaceView.Renderer {
    // Read from the GL thread; written from the UI thread.
    private volatile boolean fire = true;
    private volatile float[] light = {1f, 0.58f, 0.18f};
    private volatile float brightness = 0.5f;      // 0..1, already perceptual
    private volatile float fade = 1f;              // sleep timer fade 0..1


    private final android.content.res.AssetManager assets;
    public FireRenderer(android.content.Context context) { assets = context.getAssets(); }

    private String src(String name) {
        try (java.io.InputStream in = assets.open("shaders/" + name)) {
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] b = new byte[4096]; int n;
            while ((n = in.read(b)) != -1) out.write(b, 0, n);
            return out.toString("UTF-8");
        } catch (java.io.IOException e) { throw new RuntimeException("Missing shader " + name, e); }
    }

    private static final int MAX_SPARKS = 48;
    private final float[] sx = new float[MAX_SPARKS], sy = new float[MAX_SPARKS], svx = new float[MAX_SPARKS],
        svy = new float[MAX_SPARKS], sage = new float[MAX_SPARKS], slife = new float[MAX_SPARKS],
        ssize = new float[MAX_SPARKS], sph = new float[MAX_SPARKS];
    private final float[] sparkData = new float[MAX_SPARKS * 4];
    private final Random random = new Random();
    private float spawnDebt, driftX, driftY;

    private FloatBuffer quad, sparkBuf;
    private int lightProg, fireProg, sparkProg, noiseTex;
    private int width = 1, height = 1;
    private long startMs, lastMs;
    private static final long FRAME_MS = 33;   // ~30 fps is plenty and keeps the box cool

    public void setFire(boolean on) { fire = on; }
    public void setLight(float[] rgb) { light = rgb; }
    public void setBrightness(float b) { brightness = b; }
    public void setFade(float f) { fade = f; }
    public boolean isFire() { return fire; }

    @Override public void onSurfaceCreated(GL10 unused, EGLConfig config) {
        quad = floats(new float[]{-1, -1, 1, -1, -1, 1, 1, 1});
        sparkBuf = ByteBuffer.allocateDirect(MAX_SPARKS * 4 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        String quadVert = src("quad.vert");
        lightProg = program(quadVert, src("light.frag"));
        fireProg = program(quadVert, src("fire.frag"));
        sparkProg = program(src("spark.vert"), src("spark.frag"));
        noiseTex = noiseTexture();
        startMs = lastMs = SystemClock.uptimeMillis();
        GLES20.glDisable(GLES20.GL_DEPTH_TEST);
    }

    @Override public void onSurfaceChanged(GL10 unused, int w, int h) {
        width = Math.max(1, w); height = Math.max(1, h);
        GLES20.glViewport(0, 0, width, height);
    }

    @Override public void onDrawFrame(GL10 unused) {
        long now = SystemClock.uptimeMillis();
        float dt = Math.min(0.1f, (now - lastMs) / 1000f);
        lastMs = now;
        double t = (now - startMs) / 1000.0;
        float bright = brightness * fade;
        if (fire) drawFire(t, dt, bright); else drawLight(light, bright);
        // Frame cap. Continuous mode calls us again straight away.
        long spent = SystemClock.uptimeMillis() - now;
        if (spent < FRAME_MS) SystemClock.sleep(FRAME_MS - spent);
    }

    private void drawLight(float[] c, float bright) {
        GLES20.glDisable(GLES20.GL_BLEND);
        GLES20.glUseProgram(lightProg);
        GLES20.glUniform2f(GLES20.glGetUniformLocation(lightProg, "uRes"), width, height);
        GLES20.glUniform3f(GLES20.glGetUniformLocation(lightProg, "uCol"), c[0], c[1], c[2]);
        GLES20.glUniform1f(GLES20.glGetUniformLocation(lightProg, "uBright"), bright);
        drawQuad(lightProg);
    }

    private static float wrap(double v) { return (float) (v - Math.floor(v)); }
    private static float phase(double v) { return (float) (v % (2 * Math.PI)); }

    private void drawFire(double t, float dt, float bright) {
        GLES20.glDisable(GLES20.GL_BLEND);
        GLES20.glUseProgram(fireProg);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, noiseTex);
        GLES20.glUniform1i(GLES20.glGetUniformLocation(fireProg, "uN"), 0);
        GLES20.glUniform2f(GLES20.glGetUniformLocation(fireProg, "uRes"), width, height);
        // Rising speed in screen-heights per second for each noise octave.
        GLES20.glUniform4f(GLES20.glGetUniformLocation(fireProg, "uOff"),
            wrap(t * 0.80 * 0.0136), wrap(t * 0.95 * 0.02805), wrap(t * 1.10 * 0.0595), wrap(t * 1.30 * 0.1275));
        GLES20.glUniform4f(GLES20.glGetUniformLocation(fireProg, "uW"),
            wrap(t * 0.013), wrap(t * 0.006), wrap(t * 0.0035), wrap(t * 0.004));
        float flick = (float) (0.88 + 0.06 * Math.sin(t * 1.3) + 0.04 * Math.sin(t * 2.9 + 1.0) + 0.02 * Math.sin(t * 5.1 + 2.0));
        GLES20.glUniform4f(GLES20.glGetUniformLocation(fireProg, "uFl"), flick, phase(t * 2.0), 0f, 0f);
        GLES20.glUniform3f(GLES20.glGetUniformLocation(fireProg, "uPh"),
            phase(t * 1.7), phase(t * 1.7 + 2.0), phase(t * 1.7 + 4.0));
        GLES20.glUniform1f(GLES20.glGetUniformLocation(fireProg, "uBright"), bright);
        // Burn-in protection: the whole scene wanders a little, very slowly (periods of 10-15 min).
        driftX = (float) (0.045 * Math.sin(2 * Math.PI * (t % 617.0) / 617.0));
        driftY = (float) (0.018 * Math.sin(2 * Math.PI * (t % 877.0) / 877.0));
        GLES20.glUniform2f(GLES20.glGetUniformLocation(fireProg, "uDrift"), driftX, driftY);
        drawQuad(fireProg);
        drawSparks(dt, bright);
    }

    private void drawSparks(float dt, float bright) {
        float aspect = (float) width / height;
        spawnDebt += dt * 5f;
        int count = 0;
        for (int i = 0; i < MAX_SPARKS; i++) {
            if (slife[i] <= 0f && spawnDebt >= 1f) {
                spawnDebt -= 1f;
                sx[i] = (random.nextFloat() - 0.5f) * 0.8f;
                sy[i] = 0.16f + random.nextFloat() * 0.10f;
                svx[i] = (random.nextFloat() - 0.5f) * 0.06f;
                svy[i] = 0.12f + random.nextFloat() * 0.22f;
                slife[i] = 1.5f + random.nextFloat() * 2.5f;
                sage[i] = 0f;
                ssize[i] = (1.5f + random.nextFloat() * 1.8f) * height / 360f;
                sph[i] = random.nextFloat() * 6.28f;
            }
            if (slife[i] <= 0f) continue;
            sage[i] += dt;
            if (sage[i] >= slife[i]) { slife[i] = 0f; continue; }
            sx[i] += (svx[i] + 0.03f * (float) Math.sin(sage[i] * 3f + sph[i])) * dt;
            sy[i] += svy[i] * dt;
            float life = 1f - sage[i] / slife[i];
            int o = count * 4;
            sparkData[o] = (sx[i] + driftX) / (aspect * 0.5f);
            sparkData[o + 1] = (sy[i] + driftY) * 2f - 1f;
            sparkData[o + 2] = ssize[i];
            sparkData[o + 3] = life * Math.min(1f, sage[i] * 4f);
            count++;
        }
        if (spawnDebt > 2f) spawnDebt = 2f;
        if (count == 0) return;
        sparkBuf.clear(); sparkBuf.put(sparkData, 0, count * 4); sparkBuf.position(0);
        GLES20.glEnable(GLES20.GL_BLEND);
        GLES20.glBlendFunc(GLES20.GL_ONE, GLES20.GL_ONE);
        GLES20.glUseProgram(sparkProg);
        GLES20.glUniform1f(GLES20.glGetUniformLocation(sparkProg, "uBright"), bright);
        int a = GLES20.glGetAttribLocation(sparkProg, "aP");
        GLES20.glEnableVertexAttribArray(a);
        GLES20.glVertexAttribPointer(a, 4, GLES20.GL_FLOAT, false, 0, sparkBuf);
        GLES20.glDrawArrays(GLES20.GL_POINTS, 0, count);
        GLES20.glDisableVertexAttribArray(a);
        GLES20.glDisable(GLES20.GL_BLEND);
    }

    private void drawQuad(int prog) {
        int a = GLES20.glGetAttribLocation(prog, "aPos");
        quad.position(0);
        GLES20.glEnableVertexAttribArray(a);
        GLES20.glVertexAttribPointer(a, 2, GLES20.GL_FLOAT, false, 0, quad);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
        GLES20.glDisableVertexAttribArray(a);
    }

    private static FloatBuffer floats(float[] v) {
        FloatBuffer b = ByteBuffer.allocateDirect(v.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        b.put(v).position(0);
        return b;
    }

    private static int noiseTexture() {
        int n = 256;
        ByteBuffer data = ByteBuffer.allocateDirect(n * n).order(ByteOrder.nativeOrder());
        Random r = new Random(7);
        for (int i = 0; i < n * n; i++) data.put((byte) r.nextInt(256));
        data.position(0);
        int[] id = new int[1];
        GLES20.glGenTextures(1, id, 0);
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, id[0]);
        GLES20.glPixelStorei(GLES20.GL_UNPACK_ALIGNMENT, 1);
        GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_LUMINANCE, n, n, 0, GLES20.GL_LUMINANCE, GLES20.GL_UNSIGNED_BYTE, data);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_REPEAT);
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_REPEAT);
        return id[0];
    }

    private static int shader(int type, String src) {
        int s = GLES20.glCreateShader(type);
        GLES20.glShaderSource(s, src);
        GLES20.glCompileShader(s);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(s, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) throw new RuntimeException("Shader: " + GLES20.glGetShaderInfoLog(s));
        return s;
    }

    private static int program(String v, String f) {
        int p = GLES20.glCreateProgram();
        GLES20.glAttachShader(p, shader(GLES20.GL_VERTEX_SHADER, v));
        GLES20.glAttachShader(p, shader(GLES20.GL_FRAGMENT_SHADER, f));
        GLES20.glLinkProgram(p);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(p, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new RuntimeException("Link: " + GLES20.glGetProgramInfoLog(p));
        return p;
    }
}
