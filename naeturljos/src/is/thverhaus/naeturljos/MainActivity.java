package is.thverhaus.naeturljos;

import android.app.Activity;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.opengl.GLSurfaceView;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/**
 * Næturljós: a calm light or a fireplace on the TV.
 * Remote: Up/Down = brightness, Left/Right = light colour / fireplace, OK = menu, Back = close.
 */
public final class MainActivity extends Activity {
    static final String[] MODES = {"Hlýtt hvítt", "Kertaljós", "Rautt", "Arineldur"};
    static final int[] LEVELS = {3, 5, 8, 12, 18, 25, 35, 50, 70, 100};
    static final int[] TIMERS = {0, 15, 30, 45, 60, 90, 120};
    static final long FADE_MS = 3 * 60 * 1000L;   // dims slowly over the last 3 minutes

    private static final int WARM = Color.argb(230, 255, 228, 200);
    private static final int ACCENT = Color.rgb(214, 110, 40);

    private SharedPreferences prefs;
    private GLSurfaceView gl;
    private FireRenderer renderer;
    private AppUpdater updater;
    private TextView info;
    private LinearLayout menu;
    private final TextView[] rows = new TextView[4];
    private final Handler handler = new Handler(Looper.getMainLooper());

    private int mode, level, timer, selected;
    private long timerEnd;            // uptime millis, 0 = no timer running
    private boolean sleeping, menuOpen;

    private final Runnable hideInfo = new Runnable() { public void run() { info.animate().alpha(0f).setDuration(600); } };
    private final Runnable tick = new Runnable() { public void run() { onTick(); } };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("naeturljos", MODE_PRIVATE);
        mode = clamp(prefs.getInt("mode", 3), 0, MODES.length - 1);
        level = clamp(prefs.getInt("level", 6), 0, LEVELS.length - 1);
        timer = clamp(prefs.getInt("timer", 0), 0, TIMERS.length - 1);
        updater = new AppUpdater(this);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        renderer = new FireRenderer(this);
        renderer.setMode(mode);
        renderer.setBrightness(LEVELS[level] / 100f);
        gl = new GLSurfaceView(this);
        gl.setEGLContextClientVersion(2);
        gl.setPreserveEGLContextOnPause(true);
        gl.getHolder().setFixedSize(640, 360);   // upscaled by the box; keeps older GPUs smooth
        gl.setRenderer(renderer);
        root.addView(gl, new FrameLayout.LayoutParams(-1, -1));

        info = new TextView(this);
        info.setTextColor(WARM);
        info.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        info.setGravity(Gravity.CENTER);
        info.setPadding(dp(18), dp(10), dp(18), dp(10));
        info.setBackground(round(Color.argb(150, 0, 0, 0), 0));
        info.setAlpha(0f);
        FrameLayout.LayoutParams ip = new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        ip.bottomMargin = dp(36);
        root.addView(info, ip);

        menu = new LinearLayout(this);
        menu.setOrientation(LinearLayout.VERTICAL);
        menu.setPadding(dp(14), dp(14), dp(14), dp(14));
        menu.setBackground(round(Color.argb(205, 12, 8, 6), 0));
        for (int i = 0; i < rows.length; i++) {
            rows[i] = new TextView(this);
            rows[i].setTextSize(TypedValue.COMPLEX_UNIT_SP, 19);
            rows[i].setPadding(dp(16), dp(11), dp(16), dp(11));
            LinearLayout.LayoutParams rp = new LinearLayout.LayoutParams(-1, -2);
            rp.bottomMargin = dp(4);
            menu.addView(rows[i], rp);
        }
        TextView footer = new TextView(this);
        footer.setText("Næturljós " + versionName());
        footer.setTextColor(Color.argb(120, 255, 228, 200));
        footer.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        footer.setPadding(dp(16), dp(8), dp(16), 0);
        menu.addView(footer);
        menu.setVisibility(View.GONE);
        FrameLayout.LayoutParams mp = new FrameLayout.LayoutParams(dp(430), -2, Gravity.END | Gravity.CENTER_VERTICAL);
        mp.rightMargin = dp(48);
        root.addView(menu, mp);

