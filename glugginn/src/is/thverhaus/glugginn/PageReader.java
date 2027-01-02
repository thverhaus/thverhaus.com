package is.thverhaus.glugginn;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.webkit.*;
import java.io.ByteArrayInputStream;

/**
 * Opens a page in a hidden WebView and runs web/extract.js on it.
 * Pass 1 loads only the document itself (no ads, pictures or scripts from files). If that gives
 * nothing, pass 2 also allows the site's own files, still without ads and pictures.
 */
final class PageReader {
    interface Callback { void done(String jsonLiteral); }   // a JS string literal, or "null"

    private final Context context;
    private final String script;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView view;
    private int job;

    PageReader(Context context, String script) { this.context = context; this.script = script; }

    void read(String url, String kind, Callback callback) { start(++job, url, kind, 1, callback); }

    void cancel() {
        job++;
        handler.removeCallbacksAndMessages(null);
        if (view != null) { view.stopLoading(); view.destroy(); view = null; }
    }

    private void start(final int id, final String url, final String kind, final int pass, final Callback callback) {
        handler.removeCallbacksAndMessages(null);
        if (view != null) { view.stopLoading(); view.destroy(); }
        final WebView current = view = new WebView(context);
        WebSettings s = current.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setBlockNetworkImage(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        final String site = site(android.net.Uri.parse(url).getHost());
        final boolean[] finished = {false};
        final Runnable evaluate = new Runnable() { public void run() {
            if (id != job || finished[0] || view != current) return;
            finished[0] = true;
            handler.removeCallbacksAndMessages(null);
            current.evaluateJavascript(script + "\n;GluggiExtract(" + org.json.JSONObject.quote(kind) + ");", new ValueCallback<String>() {
                public void onReceiveValue(String value) {
                    if (id != job) return;
                    boolean empty = value == null || "null".equals(value) || "\"\"".equals(value);
                    if (empty && pass == 1) { start(id, url, kind, 2, callback); return; }
                    handler.post(new Runnable() { public void run() { if (id == job) cancel(); } });
                    callback.done(empty ? "null" : value);
                }
            });
        }};
        current.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (r.isForMainFrame()) return null;
                String host = r.getUrl().getHost();
                if (pass == 2 && host != null && site.equals(site(host)) && !AdBlock.blocked(host)) return null;
                return empty();
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                String host = r.getUrl().getHost();
                return !("https".equals(r.getUrl().getScheme()) && host != null && site.equals(site(host)));
            }
            @Override public void onPageFinished(WebView v, String u) { handler.postDelayed(evaluate, pass == 1 ? 50 : 1500); }
        });
        handler.postDelayed(evaluate, pass == 1 ? 15000 : 20000);
        current.loadUrl(url);
    }

    static WebResourceResponse empty() {
        return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
    }
    private static String site(String host) {
        if (host == null) return "";
        String[] p = host.split("\\.");
        return p.length < 2 ? host : p[p.length - 2] + "." + p[p.length - 1];
    }
}
