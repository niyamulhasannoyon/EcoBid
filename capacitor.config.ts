import type { CapacitorConfig } from "@capacitor/cli";
import type { KeyboardResize, KeyboardStyle } from "@capacitor/keyboard";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: "bd.ecobid.app",
  appName: "EcoBid",
  webDir: "capacitor-dist",
  backgroundColor: "#09090B",
  android: {
    allowMixedContent: Boolean(serverUrl && serverUrl.startsWith("http://")),
    backgroundColor: "#09090B",
  },
  server: {
    androidScheme: "https",
    ...(serverUrl
      ? {
          url: serverUrl,
          cleartext: serverUrl.startsWith("http://"),
        }
      : {}),
  },
  plugins: {
    StatusBar: {
      style: "DARK",
      backgroundColor: "#09090B",
      overlaysWebView: false,
    },
    SplashScreen: {
      backgroundColor: "#09090B",
      launchShowDuration: 1200,
      launchAutoHide: true,
      showSpinner: false,
    },
    Keyboard: {
      resize: "body" as KeyboardResize,
      style: "DARK" as KeyboardStyle,
      resizeOnFullScreen: true,
    },
  },
};

export default config;
