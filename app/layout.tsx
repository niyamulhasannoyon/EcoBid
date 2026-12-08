import type { Metadata, Viewport } from "next";
import {
  Hind_Siliguri,
  IBM_Plex_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { FirebaseAnalytics } from "@/components/analytics/firebase-analytics";
import { AuthProvider } from "@/components/auth/auth-provider";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { NativePushBridge } from "@/components/native/native-push-bridge";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hind-siliguri",
  display: "swap",
});

export const metadata: Metadata = {
  applicationName: "ReValue",
  title: "ReValue — Recycle · Collect · Earn",
  description:
    "Hyperlocal BDT/kg recyclable waste marketplace for households and verified collectors with local hubs and green rewards in Bangladesh.",
  openGraph: {
    type: "website",
    siteName: "ReValue",
    title: "ReValue — Recycle · Collect · Earn",
    description:
      "Hyperlocal BDT/kg recyclable waste marketplace for households and verified collectors with local hubs and green rewards in Bangladesh.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ReValue — Recycle · Collect · Earn",
    description:
      "Hyperlocal BDT/kg recyclable waste marketplace for households and verified collectors with local hubs and green rewards in Bangladesh.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#F6F4EE",
};

const themeBootScript = `
(function(){
  try {
    var t = localStorage.getItem('ecobid_theme');
    var meta = document.querySelector('meta[name="color-scheme"]');
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (t === 'dark') {
      document.documentElement.dataset.theme = 'dark';
      if (meta) meta.setAttribute('content', 'dark');
      if (themeMeta) themeMeta.setAttribute('content', '#0E1210');
    } else {
      if (meta) meta.setAttribute('content', 'light');
    }
    var l = localStorage.getItem('revalue_lang');
    var lang = l === 'bn' ? 'bn' : 'en';
    document.documentElement.lang = lang;
    document.documentElement.dataset.lang = lang;
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-lang="en" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light" />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body
        className={`${plusJakarta.variable} ${ibmPlexMono.variable} ${hindSiliguri.variable} min-h-[100dvh] bg-ledger-canvas text-ledger-ink`}
      >
        <ThemeProvider>
          <LanguageProvider>
            <ToastProvider>
              <AuthProvider>
                <FirebaseAnalytics />
                <NativePushBridge />
                {children}
              </AuthProvider>
            </ToastProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
