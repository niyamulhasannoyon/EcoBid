import type { Metadata } from "next";
import { FirebaseAnalytics } from "@/components/analytics/firebase-analytics";
import { AuthProvider } from "@/components/auth/auth-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "EcoBid — Better value for every recyclable",
  description:
    "Connect with verified local recyclers, compare fair BDT/kg offers, and get recyclable waste picked up in your neighborhood.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <FirebaseAnalytics />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
