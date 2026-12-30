package is.hafid.mtv;

import android.content.Context;
import android.os.Build;
import java.io.*;
import org.json.*;

/** Spilara-dagbók: geymd á boxinu (síðustu ~2 MB). Ekkert er sent nema notandinn skanni QR-kóðann. */
public final class PlayerLog {
    private static final Object LOCK = new Object();
    private static final long MAX = 2_500_000L, KEEP = 1_500_000L;
    private PlayerLog() {}
    static File file(Context c) { return new File(c.getFilesDir(), "player-log.jsonl"); }

    static void session(Context c) {
        try {
            JSONObject o = new JSONObject().put("k", "session").put("at", System.currentTimeMillis())
                .put("appVersion", c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionName)
                .put("android", Build.VERSION.SDK_INT).put("device", Build.MANUFACTURER + " " + Build.MODEL);
            if (Build.VERSION.SDK_INT >= 26) {
                android.content.pm.PackageInfo w = android.webkit.WebView.getCurrentWebViewPackage();
                if (w != null) o.put("webview", w.packageName + " " + w.versionName);
            }
            append(c, o.toString() + "\n");
        } catch (Exception e) { android.util.Log.w("HafidMtv", "Player log session unavailable", e); }
    }

    /** jsValue er niðurstaða evaluateJavascript: JSON-strengur sem inniheldur JSON-fylki. */
    static void appendJs(Context c, String jsValue) {
        try {
            Object outer = new JSONTokener(jsValue).nextValue();
            if (!(outer instanceof String)) return;
            JSONArray rows = new JSONArray((String) outer);
            if (rows.length() == 0) return;
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < rows.length(); i++) b.append(rows.get(i).toString()).append('\n');
            append(c, b.toString());
        } catch (Exception e) { android.util.Log.w("HafidMtv", "Player log rows ignored", e); }
    }

    private static void append(Context c, String text) throws IOException {
        synchronized (LOCK) {
            File f = file(c);
            try (FileOutputStream out = new FileOutputStream(f, true)) { out.write(text.getBytes("UTF-8")); }
            if (f.length() > MAX) trim(f);
        }
    }

    private static void trim(File f) throws IOException {
        byte[] all = new byte[(int) f.length()];
        try (DataInputStream in = new DataInputStream(new FileInputStream(f))) { in.readFully(all); }
        int start = (int) (all.length - KEEP);
        while (start < all.length && all[start - 1] != '\n') start++;
        File tmp = new File(f.getParentFile(), "player-log.tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) { out.write(all, start, all.length - start); }
        if (!tmp.renameTo(f)) throw new IOException("Could not trim player log");
    }

    public static byte[] reportBytes(Context c) throws IOException {
        synchronized (LOCK) {
            File f = file(c);
            if (!f.exists() || f.length() == 0) throw new IOException("Dagbókin er tóm");
            byte[] all = new byte[(int) f.length()];
            try (DataInputStream in = new DataInputStream(new FileInputStream(f))) { in.readFully(all); }
            return all;
        }
    }
}
