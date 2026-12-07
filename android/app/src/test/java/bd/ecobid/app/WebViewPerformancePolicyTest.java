package bd.ecobid.app;

import android.content.ComponentCallbacks2;
import android.webkit.WebSettings;
import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class WebViewPerformancePolicyTest {

    @Test
    public void resolve_releaseOnlineNormalRam_enablesPreRasterAndDisablesDebugging() {
        WebViewPerformancePolicy.ResolvedSettings settings =
                WebViewPerformancePolicy.resolve(false, true, false);

        assertEquals(WebSettings.LOAD_DEFAULT, settings.cacheMode);
        assertTrue(settings.enableOffscreenPreRaster);
        assertFalse(settings.enableWebDebugging);
        assertTrue(settings.shouldClearRamCacheOnTrim);
        assertSafeCommonFlags(settings);
    }

    @Test
    public void resolve_releaseOfflineLowRam_usesCacheElseNetworkAndDisablesPreRaster() {
        WebViewPerformancePolicy.ResolvedSettings settings =
                WebViewPerformancePolicy.resolve(false, false, true);

        assertEquals(WebSettings.LOAD_CACHE_ELSE_NETWORK, settings.cacheMode);
        assertFalse(settings.enableOffscreenPreRaster);
        assertFalse(settings.enableWebDebugging);
        assertTrue(settings.shouldClearRamCacheOnTrim);
        assertSafeCommonFlags(settings);
    }

    @Test
    public void resolve_debugOnlineNormalRam_enablesWebDebugging() {
        WebViewPerformancePolicy.ResolvedSettings settings =
                WebViewPerformancePolicy.resolve(true, true, false);

        assertEquals(WebSettings.LOAD_DEFAULT, settings.cacheMode);
        assertTrue(settings.enableOffscreenPreRaster);
        assertTrue(settings.enableWebDebugging);
        assertTrue(settings.shouldClearRamCacheOnTrim);
        assertSafeCommonFlags(settings);
    }

    @Test
    public void resolve_debugOfflineLowRam_enablesDebuggingAndOfflineCacheWithoutPreRaster() {
        WebViewPerformancePolicy.ResolvedSettings settings =
                WebViewPerformancePolicy.resolve(true, false, true);

        assertEquals(WebSettings.LOAD_CACHE_ELSE_NETWORK, settings.cacheMode);
        assertFalse(settings.enableOffscreenPreRaster);
        assertTrue(settings.enableWebDebugging);
        assertTrue(settings.shouldClearRamCacheOnTrim);
        assertSafeCommonFlags(settings);
    }

    @Test
    public void shouldClearRamCacheOnTrim_excludesUiHiddenAndLightLevels() {
        assertFalse(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_RUNNING_MODERATE));
        assertFalse(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW));
        assertFalse(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_UI_HIDDEN));
        assertFalse(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_BACKGROUND));
    }

    @Test
    public void shouldClearRamCacheOnTrim_triggersOnlyUnderRealMemoryPressure() {
        assertTrue(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_RUNNING_CRITICAL));
        assertTrue(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_MODERATE));
        assertTrue(WebViewPerformancePolicy.shouldClearRamCacheOnTrim(
                ComponentCallbacks2.TRIM_MEMORY_COMPLETE));
    }

    @Test
    public void toString_formatsReadablePolicySummary() {
        String releaseOnline = WebViewPerformancePolicy.resolve(false, true, false).toString();
        String lowRamOffline = WebViewPerformancePolicy.resolve(false, false, true).toString();

        assertTrue(releaseOnline.contains("cacheMode: LOAD_DEFAULT"));
        assertTrue(releaseOnline.contains("enableOffscreenPreRaster: true"));
        assertTrue(releaseOnline.contains("enableWebDebugging: false"));

        assertTrue(lowRamOffline.contains("cacheMode: LOAD_CACHE_ELSE_NETWORK"));
        assertTrue(lowRamOffline.contains("enableOffscreenPreRaster: false"));
        assertTrue(lowRamOffline.contains("enableWebDebugging: false"));
    }

    private static void assertSafeCommonFlags(WebViewPerformancePolicy.ResolvedSettings settings) {
        assertTrue(settings.domStorageEnabled);
        assertTrue(settings.loadsImagesAutomatically);
        assertFalse(settings.supportZoom);
        assertFalse(settings.builtInZoomControls);
        assertFalse(settings.allowFileAccess);
        assertFalse(settings.allowContentAccess);
    }
}
