"use client";

import { App } from "@capacitor/app";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { Keyboard, KeyboardStyle } from "@capacitor/keyboard";
import { Preferences } from "@capacitor/preferences";
import { SplashScreen } from "@capacitor/splash-screen";
import { StatusBar, Style } from "@capacitor/status-bar";

const TOKEN_STORAGE_KEY = "ecobid_auth_token";

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initNativeShell(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: "#09090B" });
  } catch {
    // Ignore on unsupported platforms
  }

  try {
    await Keyboard.setStyle({ style: KeyboardStyle.Dark });
  } catch {
    // Ignore on unsupported platforms
  }

  try {
    await SplashScreen.hide();
  } catch {
    // Ignore if already hidden
  }
}

export async function saveAuthToken(token: string | null): Promise<void> {
  try {
    if (!token) {
      await clearAuthToken();
      return;
    }
    if (Capacitor.isNativePlatform()) {
      await Preferences.set({ key: TOKEN_STORAGE_KEY, value: token });
    }
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage failures
  }
}

export async function getAuthToken(): Promise<string | null> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { value } = await Preferences.get({ key: TOKEN_STORAGE_KEY });
      if (value) return value;
    }
    if (typeof window !== "undefined") {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    return null;
  }
  return null;
}

export async function clearAuthToken(): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Preferences.remove({ key: TOKEN_STORAGE_KEY });
    }
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore cleanup errors
  }
}

export async function triggerHaptic(
  type: "light" | "medium" | "heavy" | "success" | "warning" | "error" = "light",
): Promise<void> {
  try {
    if (Capacitor.isNativePlatform()) {
      if (type === "success") {
        await Haptics.notification({ type: NotificationType.Success });
      } else if (type === "warning") {
        await Haptics.notification({ type: NotificationType.Warning });
      } else if (type === "error") {
        await Haptics.notification({ type: NotificationType.Error });
      } else if (type === "heavy") {
        await Haptics.impact({ style: ImpactStyle.Heavy });
      } else if (type === "medium") {
        await Haptics.impact({ style: ImpactStyle.Medium });
      } else {
        await Haptics.impact({ style: ImpactStyle.Light });
      }
      return;
    }

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      const duration = type === "success" || type === "heavy" ? 28 : 14;
      navigator.vibrate(duration);
    }
  } catch {
    // Haptics are best-effort
  }
}

export function registerBackButtonListener(
  onBack: (canGoBack: boolean) => boolean | void,
): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    return () => {};
  }

  let removed = false;
  const handlePromise = App.addListener("backButton", ({ canGoBack }) => {
    const handled = onBack(canGoBack);
    if (handled) return;
    if (canGoBack && typeof window !== "undefined") {
      window.history.back();
    } else {
      void App.exitApp();
    }
  });

  return () => {
    if (removed) return;
    removed = true;
    void handlePromise
      .then((handle) => handle.remove())
      .catch(() => {});
  };
}

export async function getCurrentLocation(): Promise<GeoCoordinates> {
  if (Capacitor.isNativePlatform()) {
    const permissions = await Geolocation.requestPermissions();
    if (
      permissions.location !== "granted" &&
      permissions.coarseLocation !== "granted"
    ) {
      throw new Error("Location permission was denied.");
    }
    const position = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 12000,
    });
    return {
      lat: Math.round(position.coords.latitude * 100000) / 100000,
      lng: Math.round(position.coords.longitude * 100000) / 100000,
    };
  }

  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    throw new Error("Geolocation is not supported on this device.");
  }

  return new Promise<GeoCoordinates>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          lat: Math.round(position.coords.latitude * 100000) / 100000,
          lng: Math.round(position.coords.longitude * 100000) / 100000,
        });
      },
      (err) => {
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location permission denied. Enter your area manually."
              : "Unable to read GPS location right now.",
          ),
        );
      },
      { enableHighAccuracy: true, timeout: 12000 },
    );
  });
}

export async function compressImageDataUrl(
  dataUrl: string,
  maxDim = 960,
  quality = 0.72,
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Invalid image data."));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

export async function compressImageFile(
  file: File,
  maxDim = 960,
  quality = 0.72,
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Select a valid image file (JPG, PNG, or WebP).");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  return compressImageDataUrl(dataUrl, maxDim, quality);
}

/**
 * Captures or selects a photo via Capacitor Camera on native Android,
 * or opens a file picker fallback on web browsers.
 */
export async function captureCompressedPhoto(
  mode: "camera" | "gallery" | "prompt" = "prompt",
  maxDim = 960,
  quality = 0.72,
): Promise<string | null> {
  if (Capacitor.isNativePlatform()) {
    const permissions = await Camera.requestPermissions({
      permissions: ["camera", "photos"],
    });
    if (
      mode === "camera" &&
      permissions.camera !== "granted" &&
      permissions.camera !== "limited"
    ) {
      throw new Error("Camera permission was denied.");
    }
    if (
      mode === "gallery" &&
      permissions.photos !== "granted" &&
      permissions.photos !== "limited"
    ) {
      throw new Error("Photo library permission was denied.");
    }

    const source =
      mode === "camera"
        ? CameraSource.Camera
        : mode === "gallery"
          ? CameraSource.Photos
          : CameraSource.Prompt;

    try {
      const photo = await Camera.getPhoto({
        quality: Math.round(quality * 100),
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source,
        width: maxDim,
        height: maxDim,
        correctOrientation: true,
      });

      if (!photo.dataUrl) return null;
      return compressImageDataUrl(photo.dataUrl, maxDim, quality);
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : "";
      if (message.includes("cancel") || message.includes("user cancelled")) {
        return null;
      }
      throw error instanceof Error
        ? error
        : new Error("Unable to capture photo.");
    }
  }

  if (typeof document === "undefined") {
    throw new Error("Photo selection is unavailable.");
  }

  return new Promise<string | null>((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp,image/*";
    if (mode === "camera") {
      input.setAttribute("capture", "environment");
    }

    let settled = false;
    input.onchange = async () => {
      settled = true;
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      try {
        const compressed = await compressImageFile(file, maxDim, quality);
        resolve(compressed);
      } catch (err) {
        reject(err);
      }
    };

    const onFocus = () => {
      setTimeout(() => {
        if (!settled) {
          resolve(null);
        }
        window.removeEventListener("focus", onFocus);
      }, 400);
    };
    window.addEventListener("focus", onFocus);
    input.click();
  });
}
