package bd.ecobid.app;

import android.app.ActivityManager;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.view.View;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }

        WebViewPerformancePolicy.ResolvedSettings policy = WebViewPerformancePolicy.resolve(
                isDebugBuild(),
                isNetworkAvailable(),
                isLowRamDevice());

        WebView.setWebContentsDebuggingEnabled(policy.enableWebDebugging);

        WebView webView = this.bridge.getWebView();
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setDomStorageEnabled(policy.domStorageEnabled);
        settings.setLoadsImagesAutomatically(policy.loadsImagesAutomatically);
        settings.setCacheMode(policy.cacheMode);
        settings.setOffscreenPreRaster(policy.enableOffscreenPreRaster);
        settings.setSupportZoom(policy.supportZoom);
        settings.setBuiltInZoomControls(policy.builtInZoomControls);
        settings.setAllowFileAccess(policy.allowFileAccess);
        settings.setAllowContentAccess(policy.allowContentAccess);
        settings.setMediaPlaybackRequiresUserGesture(false);
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);

        if (this.bridge == null || this.bridge.getWebView() == null) {
            return;
        }

        if (WebViewPerformancePolicy.shouldClearRamCacheOnTrim(level)) {
            this.bridge.getWebView().clearCache(false);
        }
    }

    private boolean isDebugBuild() {
        ApplicationInfo appInfo = getApplicationInfo();
        return appInfo != null && (appInfo.flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    private boolean isNetworkAvailable() {
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return true;
            }
            Network activeNetwork = cm.getActiveNetwork();
            if (activeNetwork == null) {
                return false;
            }
            NetworkCapabilities capabilities = cm.getNetworkCapabilities(activeNetwork);
            if (capabilities == null) {
                return false;
            }
            return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (RuntimeException ignored) {
            // Fall back to LOAD_DEFAULT so the live server never gets stuck serving stale cache.
            return true;
        }
    }

    private boolean isLowRamDevice() {
        try {
            ActivityManager am = (ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
            return am != null && am.isLowRamDevice();
        } catch (RuntimeException ignored) {
            return false;
        }
    }
}
