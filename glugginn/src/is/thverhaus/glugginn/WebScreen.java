package is.thverhaus.glugginn;

import android.app.Activity;
import android.graphics.*;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.TypedValue;
import android.view.*;
import android.webkit.*;
import android.widget.*;

/**
 * A live web page driven by a TV remote. Map: arrows pan, OK opens a button bar.
 * Pointer: arrows move a pointer, OK clicks (used to pick a ship, and for pages that need a click).
 */
final class WebScreen extends FrameLayout {
    static final double[] HORN = {64.20, -15.10}, ICELAND = {64.9, -18.6};
    private static final int STEPS = 8, STEP_MS = 16;
    private final Activity activity;
    private final Runnable onClose;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final WebView web;
    private final View pointer;
    private final TextView hint;
    private final LinearLayout bar;
    private final String[] labels = {"Stækka", "Minnka", "Velja skip", "Hornafjörður", "Allt landið"};
    private TextView notice;
    private boolean old, map, pointing, forced, busy, closed;
    private int selected, repeat;
    private float px, py;

    WebScreen(Activity activity, Runnable onClose) {
        super(activity);
        this.activity = activity;
        this.onClose = onClose;
        setBackgroundColor(Color.rgb(16, 24, 38));
        web = new WebView(activity);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        web.setFocusable(false);
        web.setBackgroundColor(Color.rgb(16, 24, 38));
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return !r.isForMainFrame() && AdBlock.blocked(r.getUrl().getHost()) ? PageReader.empty() : null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !"https".equals(r.getUrl().getScheme());
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) { hint.setText("Næ ekki sambandi við síðuna. Ýttu á til-baka takkann."); hint.setVisibility(VISIBLE); }
            }
            @Override public void onPageFinished(WebView v, String url) { pageReady(v.getTitle()); }
        });
        web.setWebChromeClient(new WebChromeClient() {   // no pop-up windows, no location prompts
            @Override public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) { c.invoke(o, false, false); }
            @Override public void onReceivedTitle(WebView v, String title) { pageReady(title); }
        });
        addView(web, new LayoutParams(-1, -1));

        pointer = new View(activity) {
            final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
            final Path path = new Path();
            @Override protected void onDraw(Canvas c) {
                float u = getWidth() / 20f;
                path.reset(); path.moveTo(u, u); path.lineTo(u, 17 * u); path.lineTo(5 * u, 13 * u); path.lineTo(8 * u, 19 * u);
                path.lineTo(11 * u, 17.5f * u); path.lineTo(8 * u, 12 * u); path.lineTo(13 * u, 12 * u); path.close();
                p.setStyle(Paint.Style.FILL); p.setColor(Color.rgb(255, 210, 63)); c.drawPath(path, p);
                p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.5f * u); p.setColor(Color.BLACK); c.drawPath(path, p);
            }
        };
        pointer.setVisibility(GONE);
        addView(pointer, new LayoutParams(dp(40), dp(40)));

        LinearLayout foot = new LinearLayout(activity);
        foot.setOrientation(LinearLayout.VERTICAL);
        foot.setGravity(Gravity.CENTER_HORIZONTAL);
        bar = new LinearLayout(activity);
        for (String label : labels) {
            TextView t = text(label, 21);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2);
            lp.setMargins(dp(5), 0, dp(5), dp(6));
            bar.addView(t, lp);
        }
        bar.setVisibility(GONE);
        foot.addView(bar);
        hint = text("", 18);
        foot.addView(hint);
        LayoutParams fp = new LayoutParams(-1, -2, Gravity.BOTTOM);
        fp.bottomMargin = dp(16);
        addView(foot, fp);
        notice = text("", 26);
        notice.setGravity(Gravity.CENTER);
        notice.setVisibility(GONE);
        addView(notice, new LayoutParams(-2, -2, Gravity.CENTER));
        restyle();
    }

    /** MarineTraffic is written for Chrome 80 and later; an older WebView shows an empty page. */
    private int chrome() {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(String.valueOf(web.getSettings().getUserAgentString()));
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }
    private void openStore() {
        try {
            activity.startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW,
                android.net.Uri.parse("market://details?id=com.google.android.webview")));
        } catch (Exception e) { notice.setText("Play Store opnaðist ekki.\nUppfærðu „Android System WebView“ í boxinu."); }
    }
    void openMap(double[] at, int zoom) {
        if (chrome() < 80) {
            old = true;
            notice.setText("Skipakortið þarf nýrra „Android System WebView“.\nÞetta box er með útgáfu " + chrome() + ".\n\nOK opnar Play Store til að uppfæra.");
            notice.setVisibility(VISIBLE);
            hint.setText("OK: opna Play Store  ·  Til baka: forsíða");
            return;
        }
        map = true; forced = false; setPointing(false);
        hint.setText("Sæki kortið…");
        web.loadUrl("https://www.marinetraffic.com/en/ais/embed/zoom:" + zoom + "/centery:" + at[0] + "/centerx:" + at[1]
            + "/maptype:4/shownames:false/mmsi:0/shipid:0/fleet:/fleet_id:/vtypes:/showmenu:/remember:false");
    }
    void openPage(String url) { map = url.startsWith("http://10.0.2.2"); setPointing(!map); web.loadUrl(url); showHint(); }

    /** A "verify you are human" page needs a click from the viewer, so hand over the pointer. */
    private void pageReady(String title) {
        if (closed || !map) return;
        boolean check = title != null && (title.startsWith("Just a moment") || title.startsWith("Augnablik"));
        if (check && !forced) { forced = true; setPointing(true); px = getWidth() * .2f; py = getHeight() * .5f; place(); }
        else if (!check && forced) { forced = false; setPointing(false); }
        showHint();
    }
    private void showHint() {
        hint.setVisibility(VISIBLE);
        if (forced) hint.setText("Færðu örina með örvatökkunum á reitinn og ýttu á OK");
        else if (pointing && map) hint.setText("Færðu örina á skip og ýttu á OK  ·  Til baka: aftur í kortið");
        else if (pointing) hint.setText("Örvar færa örina  ·  OK smellir  ·  Til baka: loka");
        else if (bar.getVisibility() == VISIBLE) hint.setText("◀ ▶ velja  ·  OK staðfestir");
        else hint.setText("Örvar færa kortið  ·  OK: stækka, minnka og velja skip");
    }
    private void setPointing(boolean on) {
        if (on && !pointing) { px = getWidth() / 2f; py = getHeight() / 2f; place(); }
        pointing = on;
        pointer.setVisibility(on ? VISIBLE : GONE);
        bar.setVisibility(GONE);
        showHint();
    }
    private void place() { pointer.setTranslationX(px); pointer.setTranslationY(py); }

    boolean key(int code, int repeats) {
        repeat = repeats;
        if (old) { if (repeats == 0 && (code == KeyEvent.KEYCODE_DPAD_CENTER || code == KeyEvent.KEYCODE_ENTER || code == KeyEvent.KEYCODE_NUMPAD_ENTER || code == KeyEvent.KEYCODE_BUTTON_A)) openStore(); return true; }
        int dx = code == KeyEvent.KEYCODE_DPAD_LEFT ? -1 : code == KeyEvent.KEYCODE_DPAD_RIGHT ? 1 : 0;
        int dy = code == KeyEvent.KEYCODE_DPAD_UP ? -1 : code == KeyEvent.KEYCODE_DPAD_DOWN ? 1 : 0;
        boolean ok = dx == 0 && dy == 0;
        if (pointing) {
            if (ok) { if (repeat == 0) tap(); } else move(dx, dy);
        } else if (bar.getVisibility() == VISIBLE) {
            if (ok) { if (repeat == 0) choose(); }
            else if (dx != 0) { selected = Math.max(0, Math.min(labels.length - 1, selected + dx)); restyle(); }
            else { bar.setVisibility(GONE); showHint(); }
        } else if (ok) {
            if (repeat == 0) { selected = 0; restyle(); bar.setVisibility(VISIBLE); showHint(); }
        } else pan(dx, dy);
        return true;
    }
    void back() {
        if (bar.getVisibility() == VISIBLE) { bar.setVisibility(GONE); showHint(); }
        else if (map && pointing && !forced) setPointing(false);
        else close();
    }
    void close() {
        if (closed) return;
        closed = true;
        handler.removeCallbacksAndMessages(null);
        onClose.run();
        web.stopLoading(); removeView(web); web.destroy();
    }
    void pause() { web.onPause(); }
    void resume() { web.onResume(); }

    private void choose() {
        switch (selected) {
            case 0: zoom(1); break;
            case 1: zoom(-1); break;
            case 2: setPointing(true); break;
            case 3: bar.setVisibility(GONE); openMap(HORN, 9); break;
            default: bar.setVisibility(GONE); openMap(ICELAND, 6);
        }
    }
    private void move(int dx, int dy) {
        float step = dp(Math.min(34, 10 + repeat * 2)), m = dp(4);
        float nx = px + dx * step, ny = py + dy * step;
        if (nx < m || ny < m || nx > getWidth() - dp(14) || ny > getHeight() - dp(14)) {
            if (map && !forced) pan(dx, dy); else if (dy != 0) web.scrollBy(0, (int) (dy * step * 2));
        }
        px = Math.max(m, Math.min(getWidth() - dp(14), nx));
        py = Math.max(m, Math.min(getHeight() - dp(14), ny));
        place();
    }

    // --- Touches made from remote keys -------------------------------------------------------
    private void send(long down, int action, float x, float y) {
        MotionEvent e = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0);
        e.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        web.dispatchTouchEvent(e);
        e.recycle();
    }
    private void tap() {
        if (busy) return;
        busy = true;
        final long t = SystemClock.uptimeMillis(); final float x = px + dp(2), y = py + dp(2);
        send(t, MotionEvent.ACTION_DOWN, x, y);
        handler.postDelayed(new Runnable() { public void run() { send(t, MotionEvent.ACTION_UP, x, y); busy = false; } }, 70);
    }
    private void pan(int dx, int dy) {
        if (busy) return;
        busy = true;
        final float cx = getWidth() / 2f, cy = getHeight() / 2f;
        final float lx = -dx * getWidth() * .22f, ly = -dy * getHeight() * .28f;
        final long t = SystemClock.uptimeMillis();
        send(t, MotionEvent.ACTION_DOWN, cx - lx / 2, cy - ly / 2);
        for (int i = 1; i <= STEPS + 4; i++) {
            final int n = i;
            handler.postDelayed(new Runnable() { public void run() {
                float f = Math.min(1f, n / (float) STEPS);       // the last moves stand still: no fling
                float x = cx + lx * (f - .5f), y = cy + ly * (f - .5f);
                if (n == STEPS + 4) { send(t, MotionEvent.ACTION_UP, x, y); busy = false; } else send(t, MotionEvent.ACTION_MOVE, x, y);
            } }, (long) i * STEP_MS);
        }
    }
    /** Two-finger pinch around the middle of the map. */
    private void zoom(final int direction) {
        if (busy) return;
        busy = true;
        final long t = SystemClock.uptimeMillis();
        final float far = getHeight() * .30f, near = getHeight() * .13f;
        final float from = direction > 0 ? near : far, to = direction > 0 ? far : near;
        pinch(t, MotionEvent.ACTION_DOWN, 1, from);
        pinch(t, MotionEvent.ACTION_POINTER_DOWN | (1 << MotionEvent.ACTION_POINTER_INDEX_SHIFT), 2, from);
        final int steps = 14;
        for (int i = 1; i <= steps + 1; i++) {
            final int n = i;
            handler.postDelayed(new Runnable() { public void run() {
                if (n <= steps) { pinch(t, MotionEvent.ACTION_MOVE, 2, from + (to - from) * n / steps); return; }
                pinch(t, MotionEvent.ACTION_POINTER_UP | (1 << MotionEvent.ACTION_POINTER_INDEX_SHIFT), 2, to);
                pinch(t, MotionEvent.ACTION_UP, 1, to);
                busy = false;
            } }, (long) i * STEP_MS);
        }
    }
    private void pinch(long down, int action, int count, float r) {
        MotionEvent.PointerProperties[] pp = new MotionEvent.PointerProperties[count];
        MotionEvent.PointerCoords[] pc = new MotionEvent.PointerCoords[count];
        for (int i = 0; i < count; i++) {
            pp[i] = new MotionEvent.PointerProperties(); pp[i].id = i; pp[i].toolType = MotionEvent.TOOL_TYPE_FINGER;
            pc[i] = new MotionEvent.PointerCoords(); pc[i].pressure = 1; pc[i].size = 1;
            pc[i].x = getWidth() / 2f + (i == 0 ? -r : r); pc[i].y = getHeight() / 2f;
        }
        MotionEvent e = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, count, pp, pc, 0, 0, 1, 1, 1, 0, InputDevice.SOURCE_TOUCHSCREEN, 0);
        web.dispatchTouchEvent(e);
        e.recycle();
    }

    // --- Looks ------------------------------------------------------------------------------
    private void restyle() {
        for (int i = 0; i < bar.getChildCount(); i++) {
            TextView t = (TextView) bar.getChildAt(i);
            t.setBackground(box(i == selected ? Color.rgb(255, 210, 63) : Color.argb(235, 16, 24, 38)));
            t.setTextColor(i == selected ? Color.rgb(16, 24, 38) : Color.WHITE);
        }
    }
    private TextView text(String value, int sp) {
        TextView t = new TextView(activity);
        t.setText(value); t.setTextColor(Color.WHITE); t.setTextSize(TypedValue.COMPLEX_UNIT_SP, sp);
        t.setPadding(dp(16), dp(8), dp(16), dp(8));
        t.setBackground(box(Color.argb(235, 16, 24, 38)));
        return t;
    }
    private android.graphics.drawable.Drawable box(int color) {
        android.graphics.drawable.GradientDrawable d = new android.graphics.drawable.GradientDrawable();
        d.setColor(color); d.setCornerRadius(dp(8));
        return d;
    }
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
}
