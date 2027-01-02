package is.thverhaus.glugginn;

/** Blocks requests to well known advertising and tracking hosts. */
final class AdBlock {
    private AdBlock() {}
    private static final String[] HOSTS = {
        "adnuntius.com", "doubleclick.net", "googlesyndication.com", "googleadservices.com", "googletagservices.com",
        "googletagmanager.com", "google-analytics.com", "adservice.google.com", "amazon-adsystem.com", "adnxs.com",
        "adform.net", "criteo.com", "criteo.net", "taboola.com", "outbrain.com", "rubiconproject.com", "pubmatic.com",
        "openx.net", "casalemedia.com", "smartadserver.com", "indexww.com", "3lift.com", "sharethrough.com",
        "connect.facebook.net", "hotjar.com", "chartbeat.com", "scorecardresearch.com", "quantserve.com",
        "moatads.com", "teads.tv", "bidswitch.net", "adsrvr.org", "id5-sync.com", "yieldmo.com", "media.net",
        "pub.network", "freestar.io", "sovrn.com", "lijit.com", "gumgum.com", "adsafeprotected.com",
    };
    static boolean blocked(String host) {
        if (host == null) return false;
        host = host.toLowerCase(java.util.Locale.US);
        for (String h : HOSTS) if (host.equals(h) || host.endsWith("." + h)) return true;
        return host.startsWith("ads.") || host.startsWith("adserver.");
    }
}
