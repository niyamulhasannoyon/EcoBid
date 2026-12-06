"use client";

import {
  CheckCircle2,
  ChevronRight,
  Download,
  ExternalLink,
  FileCheck2,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/components/i18n/language-provider";
import { BrandMark } from "@/components/site/brand";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_APK_DOWNLOAD_PATH,
  formatApkBytes,
  type ApkReleaseSummary,
} from "@/lib/app-release-shared";
import { triggerHaptic } from "@/lib/native";

interface ApkInstallSheetProps {
  open: boolean;
  onClose: () => void;
  fileName: string;
  versionTag: string | null;
  sizeLabel: string | null;
  minAndroidVersion: string;
  downloadHref: string;
}

export function ApkInstallSheet({
  open,
  onClose,
  fileName,
  versionTag,
  sizeLabel,
  minAndroidVersion,
  downloadHref,
}: ApkInstallSheetProps) {
  const { lang, t } = useLanguage();

  const steps = [
    t.download.installStep1,
    t.download.installStep2,
    t.download.installStep3,
  ];

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t.download.sheetTitle}
      subtitle={t.download.sheetSubtitle}
      footer={
        <div className="flex items-center gap-2">
          <a
            href={downloadHref}
            download={fileName}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void triggerHaptic("light")}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98]"
          >
            <Download size={14} aria-hidden="true" />
            <span>{t.download.sheetRetry}</span>
          </a>
          <Button onClick={onClose} size="small" className="min-h-[44px] flex-1 rounded-xl">
            {t.common.done}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-2xl border border-ledger-glassBorder bg-ledger-recessed/70 p-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ledger-forest text-ledger-forestInk shadow-ledger">
            <FileCheck2 size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate font-mono text-xs font-bold text-ledger-ink">
                {fileName}
              </p>
              {versionTag ? (
                <span className="rounded-full bg-ledger-forest/15 px-2 py-0.5 font-mono text-[10px] font-bold text-ledger-accentInk">
                  {versionTag}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 font-mono text-[11px] text-ledger-secondary">
              {[sizeLabel, minAndroidVersion].filter(Boolean).join(" · ")}
            </p>
          </div>
          <CheckCircle2
            size={18}
            aria-hidden="true"
            className="shrink-0 text-ledger-accentInk"
          />
        </div>

        <div>
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ledger-secondary">
            {t.download.installStepsTitle}
          </p>
          <ol className="space-y-2.5">
            {steps.map((stepText, idx) => (
              <li
                key={idx}
                className="flex items-start gap-3 rounded-2xl border border-ledger-border bg-ledger-canvas p-3"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-ledger-recessed font-mono text-[11px] font-bold text-ledger-accentInk">
                  0{idx + 1}
                </span>
                <p className="text-xs leading-relaxed text-ledger-secondary">
                  {stepText}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <Link
          href="/download"
          onClick={() => {
            void triggerHaptic("light");
            onClose();
          }}
          className="flex min-h-[42px] items-center justify-between rounded-2xl border border-ledger-border bg-ledger-surface px-3.5 text-xs font-semibold text-ledger-accentInk transition hover:bg-ledger-recessed active:scale-[0.99]"
        >
          <span className="inline-flex items-center gap-2">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>{t.download.sheetFullSpecs}</span>
          </span>
          <ExternalLink size={14} aria-hidden="true" />
        </Link>

        <p className="text-center text-[11px] text-ledger-muted">
          {lang === "bn"
            ? "ডাউনলোড হয়ে গেলে নোটিফিকেশন বার বা Downloads ফোল্ডার থেকে ইনস্টল করুন।"
            : "Once finished, tap the file in your notification shade or Downloads folder."}
        </p>
      </div>
    </BottomSheet>
  );
}

interface ApkDownloadCardProps {
  release?: ApkReleaseSummary | null;
  variant?: "hero" | "compact";
  className?: string;
}

export function ApkDownloadCard({
  release,
  variant = "hero",
  className = "",
}: ApkDownloadCardProps) {
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [sheetOpen, setSheetOpen] = useState(false);

  const isAvailable = release ? release.available : true;
  const downloadPath = release?.directEndpointPath || DEFAULT_APK_DOWNLOAD_PATH;
  const fileName = release?.fileName || "EcoBid-latest.apk";
  const versionTag = release?.available ? release.tagName : null;
  const sizeLabel =
    release?.available && release.sizeBytes
      ? formatApkBytes(release.sizeBytes)
      : null;
  const minAndroidVersion = release?.minAndroidVersion || "Android 8.0+";
  const compactAndroidLabel = minAndroidVersion.replace(/\s*\(API\s+\d+\)/i, "");

  const handleDownloadTap = () => {
    void triggerHaptic("medium");
    showToast({
      title: t.download.toastStarted,
      description: t.download.toastStartedDesc,
      tone: "success",
    });
    setSheetOpen(true);
  };

  const isCompact = variant === "compact";

  return (
    <>
      <section
        aria-label={isCompact ? t.download.profileCardTitle : t.download.mobileCardTitle}
        className={
          isCompact
            ? `rounded-3xl border border-ledger-border bg-ledger-surface p-4 shadow-ledger ${className}`
            : `w-full max-w-[360px] rounded-3xl border border-ledger-glassBorder bg-ledger-surface/95 p-4 text-left shadow-soft backdrop-blur-sm ${className}`
        }
      >
        <div className="flex items-start gap-3">
          {isCompact ? (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-ledger-glassBorder bg-ledger-forest/10 text-ledger-accentInk">
              <Smartphone size={19} aria-hidden="true" />
            </span>
          ) : (
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-ledger-border bg-ledger-recessed/70 shadow-ledger">
              <BrandMark size={26} />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-ledger-surface bg-emerald-500"
              />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {isCompact ? (
                <h3 className="text-sm font-bold tracking-tight text-ledger-ink">
                  {t.download.profileCardTitle}
                </h3>
              ) : (
                <p className="text-[13px] font-bold tracking-tight text-ledger-ink">
                  {t.download.mobileCardTitle}
                </p>
              )}
              {versionTag ? (
                <span className="inline-flex items-center rounded-full border border-ledger-glassBorder bg-ledger-forest/10 px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums text-ledger-accentInk">
                  {versionTag}
                </span>
              ) : null}
              {isCompact && sizeLabel ? (
                <span className="font-mono text-[10px] font-medium text-ledger-muted">
                  {sizeLabel}
                </span>
              ) : null}
            </div>

            <p
              className={
                isCompact
                  ? "mt-0.5 text-xs leading-relaxed text-ledger-secondary"
                  : "mt-0.5 text-[11px] leading-snug text-ledger-secondary"
              }
            >
              {isCompact
                ? t.download.profileCardSubtitle
                : t.download.mobileCardSubtitle}
            </p>

            {!isCompact ? (
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[10px] font-medium text-ledger-muted">
                <span>{t.download.mobileCardMeta}</span>
                {sizeLabel ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{sizeLabel}</span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>{compactAndroidLabel}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-3.5 flex items-center gap-2">
          {isAvailable ? (
            <a
              href={downloadPath}
              download={fileName}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleDownloadTap}
              className="eco-btn-shimmer inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ledger-forest px-3.5 text-xs font-semibold text-ledger-forestInk shadow-sm transition hover:bg-ledger-forestHover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              <Download size={14} aria-hidden="true" className="shrink-0" />
              <span>{t.download.downloadNow}</span>
            </a>
          ) : (
            <Link
              href="/download"
              onClick={() => void triggerHaptic("light")}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-ledger-forest px-3.5 text-xs font-semibold text-ledger-forestInk shadow-sm transition hover:bg-ledger-forestHover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              <Download size={14} aria-hidden="true" className="shrink-0" />
              <span>{t.nav.downloadApk}</span>
            </Link>
          )}

          <Link
            href="/download"
            onClick={() => void triggerHaptic("light")}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1 rounded-xl border border-ledger-border bg-ledger-canvas px-3 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
          >
            <span>{t.download.installGuideBtn}</span>
            <ChevronRight size={14} aria-hidden="true" className="text-ledger-muted" />
          </Link>
        </div>
      </section>

      <ApkInstallSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        fileName={fileName}
        versionTag={versionTag}
        sizeLabel={sizeLabel}
        minAndroidVersion={minAndroidVersion}
        downloadHref={downloadPath}
      />
    </>
  );
}
