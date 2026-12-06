export interface ApkReleaseSummary {
  available: boolean;
  versionName: string;
  tagName: string;
  fileName: string;
  directEndpointPath: string;
  sizeBytes: number | null;
  minAndroidVersion: string;
}

export const DEFAULT_APK_DOWNLOAD_PATH = "/api/download/apk";

export function formatApkBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export function toApkReleaseSummary(release: {
  available: boolean;
  versionName: string;
  tagName: string;
  fileName: string;
  directEndpointPath: string;
  sizeBytes: number | null;
  minAndroidVersion: string;
}): ApkReleaseSummary {
  return {
    available: release.available,
    versionName: release.versionName,
    tagName: release.tagName,
    fileName: release.fileName,
    directEndpointPath: release.directEndpointPath,
    sizeBytes: release.sizeBytes,
    minAndroidVersion: release.minAndroidVersion,
  };
}
