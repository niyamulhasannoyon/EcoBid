import type { Metadata } from "next";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  PackageCheck,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import Link from "next/link";
import { CopyChecksumButton } from "@/components/download/copy-checksum-button";
import { GradientBlob } from "@/components/marketing/gradient-blob";
import { Brand } from "@/components/site/brand";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getLatestAppRelease } from "@/lib/app-release";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Download ReValue Android App — Latest APK Release",
  description:
    "Download the latest official ReValue Android APK for households and NID-verified recyclers in Bangladesh.",
};

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function formatReleaseDate(iso: string | null): string {
  if (!iso) return "Pending";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Pending";
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "medium",
    timeZone: "Asia/Dhaka",
  }).format(date);
}

export default async function DownloadPage() {
  const release = await getLatestAppRelease({ fresh: true });

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-ledger-canvas text-ledger-ink">
      <GradientBlob variant="hero" />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-ledger-border/80 bg-ledger-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label="Back to ReValue home"
              className="rounded-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              <Brand compact />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-ledger-secondary transition hover:bg-ledger-recessed hover:text-ledger-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Home</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-ledger-forest px-4 text-sm font-semibold text-ledger-forestInk shadow-ledger transition hover:bg-ledger-forestHover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-6 sm:pt-12 lg:px-8">
        {/* Main Release Hero Card */}
        <section className="rounded-3xl border border-ledger-border bg-ledger-surface p-6 shadow-elevated sm:p-8 lg:p-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-ledger-glassBorder bg-ledger-recessed/70 px-3.5 py-1.5 text-xs font-semibold text-ledger-accentInk">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  {release.available ? (
                    <>
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </>
                  ) : (
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
                  )}
                </span>
                <span>
                  {release.available
                    ? `Latest Official Release · ${release.tagName}`
                    : "Automated Release Pipeline Ready"}
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.03em] text-ledger-ink sm:text-4xl">
                ReValue for Android
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-ledger-secondary sm:text-base">
                {release.available
                  ? "Download the newest verified Android APK directly. This page always tracks and serves the latest release automatically."
                  : "The latest Android APK is being prepared by the release pipeline. Once published on GitHub Releases, it will appear here automatically."}
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                {release.available ? (
                  <a
                    href={release.directEndpointPath}
                    className="eco-btn-shimmer group inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-ledger-forest px-6 text-[15px] font-semibold text-ledger-forestInk shadow-soft transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:bg-ledger-forestHover hover:shadow-glow active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                  >
                    <Download size={18} aria-hidden="true" />
                    <span>Download Latest APK ({release.tagName})</span>
                    {release.sizeBytes ? (
                      <span className="rounded-lg bg-white/15 px-2 py-0.5 font-mono text-xs font-medium">
                        {formatBytes(release.sizeBytes)}
                      </span>
                    ) : null}
                  </a>
                ) : (
                  <a
                    href={release.allReleasesUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-ledger-forest px-6 text-[15px] font-semibold text-ledger-forestInk shadow-soft transition hover:bg-ledger-forestHover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                  >
                    <span>Check GitHub Releases</span>
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                )}

                <a
                  href={release.releasePageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-ledger-border bg-ledger-canvas px-5 text-sm font-semibold text-ledger-ink transition hover:bg-ledger-recessed active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ledger-ringFocus"
                >
                  <span>Release Notes</span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Right Quick Specs Card */}
            <div className="w-full shrink-0 rounded-2xl border border-ledger-border bg-ledger-canvas p-5 lg:w-72">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ledger-forest text-ledger-forestInk shadow-ledger">
                  <Smartphone size={20} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ledger-muted">
                    Android Package
                  </p>
                  <p className="font-mono text-sm font-bold text-ledger-ink">
                    {release.appId}
                  </p>
                </div>
              </div>

              <dl className="mt-5 space-y-3 border-t border-ledger-border pt-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ledger-secondary">Version</dt>
                  <dd className="font-mono font-semibold text-ledger-ink">
                    {release.available
                      ? `v${release.versionName}${release.versionCode ? ` (${release.versionCode})` : ""}`
                      : "Pending"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ledger-secondary">Size</dt>
                  <dd className="font-mono font-semibold text-ledger-ink">
                    {formatBytes(release.sizeBytes)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ledger-secondary">Released</dt>
                  <dd className="font-semibold text-ledger-ink">
                    {formatReleaseDate(release.publishedAt)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-ledger-secondary">Requirement</dt>
                  <dd className="font-semibold text-ledger-ink">
                    {release.minAndroidVersion}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Checksum / File Bar */}
          {release.available && (release.sha256 || release.fileName) ? (
            <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-ledger-border bg-ledger-recessed/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-ledger-ink">
                  <FileCheck2
                    size={15}
                    className="shrink-0 text-ledger-accentInk"
                    aria-hidden="true"
                  />
                  <span className="truncate">{release.fileName}</span>
                </div>
                {release.sha256 ? (
                  <p className="truncate font-mono text-[11px] text-ledger-muted">
                    SHA-256: {release.sha256}
                  </p>
                ) : null}
              </div>

              {release.sha256 ? (
                <CopyChecksumButton checksum={release.sha256} />
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Release Notes (if provided) */}
        {release.releaseNotes ? (
          <section className="mt-6 rounded-3xl border border-ledger-border bg-ledger-surface p-6 shadow-ledger">
            <div className="flex items-center gap-2 text-sm font-bold text-ledger-ink">
              <PackageCheck
                size={18}
                className="text-ledger-accentInk"
                aria-hidden="true"
              />
              <h2>What&apos;s in {release.tagName}</h2>
            </div>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ledger-secondary">
              {release.releaseNotes}
            </p>
            {release.commitSha ? (
              <p className="mt-3 font-mono text-xs text-ledger-muted">
                Commit: {release.commitSha.slice(0, 7)}
              </p>
            ) : null}
          </section>
        ) : null}

        {/* Installation Guide */}
        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-ledger-recessed font-mono text-xs font-bold text-ledger-accentInk">
              01
            </span>
            <h2 className="mt-3 text-base font-bold text-ledger-ink">
              Download the APK
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ledger-secondary">
              Tap the Download Latest APK button above. Direct link{" "}
              <code className="rounded bg-ledger-recessed px-1.5 py-0.5 font-mono text-[11px] text-ledger-ink">
                /api/download/apk
              </code>{" "}
              always resolves to the newest build.
            </p>
          </div>

          <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-ledger-recessed font-mono text-xs font-bold text-ledger-accentInk">
              02
            </span>
            <h2 className="mt-3 text-base font-bold text-ledger-ink">
              Allow APK install
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ledger-secondary">
              Open the downloaded file and approve{" "}
              <span className="font-semibold text-ledger-ink">
                Install unknown apps
              </span>{" "}
              for your browser or file manager if Android prompts you.
            </p>
          </div>

          <div className="rounded-3xl border border-ledger-border bg-ledger-surface p-5 shadow-ledger">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-ledger-recessed font-mono text-xs font-bold text-ledger-accentInk">
              03
            </span>
            <h2 className="mt-3 text-base font-bold text-ledger-ink">
              Sign in &amp; trade
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ledger-secondary">
              Launch ReValue to post scrap lots, compare BDT/kg bids, capture
              photos, and use GPS pickup navigation right from your phone.
            </p>
          </div>
        </section>

        {/* Web & Trust Strip */}
        <section className="mt-6 flex flex-col items-start justify-between gap-4 rounded-3xl border border-ledger-border bg-ledger-surface p-6 shadow-ledger sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ledger-recessed text-ledger-accentInk">
              <ShieldCheck size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-ledger-ink">
                Using iPhone or desktop?
              </h2>
              <p className="mt-0.5 text-xs text-ledger-secondary">
                ReValue works in any modern browser with live market rates, photo
                uploads, and OTP handovers.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/register"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-ledger-border bg-ledger-canvas px-4 text-xs font-semibold text-ledger-ink transition hover:bg-ledger-recessed"
            >
              <CheckCircle2
                size={15}
                className="text-ledger-accentInk"
                aria-hidden="true"
              />
              <span>Create Web Account</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
