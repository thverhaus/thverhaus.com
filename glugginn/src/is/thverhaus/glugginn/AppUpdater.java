package is.thverhaus.glugginn;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.ProgressDialog;
import android.content.ClipData;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import java.io.*;
import java.net.HttpURLConnection;
import java.net.URI;
import java.security.MessageDigest;
import org.json.JSONObject;

/** Manual, user-confirmed in-app updates.  */
public final class AppUpdater {
    private static final int SOURCES_REQUEST = 4140, INSTALL_REQUEST = 4141;
    private final Activity activity;
    private volatile boolean closed, cancelled;
    private boolean busy, waitingForSources;
    private ProgressDialog progress;
    private Release ready;
    private volatile String phase="";
    private volatile int connectAttempt;
    private volatile long startedAt;

    private static final class Release {
        int code, minSdk;
        long size;
        String name, url, sha, notes;
    }
    public AppUpdater(Activity activity) { this.activity = activity; }

    private void ui(final Runnable action) {
        activity.runOnUiThread(new Runnable() { public void run() {
            if (!closed && !activity.isFinishing()) action.run();
        }});
    }
    private long version(PackageInfo info) {
        return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
    }
    private void finishProgress() {
        busy = false;
        if (progress != null) { progress.dismiss(); progress = null; }
    }
    /** The main button is ready for OK on the remote. */
    private static void focus(AlertDialog dialog) {
        android.widget.Button b = dialog.getButton(DialogInterface.BUTTON_POSITIVE);
        b.setFocusableInTouchMode(true); b.requestFocus();
    }
    private void message(String title, String body) {
        focus(new AlertDialog.Builder(activity).setTitle(title).setMessage(body).setPositiveButton("Loka", null).show());
    }
    private void error(final String text, Exception exception) {
        android.util.Log.w("GlugginnUpdate", text, exception);
        final String detail=text+"\n\nSkref: "+phase+"\nTilraun: "+connectAttempt+" · "+(android.os.SystemClock.elapsedRealtime()-startedAt)+" ms\nAndroid "+Build.VERSION.SDK_INT+"\n"+UpdateFailure.detail(exception);
        ui(new Runnable() { public void run() { finishProgress(); message("Uppfærsla — villa", detail); }});
    }
    private HttpURLConnection connect(String address, boolean apk) throws Exception {
        for(int attempt=1;;attempt++){
            connectAttempt=attempt;
            try{return connectOnce(address,apk);}catch(Exception e){if(closed||cancelled||attempt>=2||!UpdateFailure.retryable(e))throw e;}
        }
    }
    private HttpURLConnection connectOnce(String address, boolean apk) throws Exception {
        URI uri = UpdatePolicy.trustedUrl(address, apk);
        for (int redirect = 0; redirect <= 3; redirect++) {
            HttpURLConnection connection = (HttpURLConnection) uri.toURL().openConnection();
            connection.setConnectTimeout(15000);
            connection.setReadTimeout(15000);
            connection.setInstanceFollowRedirects(false);
            connection.setUseCaches(false);
            connection.setRequestProperty("Cache-Control", "no-cache");
            connection.setRequestProperty("Accept-Encoding", "identity");
            connection.setRequestProperty("User-Agent", "Glugginn-Updater");
            int status;String location;
            try {
                status=connection.getResponseCode();
                if(status==200)return connection;
                location=connection.getHeaderField("Location");
            }catch(Exception e){connection.disconnect();throw e;}
            connection.disconnect();
            if (status >= 300 && status < 400 && location != null && redirect < 3) {
                uri = UpdatePolicy.trustedUrl(uri.resolve(location).toString(), apk);
            } else throw new IOException("HTTP " + status + " at " + uri.getHost()+uri.getPath());
        }
        throw new IOException("Too many redirects");
    }
    public void check() {
        if (busy || closed) return;
        busy = true;
        cancelled = false;
        startedAt=android.os.SystemClock.elapsedRealtime();connectAttempt=0;phase="Tengjast uppfærsluþjóni";
        progress = ProgressDialog.show(activity, "Uppfærsla", "Athuga nýjustu útgáfu…", true, false);
        new Thread(new Runnable() { public void run() {
            HttpURLConnection connection = null;
            try {
                connection = connect(UpdatePolicy.ORIGIN + "/glugginn/latest.json?t=" + System.currentTimeMillis(), false);
                phase="Lesa útgáfuupplýsingar";
                ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                try (InputStream input = connection.getInputStream()) {
                    byte[] buffer = new byte[4096]; int count;
                    while ((count = input.read(buffer)) != -1) {
                        if (closed || bytes.size() + count > 65536) throw new IOException("Metadata too large or cancelled");
                        bytes.write(buffer, 0, count);
                    }
                }
                phase="Greina svar þjónsins";
                String response=new String(bytes.toByteArray(),"UTF-8");
                if(!response.trim().startsWith("{"))throw new IOException("Expected JSON; HTTP 200, type="+connection.getContentType()+", bytes="+bytes.size());
                JSONObject json = new JSONObject(response);
                final Release release = new Release();
                release.code = json.getInt("versionCode"); release.name = json.getString("versionName");
                release.minSdk = json.getInt("minSdk"); release.size = json.getLong("sizeBytes");
                release.url = json.getString("apkUrl"); release.sha = json.getString("sha256");
                release.notes = json.optString("notes", "");
                phase="Sannreyna útgáfuupplýsingar";
                UpdatePolicy.validate(release.code, release.minSdk, release.size, release.sha, release.url);
                phase="Lesa uppsetta útgáfu";
                final PackageInfo installed = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0);
                ui(new Runnable() { public void run() {
                    finishProgress();
                    if (release.code <= version(installed)) {
                        message("Engin uppfærsla", "Þú ert með nýjustu útgáfuna: " + installed.versionName);
                    } else if (release.minSdk > Build.VERSION.SDK_INT) {
                        message("Uppfærsla", "Nýja útgáfan styður ekki Android-útgáfuna á þessu boxi. Núverandi app virkar áfram.");
                    } else {
                        focus(new AlertDialog.Builder(activity).setTitle("Glugginn " + release.name)
                            .setMessage("Ný útgáfa er tilbúin.\n\n" + release.notes + "\n\nSækja og uppfæra?")
                            .setNegativeButton("Seinna", null)
                            .setPositiveButton("Uppfæra", new DialogInterface.OnClickListener() {
                                public void onClick(DialogInterface dialog, int which) { download(release); }
                            }).show());
                    }
                }});
            } catch (Exception exception) {
                error("Ekki tókst að athuga uppfærslu. Sendu mynd af villunni hér fyrir neðan.", exception);
            } finally { if (connection != null) connection.disconnect(); }
        }}, "GlugginnUpdateCheck").start();
    }
    private void download(final Release release) {
        if (busy || closed) return;
        busy = true; cancelled = false; ready = null;
        startedAt=android.os.SystemClock.elapsedRealtime();connectAttempt=0;phase="Undirbúa niðurhal";
        progress = new ProgressDialog(activity);
        progress.setTitle("Sæki Glugginn " + release.name);
        progress.setProgressStyle(ProgressDialog.STYLE_HORIZONTAL); progress.setMax(100);
        progress.setCancelable(true);
        progress.setOnCancelListener(new DialogInterface.OnCancelListener() {
            public void onCancel(DialogInterface dialog) { cancelled = true; }
        });
        progress.setButton(DialogInterface.BUTTON_NEGATIVE, "Hætta við", new DialogInterface.OnClickListener() {
            public void onClick(DialogInterface dialog, int which) { cancelled = true; }
        });
        progress.show();
        new Thread(new Runnable() { public void run() {
            File target = UpdateApkProvider.file(activity);
            File partial = new File(target.getParentFile(), "download.part");
            HttpURLConnection connection = null;
            try {
                if (!target.getParentFile().isDirectory() && !target.getParentFile().mkdirs()) throw new IOException("Cannot create update folder");
                if (target.getParentFile().getUsableSpace() < release.size * 2 + 4 * 1024 * 1024) throw new IOException("Not enough free space");
                phase="Tengjast APK-niðurhali";
                connection = connect(release.url, true);
                phase="Sækja APK";
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                long total = 0; int lastPercent = -1;
                try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(partial)) {
                    byte[] buffer = new byte[16384]; int count;
                    while ((count = input.read(buffer)) != -1) {
                        if (closed || cancelled) throw new InterruptedIOException("Cancelled");
                        total += count;
                        if (total > release.size || total > UpdatePolicy.MAX_APK_BYTES) throw new IOException("Unexpected file size");
                        digest.update(buffer, 0, count); output.write(buffer, 0, count);
                        final int percent = (int)(100 * total / release.size);
                        if (percent != lastPercent) { lastPercent = percent; ui(new Runnable() {
                            public void run() { if (progress != null) progress.setProgress(percent); }
                        }); }
                    }
                    output.getFD().sync();
                }
                if (total != release.size || !UpdatePolicy.digestMatches(release.sha, digest.digest())) throw new IOException("APK checksum mismatch");
                phase="Sannreyna APK og undirskrift";
                verifyPackage(partial, release);
                if (closed || cancelled) throw new InterruptedIOException("Cancelled");
                if (target.exists() && !target.delete()) throw new IOException("Cannot replace cached update");
                if (!partial.renameTo(target)) throw new IOException("Cannot finish update download");
                ui(new Runnable() { public void run() { finishProgress(); ready = release; install(); }});
            } catch (final Exception exception) {
                partial.delete();
                if (cancelled || closed) ui(new Runnable() { public void run() { finishProgress(); }});
                else error("Ekki tókst að sækja uppfærsluna. Sendu mynd af villunni hér fyrir neðan.", exception);
            } finally { if (connection != null) connection.disconnect(); }
        }}, "GlugginnUpdateDownload").start();
    }
    @SuppressWarnings("deprecation")
    private void verifyPackage(File file, Release release) throws Exception {
        PackageManager manager = activity.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo installed = manager.getPackageInfo(activity.getPackageName(), flags);
        // Android 9 and later can leave signingInfo empty for an APK file unless GET_SIGNATURES is also asked for.
        PackageInfo archive = manager.getPackageArchiveInfo(file.getAbsolutePath(), flags | PackageManager.GET_SIGNATURES);
        if (archive == null || !activity.getPackageName().equals(archive.packageName)
                || version(archive) != release.code || version(archive) <= version(installed)) throw new IOException("Unexpected update package");
        Signature[] a = Build.VERSION.SDK_INT >= 28 ? installed.signingInfo.getApkContentsSigners() : installed.signatures;
        Signature[] b = Build.VERSION.SDK_INT >= 28 && archive.signingInfo != null ? archive.signingInfo.getApkContentsSigners() : archive.signatures;
        if (a == null || b == null || a.length != 1 || b.length != 1
                || !MessageDigest.isEqual(a[0].toByteArray(), b[0].toByteArray())) throw new IOException("Update signer mismatch");
        if (Build.VERSION.SDK_INT >= 24 && archive.applicationInfo.minSdkVersion > Build.VERSION.SDK_INT) throw new IOException("Unsupported Android version");
    }
    private void install() {
        if (closed || ready == null || !UpdateApkProvider.file(activity).isFile()) return;
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            focus(new AlertDialog.Builder(activity).setTitle("Leyfa uppfærslu")
                .setMessage("Í næsta glugga skaltu leyfa Glugginn að setja inn uppfærslur. Farðu svo til baka til að halda áfram.")
                .setNegativeButton("Seinna", null)
                .setPositiveButton("Stillingar", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface dialog, int which) {
                        try {
                            waitingForSources = true;
                            activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + activity.getPackageName())), SOURCES_REQUEST);
                        } catch (Exception exception) {
                            waitingForSources = false;
                            message("Uppfærsla", "Opnaðu Android-stillingar og leyfðu uppsetningu frá Glugginn. Veldu svo aftur Leita að uppfærslu.");
                        }
                    }
                }).show());
            return;
        }
        try {
            // Recheck the cached bytes before granting access to the Android installer.
            File apk = UpdateApkProvider.file(activity);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream input = new FileInputStream(apk)) {
                byte[] buffer = new byte[16384]; int count;
                while ((count = input.read(buffer)) != -1) digest.update(buffer, 0, count);
            }
            if (apk.length() != ready.size || !UpdatePolicy.digestMatches(ready.sha, digest.digest())) throw new IOException("Cached APK changed");
            Uri uri = UpdateApkProvider.uri(activity);
            Intent intent = new Intent(Intent.ACTION_INSTALL_PACKAGE).setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).putExtra(Intent.EXTRA_RETURN_RESULT, true);
            intent.setClipData(ClipData.newRawUri("Glugginn", uri));
            activity.startActivityForResult(intent, INSTALL_REQUEST);
        } catch (Exception exception) {
            error("Ekki tókst að opna uppsetningu. Prófaðu aftur með Leita að uppfærslu.", exception);
        }
    }
    public boolean activityResult(int request, int result) {
        if (request == SOURCES_REQUEST) {
            if (waitingForSources) {
                waitingForSources = false;
                if (Build.VERSION.SDK_INT < 26 || activity.getPackageManager().canRequestPackageInstalls()) install();
                else message("Uppfærsla", "Uppsetningarleyfi var ekki veitt. Þú getur reynt aftur síðar.");
            }
            return true;
        }
        if (request == INSTALL_REQUEST) {
            if (result != Activity.RESULT_OK) message("Uppfærsla", "Uppfærslan var ekki sett inn. Núverandi app virkar áfram; þú getur reynt aftur síðar.");
            return true;
        }
        return false;
    }
    public void close() {
        closed = true; cancelled = true;
        if (progress != null) { progress.dismiss(); progress = null; }
    }
}
