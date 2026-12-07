package is.thverhaus.naeturljos;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Exposes only the verified APK, only for reading, with a temporary URI grant. */
public final class UpdateApkProvider extends ContentProvider {
    public static Uri uri(android.content.Context context) {
        return Uri.parse("content://" + context.getPackageName() + ".updates/latest.apk");
    }
    public static File file(android.content.Context context) {
        return new File(new File(context.getCacheDir(), "updates"), "latest.apk");
    }
    private void validate(Uri uri) {
        if (!uri(getContext()).equals(uri)) throw new IllegalArgumentException("Unknown update file");
    }
    public boolean onCreate() { return true; }
    public String getType(Uri uri) { validate(uri); return "application/vnd.android.package-archive"; }
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        validate(uri);
        if (!"r".equals(mode)) throw new FileNotFoundException("Read only");
        return ParcelFileDescriptor.open(file(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri uri, String[] projection, String selection, String[] args, String sort) {
        validate(uri);
        String[] columns = projection == null
                ? new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE} : projection;
        MatrixCursor cursor = new MatrixCursor(columns, 1);
        Object[] row = new Object[columns.length];
        for (int i = 0; i < columns.length; i++) {
            if (OpenableColumns.DISPLAY_NAME.equals(columns[i])) row[i] = "Naeturljos.apk";
            else if (OpenableColumns.SIZE.equals(columns[i])) row[i] = file(getContext()).length();
        }
        cursor.addRow(row);
        return cursor;
    }
    public Uri insert(Uri uri, ContentValues values) { throw new UnsupportedOperationException(); }
    public int update(Uri uri, ContentValues values, String where, String[] args) { throw new UnsupportedOperationException(); }
    public int delete(Uri uri, String where, String[] args) { throw new UnsupportedOperationException(); }
}