        setContentView(root);
        applyRenderMode();
        show("▲▼  Birta     ◀▶  " + MODES[mode] + "     OK  Valmynd", 6000);
    }

    // ---------- remote control ----------

    @Override public boolean dispatchKeyEvent(KeyEvent event) {
        int key = event.getKeyCode();
        if (key == KeyEvent.KEYCODE_VOLUME_UP || key == KeyEvent.KEYCODE_VOLUME_DOWN || key == KeyEvent.KEYCODE_VOLUME_MUTE
                || key == KeyEvent.KEYCODE_HOME || key == KeyEvent.KEYCODE_POWER) return super.dispatchKeyEvent(event);
        if (event.getAction() != KeyEvent.ACTION_DOWN) {
            return key == KeyEvent.KEYCODE_BACK ? super.dispatchKeyEvent(event) : true;
        }
        if (sleeping) { wake(); return true; }
        boolean ok = key == KeyEvent.KEYCODE_DPAD_CENTER || key == KeyEvent.KEYCODE_ENTER
                || key == KeyEvent.KEYCODE_NUMPAD_ENTER || key == KeyEvent.KEYCODE_BUTTON_A;
        if (menuOpen) {
            switch (key) {
                case KeyEvent.KEYCODE_DPAD_UP: selected = (selected + rows.length - 1) % rows.length; refreshMenu(); return true;
                case KeyEvent.KEYCODE_DPAD_DOWN: selected = (selected + 1) % rows.length; refreshMenu(); return true;
                case KeyEvent.KEYCODE_DPAD_LEFT: change(-1); return true;
                case KeyEvent.KEYCODE_DPAD_RIGHT: change(1); return true;
                case KeyEvent.KEYCODE_BACK: case KeyEvent.KEYCODE_MENU: setMenu(false); return true;
                default:
                    if (ok) { if (selected == 3) { setMenu(false); updater.check(); } else change(1); }
                    return true;
            }
        }
        switch (key) {
            case KeyEvent.KEYCODE_DPAD_UP: setLevel(level + 1); return true;
            case KeyEvent.KEYCODE_DPAD_DOWN: setLevel(level - 1); return true;
            case KeyEvent.KEYCODE_DPAD_LEFT: setMode(mode - 1); return true;
            case KeyEvent.KEYCODE_DPAD_RIGHT: setMode(mode + 1); return true;
            case KeyEvent.KEYCODE_MENU: setMenu(true); return true;
            case KeyEvent.KEYCODE_BACK: return super.dispatchKeyEvent(event);
            default:
                if (ok) { setMenu(true); return true; }
                return true;
        }
    }

    private void change(int dir) {
        if (selected == 0) setMode(mode + dir);
        else if (selected == 1) setLevel(level + dir);
        else if (selected == 2) setTimer(timer + dir);
        refreshMenu();
    }

    private void setMode(int m) {
        mode = (m + MODES.length) % MODES.length;
        prefs.edit().putInt("mode", mode).apply();
        renderer.setMode(mode);
        applyRenderMode();
        if (!menuOpen) show(MODES[mode], 1800);
    }

    private void setLevel(int l) {
        level = clamp(l, 0, LEVELS.length - 1);
        prefs.edit().putInt("level", level).apply();
        renderer.setBrightness(LEVELS[level] / 100f);
        gl.requestRender();
        if (!menuOpen) show("Birta  " + LEVELS[level] + "%", 1500);
    }

    private void setTimer(int t) {
        timer = clamp(t, 0, TIMERS.length - 1);
        prefs.edit().putInt("timer", timer).apply();
        startTimer();
    }

    // ---------- sleep timer ----------

    private void startTimer() {
        handler.removeCallbacks(tick);
        timerEnd = TIMERS[timer] > 0 ? SystemClock.uptimeMillis() + TIMERS[timer] * 60_000L : 0;
        renderer.setFade(1f);
        gl.requestRender();
        if (timerEnd != 0) handler.postDelayed(tick, 1000);
    }

    private void onTick() {
        if (timerEnd == 0 || sleeping) return;
        long left = timerEnd - SystemClock.uptimeMillis();
        if (left <= 0) { goToSleep(); return; }
        float f = left >= FADE_MS ? 1f : (float) left / FADE_MS;
        renderer.setFade(f * f);
        gl.requestRender();
        if (menuOpen) refreshMenu();
        handler.postDelayed(tick, 1000);
    }

    private void goToSleep() {
        sleeping = true;
        timerEnd = 0;
        setMenu(false);
        info.setAlpha(0f);
        renderer.setFade(0f);
        gl.setRenderMode(GLSurfaceView.RENDERMODE_WHEN_DIRTY);
        gl.requestRender();
        // Let the box fall asleep on its own schedule.
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void wake() {
        sleeping = false;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        startTimer();
        applyRenderMode();
        show(TIMERS[timer] > 0 ? "Sleep timer: " + TIMERS[timer] + " mín" : MODES[mode], 2500);
    }

    // ---------- UI ----------

    private void applyRenderMode() {
        if (sleeping) return;
        gl.setRenderMode(renderer.isFire() ? GLSurfaceView.RENDERMODE_CONTINUOUSLY : GLSurfaceView.RENDERMODE_WHEN_DIRTY);
        gl.requestRender();
    }

    private void setMenu(boolean open) {
        menuOpen = open;
        if (open) { selected = 0; refreshMenu(); info.setAlpha(0f); }
        menu.setVisibility(open ? View.VISIBLE : View.GONE);
    }

    private void refreshMenu() {
        String t = TIMERS[timer] == 0 ? "Af" : TIMERS[timer] + " mín";
        if (timerEnd != 0) {
            long min = Math.max(1, (timerEnd - SystemClock.uptimeMillis() + 59_999) / 60_000);
            t += "  (" + min + " eftir)";
        }
        String[] text = {
            "◀  Ljós: " + MODES[mode] + "  ▶",
            "◀  Birta: " + LEVELS[level] + "%  ▶",
            "◀  Sleep timer: " + t + "  ▶",
            "Leita að uppfærslu",
        };
        for (int i = 0; i < rows.length; i++) {
            rows[i].setText(text[i]);
            boolean on = i == selected;
            rows[i].setTextColor(on ? Color.WHITE : WARM);
            rows[i].setBackground(on ? round(ACCENT, 0) : null);
        }
    }

    private void show(String text, long ms) {
        info.setText(text);
        info.animate().cancel();
        info.setAlpha(1f);
        handler.removeCallbacks(hideInfo);
        handler.postDelayed(hideInfo, ms);
    }

    private GradientDrawable round(int color, int stroke) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(color);
        d.setCornerRadius(dp(10));
        return d;
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private static int clamp(int v, int lo, int hi) { return Math.max(lo, Math.min(hi, v)); }

    private String versionName() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (Exception e) { return ""; }
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    // ---------- lifecycle ----------

    @Override protected void onResume() {
        super.onResume();
        immersive();
        gl.onResume();
        if (sleeping) { sleeping = false; getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }
        startTimer();
        applyRenderMode();
    }

    @Override protected void onPause() {
        handler.removeCallbacks(tick);
        gl.onPause();
        super.onPause();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    @Override protected void onActivityResult(int request, int result, android.content.Intent data) {
        super.onActivityResult(request, result, data);
        updater.activityResult(request, result);
    }

    @Override protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        updater.close();
        super.onDestroy();
    }
}
