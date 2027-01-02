package is.thverhaus.glugginn;

import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.ViewGroup;
import android.webkit.*;
import org.json.JSONObject;

/** Uses MarineTraffic's own search box, in a web view that lies behind the app's screens. */
final class ShipFinder {
    interface Callback { void done(String json); }
    private static final String SEARCH = "(function(q){if(/blocked|Attention Required/i.test(document.title+(document.querySelector('h1')||{}).textContent))return '{\"error\":\"blocked\"}';"
        + "var i=document.querySelector('#searchMT');if(!i){var o=document.querySelector('#searchMarineTraffic');if(o)o.click();return ''}"
        + "var now=Date.now();if(!window.__gl){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(i,q);i.dispatchEvent(new Event('input',{bubbles:true}));window.__gl=now;return ''}"
        + "var wait=now-window.__gl,l=document.querySelectorAll('li a[href*=\"/ships/shipid:\"]');if(wait<2500)return '';if(!l.length)return wait>10000?'[]':'';"
        + "var out=[],seen={};for(var n=0;n<l.length&&out.length<12;n++){var id=(/shipid:(\\d+)/.exec(l[n].getAttribute('href'))||[])[1],b=l[n].querySelector('.MuiListItemText-primary')||l[n],t=l[n].querySelector('.MuiListItemText-secondary');"
        + "if(!id||seen[id])continue;seen[id]=1;out.push({id:id,name:b.textContent.trim(),type:t?t.textContent.trim():''})}return JSON.stringify(out)})";
    private static final String DETAILS = "(function(){if(/blocked|Attention Required/i.test(document.title))return '{\"error\":\"blocked\"}';var m=/MMSI[:\\s]*(\\d{9})/.exec(document.body?document.body.innerText:'');return m?JSON.stringify({mmsi:m[1]}):''})()";

    private final ViewGroup root;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private WebView view;
    private int job;

    ShipFinder(ViewGroup root) { this.root = root; }

    void search(String text, Callback callback) {
        run(WebScreen.embed(WebScreen.ICELAND, 6, "0"), SEARCH + "(" + JSONObject.quote(text) + ")", 45000, callback);
    }
    void mmsi(String shipId, Callback callback) {
        run("https://www.marinetraffic.com/en/ais/details/ships/shipid:" + shipId, DETAILS, 35000, callback);
    }
    void cancel() {
        job++;
        handler.removeCallbacksAndMessages(null);
        if (view != null) { view.stopLoading(); root.removeView(view); view.destroy(); view = null; }
    }
    private void run(String url, final String script, long timeout, final Callback callback) {
        cancel();
        final int id = job;
        final WebView current = view = new WebView(root.getContext());
        if (WebScreen.chrome(current) < 80) { cancel(); callback.done("{\"error\":\"old\"}"); return; }
        WebSettings s = current.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setBlockNetworkImage(true);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        current.setFocusable(false);
        current.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return !r.isForMainFrame() && AdBlock.blocked(r.getUrl().getHost()) ? PageReader.empty() : null;
            }
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !"https".equals(r.getUrl().getScheme()); }
        });
        root.addView(current, 0, new ViewGroup.LayoutParams(-1, -1));   // behind everything else
        final long end = SystemClock.uptimeMillis() + timeout;
        handler.postDelayed(new Runnable() { public void run() {
            if (id != job) return;
            final Runnable again = this;
            if (SystemClock.uptimeMillis() > end) { android.util.Log.w("Glugginn", "ships: timeout " + current.getTitle() + " " + current.getUrl()); cancel(); callback.done("{\"error\":\"timeout\"}"); return; }
            current.evaluateJavascript(script, new ValueCallback<String>() { public void onReceiveValue(String value) {
                if (id != job) return;
                String result = "";
                try { result = value == null || "null".equals(value) ? "" : new org.json.JSONArray("[" + value + "]").getString(0); } catch (Exception e) { result = ""; }
                if (result.isEmpty()) { handler.postDelayed(again, 700); return; }
                if (result.startsWith("{\"error")) android.util.Log.w("Glugginn", "ships: " + result + " " + current.getTitle() + " " + current.getUrl());
                cancel(); callback.done(result);
            } });
        } }, 2500);
        current.loadUrl(url);
    }
}
