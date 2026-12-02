import type { CapacitorConfig } from "@capacitor/cli";
import type { KeyboardResize, KeyboardStyle } from "@capacitor/keyboard";

const serverUrl = process.env.CAPACITOR_SERVER_URL?.trim();

const config: CapacitorConfig = {
  appId: "bd.ecobid.app",
  appName: "EcoBid",
  webDir: "capacitor-dist",
  backgroundColor: "#FFFFFF",
  android: {
    allowMixedContent: Boolean(serverUrl && serverUrl.startsWith("http://")),
    backgroundColor: "#FFFFFF",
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
      style: "LIGHT",
      backgroundColor: "#FFFFFF",
      overlaysWebView: false,
    },
    SplashScreen: {
      backgroundColor: "#FFFFFF",
      launchShowDuration: 1200,
      launchAutoHide: true,
      showSpinner: false,
    },
    Keyboard: {
      resize: "body" as KeyboardResize,
      style: "LIGHT" as KeyboardStyle,
      resizeOnFullScreen: true,
    },
  },
};

export default config;
