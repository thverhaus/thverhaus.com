package is.thverhaus.naeturljos;

import java.net.URI;
import java.security.MessageDigest;

/** Rules shared by metadata, redirects and downloaded update verification. */
public final class UpdatePolicy {
    public static final String ORIGIN = "https://thverhaus.com";
    public static final long MAX_APK_BYTES = 32L * 1024 * 1024;
    private UpdatePolicy() {}

    public static URI trustedUrl(String value, boolean apk) throws Exception {
        URI uri = new URI(value);
        URI origin = new URI(ORIGIN);
        String path = uri.getRawPath();
        if (!"https".equals(uri.getScheme()) || !origin.getHost().equals(uri.getHost())
                || uri.getPort() != -1 || uri.getRawUserInfo() != null
                || uri.getRawFragment() != null || path == null
                || !uri.normalize().equals(uri)
                || (apk && !path.matches("/naeturljos/releases/[A-Za-z0-9._-]+\\.apk"))
                || (!apk && !"/naeturljos/latest.json".equals(path))) {
            throw new IllegalArgumentException("Untrusted update address");
        }
        return uri;
    }

    public static void validate(int version, int minSdk, long size, String sha, String url) throws Exception {
        if (version < 1 || minSdk < 23 || size < 1 || size > MAX_APK_BYTES
                || sha == null || !sha.matches("[a-fA-F0-9]{64}")) {
            throw new IllegalArgumentException("Invalid update metadata");
        }
        trustedUrl(url, true);
    }

    public static String hex(byte[] bytes) {
        StringBuilder value = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) value.append(String.format(java.util.Locale.US, "%02x", b & 255));
        return value.toString();
    }

    public static boolean digestMatches(String expected, byte[] digest) {
        return expected != null && MessageDigest.isEqual(
                expected.toLowerCase(java.util.Locale.US).getBytes(java.nio.charset.StandardCharsets.US_ASCII),
                hex(digest).getBytes(java.nio.charset.StandardCharsets.US_ASCII));
    }
}
