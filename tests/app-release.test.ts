import { describe, expect, it } from "vitest";
import {
  DEFAULT_APK_DOWNLOAD_PATH,
  formatApkBytes,
  toApkReleaseSummary,
} from "@/lib/app-release-shared";

describe("app-release-shared helpers", () => {
  it("formats APK sizes cleanly in MB with fallback", () => {
    expect(formatApkBytes(null)).toBe("—");
    expect(formatApkBytes(undefined)).toBe("—");
    expect(formatApkBytes(0)).toBe("—");
    expect(formatApkBytes(-500)).toBe("—");
    expect(formatApkBytes(4_706_494)).toBe("4.5 MB");
    expect(formatApkBytes(12 * 1024 * 1024)).toBe("12.0 MB");
  });

  it("maps full release info to a client-safe summary without leaking server fields", () => {
    const summary = toApkReleaseSummary({
      available: true,
      versionName: "1.2.39",
      tagName: "v1.2.39",
      fileName: "EcoBid-v1.2.39.apk",
      directEndpointPath: DEFAULT_APK_DOWNLOAD_PATH,
      sizeBytes: 4_706_494,
      minAndroidVersion: "Android 8.0+ (API 26)",
    });

    expect(summary).toEqual({
      available: true,
      versionName: "1.2.39",
      tagName: "v1.2.39",
      fileName: "EcoBid-v1.2.39.apk",
      directEndpointPath: "/api/download/apk",
      sizeBytes: 4_706_494,
      minAndroidVersion: "Android 8.0+ (API 26)",
    });
  });
});
