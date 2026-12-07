package bd.ecobid.app;

import android.content.ComponentCallbacks2;
import android.webkit.WebSettings;

/**
 * Pure, Context-free policy for resolving safe Android WebView performance,
 * caching, security, and memory-trim settings.
 */
public final class WebViewPerformancePolicy {

    private WebViewPerformancePolicy() {
    }

    /**
     * Immutable resolved WebView configuration derived from runtime device and build flags.
     */
    public static final class ResolvedSettings {
        public final int cacheMode;
        public final boolean enableOffscreenPreRaster;
        public final boolean enableWebDebugging;
        public final boolean shouldClearRamCacheOnTrim;
        public final boolean domStorageEnabled;
        public final boolean loadsImagesAutomatically;
        public final boolean supportZoom;
        public final boolean builtInZoomControls;
        public final boolean allowFileAccess;
        public final boolean allowContentAccess;

        private ResolvedSettings(
                int cacheMode,
                boolean enableOffscreenPreRaster,
                boolean enableWebDebugging,
                boolean shouldClearRamCacheOnTrim,
                boolean domStorageEnabled,
                boolean loadsImagesAutomatically,
                boolean supportZoom,
                boolean builtInZoomControls,
                boolean allowFileAccess,
                boolean allowContentAccess) {
            this.cacheMode = cacheMode;
            this.enableOffscreenPreRaster = enableOffscreenPreRaster;
            this.enableWebDebugging = enableWebDebugging;
            this.shouldClearRamCacheOnTrim = shouldClearRamCacheOnTrim;
            this.domStorageEnabled = domStorageEnabled;
            this.loadsImagesAutomatically = loadsImagesAutomatically;
            this.supportZoom = supportZoom;
            this.builtInZoomControls = builtInZoomControls;
            this.allowFileAccess = allowFileAccess;
            this.allowContentAccess = allowContentAccess;
        }

        @Override
        public String toString() {
            String cacheModeName = cacheMode == WebSettings.LOAD_DEFAULT
                    ? "LOAD_DEFAULT"
                    : (cacheMode == WebSettings.LOAD_CACHE_ELSE_NETWORK
                            ? "LOAD_CACHE_ELSE_NETWORK"
                            : String.valueOf(cacheMode));
            return "{ cacheMode: " + cacheModeName
                    + ", enableOffscreenPreRaster: " + enableOffscreenPreRaster
                    + ", enableWebDebugging: " + enableWebDebugging
                    + ", shouldClearRamCacheOnTrim: " + shouldClearRamCacheOnTrim
                    + ", domStorageEnabled: " + domStorageEnabled
                    + ", loadsImagesAutomatically: " + loadsImagesAutomatically
                    + ", supportZoom: " + supportZoom
                    + ", builtInZoomControls: " + builtInZoomControls
                    + ", allowFileAccess: " + allowFileAccess
                    + ", allowContentAccess: " + allowContentAccess
                    + " }";
        }
    }

    /**
     * Resolves WebView settings from explicit build, connectivity, and RAM flags.
     */
    public static ResolvedSettings resolve(
            boolean isDebugBuild,
            boolean isNetworkAvailable,
            boolean isLowRamDevice) {
        int cacheMode = isNetworkAvailable
                ? WebSettings.LOAD_DEFAULT
                : WebSettings.LOAD_CACHE_ELSE_NETWORK;
        boolean enableOffscreenPreRaster = !isLowRamDevice;

        return new ResolvedSettings(
                cacheMode,
                enableOffscreenPreRaster,
                isDebugBuild,
                true,
                true,
                true,
                false,
                false,
                false,
                false);
    }

    /**
     * Returns true only under genuine memory pressure, excluding TRIM_MEMORY_UI_HIDDEN (20)
     * and TRIM_MEMORY_BACKGROUND (40) so normal app switches or camera launches do not wipe RAM cache.
     */
    public static boolean shouldClearRamCacheOnTrim(int level) {
        return level == ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL
                || level >= ComponentCallbacks2.TRIM_MEMORY_MODERATE;
    }
}
