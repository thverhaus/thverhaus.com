package is.thverhaus.glugginn;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.*;
import java.util.concurrent.*;
import org.json.JSONObject;

/** News, weather and ships for the TV. The screens are in web/ (assets/index.html); remote keys are passed to them. */
public final class MainActivity extends Activity {
    private static final Set<String> DATA_HOSTS = new HashSet<>(Arrays.asList("www.mbl.is", "xmlweather.vedur.is", "api.vedur.is"));
    private static final int MAX_BYTES = 4 * 1024 * 1024;

    private FrameLayout root;
    private WebView ui;
    private WebScreen screen;
    private PageReader reader;
    private AppUpdater updater;
    private SharedPreferences prefs;
    private boolean destroyed;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("glugginn", MODE_PRIVATE);
        updater = new AppUpdater(this);
        reader = new PageReader(this, asset("extract.js"));
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(16, 24, 38));
        ui = new WebView(this);
        ui.setBackgroundColor(Color.rgb(16, 24, 38));
        ui.getSettings().setJavaScriptEnabled(true);
        ui.getSettings().setTextZoom(100);
        ui.setFocusable(false);
        ui.setVerticalScrollBarEnabled(false);
        ui.addJavascriptInterface(new Box(), "Box");
        ui.setWebViewClient(new WebViewClient() {   // this view never leaves the app's own pages
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
        });
        root.addView(ui, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        ui.loadUrl("file:///android_asset/index.html");
        test(getIntent());
    }
    /** Only in test builds: open a given page straight in the map screen. */
    private void test(Intent intent) {
        String url = intent == null ? null : intent.getStringExtra("testMap");
        if (url != null && (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) showScreen().openPage(url);
    }
    @Override protected void onNewIntent(Intent intent) { super.onNewIntent(intent); test(intent); }

    private String asset(String name) {
        try (InputStream in = getAssets().open(name)) { return new String(readAll(in), "UTF-8"); }
        catch (IOException e) { throw new IllegalStateException(e); }
    }
    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] b = new byte[16384]; int n;
        while ((n = in.read(b)) != -1) { if (out.size() + n > MAX_BYTES) throw new IOException("Too large"); out.write(b, 0, n); }
        return out.toByteArray();
    }
    private WebScreen showScreen() {
        if (screen != null) screen.close();
        screen = new WebScreen(this, new Runnable() { public void run() {
            root.removeView(screen); screen = null; ui.setVisibility(View.VISIBLE); ui.onResume();
        } });
        root.addView(screen, new FrameLayout.LayoutParams(-1, -1));
        ui.setVisibility(View.INVISIBLE);
        return screen;
    }
    private void answer(final int id, final String literal) {
        runOnUiThread(new Runnable() { public void run() {
            if (!destroyed) ui.evaluateJavascript("App.answer(" + id + "," + literal + ")", null);
        } });
    }

    private final class Box {
        @JavascriptInterface public void fetch(final int id, final String url) {
            if (!DATA_HOSTS.contains(Uri.parse(url).getHost()) || !url.startsWith("https://")) { answer(id, "null"); return; }
            pool.execute(new Runnable() { public void run() {
                String result = null;
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(12000); c.setReadTimeout(15000);
                    c.setRequestProperty("User-Agent", "Glugginn/0.1 (Android TV; thverhaus.com)");
                    if (c.getResponseCode() == 200) try (InputStream in = c.getInputStream()) { result = new String(readAll(in), "UTF-8"); }
                } catch (Exception e) { android.util.Log.w("Glugginn", "fetch " + url, e); }
                finally { if (c != null) c.disconnect(); }
                answer(id, result == null ? "null" : JSONObject.quote(result).replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"));
            } });
        }
        @JavascriptInterface public void read(final int id, final String url, final String kind) {
            final String host = Uri.parse(url).getHost();
            if (!url.startsWith("https://") || host == null || !(host.endsWith("mbl.is") || host.endsWith("visir.is"))) { answer(id, "null"); return; }
            runOnUiThread(new Runnable() { public void run() {
                if (!destroyed) reader.read(url, kind, new PageReader.Callback() { public void done(String literal) { answer(id, literal); } });
            } });
        }
        @JavascriptInterface public void map() {
            runOnUiThread(new Runnable() { public void run() { if (!destroyed) showScreen().openMap(WebScreen.ICELAND, 6); } });
        }
        @JavascriptInterface public void page(final String url) {
            if (url.startsWith("https://")) runOnUiThread(new Runnable() { public void run() { if (!destroyed) showScreen().openPage(url); } });
        }
        @JavascriptInterface public void update() { runOnUiThread(new Runnable() { public void run() { if (!destroyed) updater.check(); } }); }
        @JavascriptInterface public String get(String key) { return prefs.getString(key, ""); }
        @JavascriptInterface public void set(String key, String value) { prefs.edit().putString(key, value).apply(); }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        String name;
        switch (e.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_UP: name = "up"; break;
            case KeyEvent.KEYCODE_DPAD_DOWN: name = "down"; break;
            case KeyEvent.KEYCODE_DPAD_LEFT: name = "left"; break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: name = "right"; break;
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: case KeyEvent.KEYCODE_BUTTON_A: name = "ok"; break;
            default: return super.dispatchKeyEvent(e);
        }
        if (e.getAction() != KeyEvent.ACTION_DOWN) return true;
        if (screen != null) return screen.key(e.getKeyCode(), e.getRepeatCount());
        if (!("ok".equals(name) && e.getRepeatCount() > 0)) ui.evaluateJavascript("window.App&&App.key('" + name + "')", null);
        return true;
    }
    @Override public void onBackPressed() {
        if (screen != null) { screen.back(); return; }
        ui.evaluateJavascript("!!(window.App&&App.back())", new ValueCallback<String>() {
            public void onReceiveValue(String handled) { if (!"true".equals(handled) && !destroyed) finish(); }
        });
    }
    @Override protected void onPause() { super.onPause(); if (screen != null) screen.pause(); ui.onPause(); }
    @Override protected void onResume() {
        super.onResume(); ui.onResume(); if (screen != null) screen.resume();
        ui.evaluateJavascript("window.App&&App.resume()", null);
    }
    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        updater.activityResult(request, result);
    }
    @Override protected void onDestroy() {
        destroyed = true;
        updater.close(); reader.cancel(); pool.shutdownNow();
        if (screen != null) screen.close();
        root.removeView(ui); ui.destroy();
        super.onDestroy();
    }
}
