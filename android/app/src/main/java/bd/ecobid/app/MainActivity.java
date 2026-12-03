package bd.ecobid.app;

import android.Manifest;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.PermissionRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.annotation.NonNull;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.util.Arrays;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private static final int AUDIO_PERMISSION_REQUEST_CODE = 1042;
    private PermissionRequest pendingAudioPermissionRequest;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        if (this.bridge != null && this.bridge.getWebView() != null) {
            WebView webView = this.bridge.getWebView();
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);

            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setRenderPriority(WebSettings.RenderPriority.HIGH);
            settings.setMediaPlaybackRequiresUserGesture(false);

            webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    if (request == null || request.getResources() == null) {
                        return;
                    }

                    boolean requestsAudio = Arrays.asList(request.getResources())
                        .contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);

                    if (!requestsAudio) {
                        super.onPermissionRequest(request);
                        return;
                    }

                    runOnUiThread(() -> {
                        if (!isTrustedOrigin(request.getOrigin(), webView.getUrl())) {
                            request.deny();
                            return;
                        }

                        if (
                            ContextCompat.checkSelfPermission(
                                MainActivity.this,
                                Manifest.permission.RECORD_AUDIO
                            ) == PackageManager.PERMISSION_GRANTED
                        ) {
                            request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                        } else {
                            if (pendingAudioPermissionRequest != null) {
                                pendingAudioPermissionRequest.deny();
                            }
                            pendingAudioPermissionRequest = request;
                            ActivityCompat.requestPermissions(
                                MainActivity.this,
                                new String[] { Manifest.permission.RECORD_AUDIO },
                                AUDIO_PERMISSION_REQUEST_CODE
                            );
                        }
                    });
                }
            });
        }
    }

    private boolean isTrustedOrigin(Uri origin, String currentWebViewUrl) {
        if (origin == null || origin.getHost() == null) {
            return false;
        }

        String host = origin.getHost().toLowerCase(Locale.US);
        String scheme = origin.getScheme() != null ? origin.getScheme().toLowerCase(Locale.US) : "";

        // Capacitor local WebView origin
        if (("https".equals(scheme) || "http".equals(scheme)) && "localhost".equals(host)) {
            return true;
        }

        if ("https".equals(scheme) && ("bd.ecobid.app".equals(host) || host.endsWith(".bd.ecobid.app"))) {
            return true;
        }

        if (matchesConfiguredOrigin(origin, currentWebViewUrl)) {
            return true;
        }

        if (this.bridge != null) {
            if (matchesConfiguredOrigin(origin, this.bridge.getServerUrl())) {
                return true;
            }
            if (matchesConfiguredOrigin(origin, this.bridge.getAppUrl())) {
                return true;
            }
        }

        return false;
    }

    private boolean matchesConfiguredOrigin(Uri origin, String configuredUrl) {
        if (configuredUrl == null || configuredUrl.trim().isEmpty()) {
            return false;
        }
        Uri parsed = Uri.parse(configuredUrl.trim());
        if (parsed.getScheme() == null || parsed.getHost() == null) {
            return false;
        }
        boolean sameScheme = parsed.getScheme().equalsIgnoreCase(origin.getScheme());
        boolean sameHost = parsed.getHost().equalsIgnoreCase(origin.getHost());
        boolean samePort = parsed.getPort() == origin.getPort();
        return sameScheme && sameHost && samePort;
    }

    @Override
    public void onRequestPermissionsResult(
        int requestCode,
        @NonNull String[] permissions,
        @NonNull int[] grantResults
    ) {
        if (requestCode == AUDIO_PERMISSION_REQUEST_CODE && pendingAudioPermissionRequest != null) {
            PermissionRequest request = pendingAudioPermissionRequest;
            pendingAudioPermissionRequest = null;

            boolean granted = grantResults.length > 0
                && grantResults[0] == PackageManager.PERMISSION_GRANTED;

            runOnUiThread(() -> {
                if (granted) {
                    request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                } else {
                    request.deny();
                }
            });
            return;
        }

        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
    }
}
