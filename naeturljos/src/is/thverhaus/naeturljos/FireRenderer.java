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
    private volatile int mode = 3;                 // 0..2 light colours, 3 fireplace
    private volatile float brightness = 0.5f;      // 0..1, already perceptual
    private volatile float fade = 1f;              // sleep timer fade 0..1

    static final float[][] LIGHTS = {
        {1.00f, 0.81f, 0.63f},   // Hlýtt hvítt
        {1.00f, 0.58f, 0.18f},   // Kertaljós
        {1.00f, 0.19f, 0.06f},   // Rautt
    };

    private static final String VERT =
        "attribute vec2 aPos;\n" +
        "void main(){gl_Position=vec4(aPos,0.0,1.0);}\n";

    private static final String LIGHT_FRAG =
        "precision mediump float;\n" +
        "uniform vec2 uRes; uniform vec3 uCol; uniform float uBright;\n" +
        "void main(){vec2 v=gl_FragCoord.xy/uRes-0.5;\n" +
        " float soft=1.0-0.45*dot(v,v);\n" +
        " gl_FragColor=vec4(uCol*uBright*soft,1.0);}\n";

    private static final String FIRE_FRAG =
        "precision mediump float;\n" +
        "uniform sampler2D uN; uniform vec2 uRes;\n" +
        "uniform vec4 uOff; uniform vec4 uW; uniform vec4 uFl; uniform vec3 uPh; uniform float uBright;\n" +
        "float T(vec2 p){return texture2D(uN,p).r;}\n" +
        "vec3 logL(vec3 col,float h,vec2 p,vec2 A,vec2 B,float r,float li,float ph){\n" +
        " vec2 pa=p-A; vec2 ba=B-A;\n" +
        " float hh=clamp(dot(pa,ba)/dot(ba,ba),0.0,1.0);\n" +
        " vec2 dd=pa-ba*hh; float d=length(dd)-r;\n" +
        " float m=1.0-smoothstep(-0.004,0.006,d);\n" +
        " if(m<=0.0) return col;\n" +
        " vec2 nrm=normalize(vec2(-ba.y,ba.x)); if(nrm.y<0.0) nrm=-nrm;\n" +
        " float side=clamp(dot(dd,nrm)/r,-1.0,1.0);\n" +
        " float top=clamp(side*0.5+0.5,0.0,1.0);\n" +
        " float rnd=sqrt(clamp(1.0-side*side,0.0,1.0));\n" +
        " vec3 bark=vec3(0.085,0.05,0.032)*(0.15+0.5*rnd+1.3*top*top*top)*(0.7+0.6*T(vec2(p.x*0.25+li*0.3,p.y*0.9)));\n" +
        " float cr=T(vec2(p.x*0.06+li*0.17,p.y*0.10+li*0.41));\n" +
        " float crack=0.8*(1.0-smoothstep(0.0,0.035,abs(cr-0.5)))*(0.15+0.85*top)*smoothstep(0.35,0.7,T(vec2(p.x*0.02+li*0.1,0.3+li*0.2)));\n" +
        " float cf=0.75+0.25*sin(ph+cr*12.0);\n" +
        " vec3 lc=bark+vec3(1.0,0.28,0.04)*crack*cf*1.3;\n" +
        " lc+=vec3(0.5,0.18,0.03)*smoothstep(-0.012,0.0,d)*top;\n" +
        " float over=clamp((h-0.55)*1.4,0.0,0.8)*smoothstep(0.2,0.9,side);\n" +
        " return col*(1.0-m)+(lc*(1.0-over)+col*over)*m;\n" +
        "}\n" +
        "void main(){\n" +
        " vec2 uv=gl_FragCoord.xy/uRes; float a=uRes.x/uRes.y;\n" +
        " float px=(uv.x-0.5)*a; float py=uv.y; float y=py-0.13;\n" +
        " float yc=clamp(y,0.0,1.0);\n" +
        " float w=T(vec2(px*0.012+uW.x,y*0.010-uW.y))-0.5;\n" +
        " float x=px+w*0.35*yc;\n" +
        " float n=T(vec2(x*0.0384,y*0.0136-uOff.x))*0.5\n" +
        "   +T(vec2(x*0.0792+0.31,y*0.02805-uOff.y))*0.275\n" +
        "   +T(vec2(x*0.168+0.62,y*0.0595-uOff.z))*0.15125\n" +
        "   +T(vec2(x*0.36+0.93,y*0.1275-uOff.w))*0.0831875;\n" +
        " n/=1.0094375;\n" +
        " float px2=(x+(n-0.5)*0.30*yc)/(0.62*(1.0-0.55*yc)+0.02);\n" +
        " float prof=sqrt(clamp(1.0-px2*px2,0.0,1.0));\n" +
        " float heat=prof*(1.25-y*2.1)+(n-0.5)*2.6*(0.2+yc)*sqrt(prof+0.02)-0.12;\n" +
        " float tg=T(vec2(x*0.040+0.71,y*0.0045-uW.z));\n" +
        " heat-=(1.0-smoothstep(0.30,0.62,tg))*1.1*clamp(yc*2.2,0.0,1.0);\n" +
        " heat*=smoothstep(-0.06,0.03,y);\n" +
        " float h=clamp(heat,0.0,1.3);\n" +
        " vec3 col=vec3(1.0,0.30,0.04)*smoothstep(0.0,0.38,h)+vec3(0.0,0.40,0.07)*smoothstep(0.28,0.68,h)+vec3(0.0,0.22,0.40)*smoothstep(0.65,1.1,h);\n" +
        " col*=smoothstep(0.0,0.12,h)*0.75+0.25*smoothstep(0.0,0.05,h);\n" +
        " float qy=(py-0.22)*1.15;\n" +
        " col+=vec3(0.20,0.065,0.015)*exp(-(px*px+qy*qy)*3.2)*uFl.x+vec3(0.018,0.010,0.007);\n" +
        " float bed=(1.0-smoothstep(0.0,0.085,py))*(1.0-smoothstep(0.35,0.75,abs(px)));\n" +
        " float k=T(vec2(px*0.05+0.5,py*0.05+uW.w)); float k2=T(vec2(px*0.11+0.2,py*0.11));\n" +
        " float ember=clamp(k*0.7+k2*0.5-0.35,0.0,1.0)*(0.8+0.2*sin(uFl.y+px*9.0));\n" +
        " col=col*(1.0-bed*0.7)+(vec3(0.9,0.22,0.03)*ember*1.2+vec3(0.06,0.02,0.01))*bed;\n" +
        " vec2 p=vec2(px,py);\n" +
        " col=logL(col,h,p,vec2(-0.30,0.150),vec2(0.36,0.158),0.040,0.0,uPh.x);\n" +
        " col=logL(col,h,p,vec2(0.66,0.045),vec2(-0.30,0.120),0.050,1.0,uPh.y);\n" +
        " col=logL(col,h,p,vec2(-0.62,0.050),vec2(0.42,0.115),0.052,2.0,uPh.z);\n" +
        " vec2 v=uv-0.5; col*=1.0-0.7*dot(v,v);\n" +
        " gl_FragColor=vec4(col*uBright,1.0);\n" +
        "}\n";

    private static final String SPARK_VERT =
        "attribute vec4 aP;\n" +           // x, y (clip), size (px), life 0..1
        "varying float vL;\n" +
        "void main(){gl_Position=vec4(aP.xy,0.0,1.0);gl_PointSize=aP.z;vL=aP.w;}\n";
    private static final String SPARK_FRAG =
        "precision mediump float;\n" +
        "varying float vL; uniform float uBright;\n" +
        "void main(){float d=length(gl_PointCoord-0.5);\n" +
        " float al=(1.0-smoothstep(0.0,0.5,d))*vL;\n" +
        " vec3 c=mix(vec3(0.9,0.15,0.02),vec3(1.0,0.75,0.35),vL);\n" +
        " gl_FragColor=vec4(c*al*uBright,1.0);}\n";

    private static final int MAX_SPARKS = 48;
    private final float[] sx = new float[MAX_SPARKS], sy = new float[MAX_SPARKS], svx = new float[MAX_SPARKS],
        svy = new float[MAX_SPARKS], sage = new float[MAX_SPARKS], slife = new float[MAX_SPARKS],
        ssize = new float[MAX_SPARKS], sph = new float[MAX_SPARKS];
    private final float[] sparkData = new float[MAX_SPARKS * 4];
    private final Random random = new Random();
    private float spawnDebt;

    private FloatBuffer quad, sparkBuf;
    private int lightProg, fireProg, sparkProg, noiseTex;
    private int width = 1, height = 1;
    private long startMs, lastMs;
    private static final long FRAME_MS = 33;   // ~30 fps is plenty and keeps the box cool

    public void setMode(int m) { mode = m; }
    public void setBrightness(float b) { brightness = b; }
    public void setFade(float f) { fade = f; }
    public boolean isFire() { return mode == 3; }

    @Override public void onSurfaceCreated(GL10 unused, EGLConfig config) {
        quad = floats(new float[]{-1, -1, 1, -1, -1, 1, 1, 1});
        sparkBuf = ByteBuffer.allocateDirect(MAX_SPARKS * 4 * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        lightProg = program(VERT, LIGHT_FRAG);
        fireProg = program(VERT, FIRE_FRAG);
        sparkProg = program(SPARK_VERT, SPARK_FRAG);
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
        if (mode == 3) drawFire(t, dt, bright); else drawLight(LIGHTS[Math.max(0, Math.min(2, mode))], bright);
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
            sparkData[o] = sx[i] / (aspect * 0.5f);
            sparkData[o + 1] = sy[i] * 2f - 1f;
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
