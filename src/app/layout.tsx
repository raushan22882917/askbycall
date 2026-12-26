import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import "./globals.css";

// One family for both scripts, so Hindi and English sit together naturally.
const anek = Anek_Devanagari({ subsets: ["latin", "devanagari"], axes: ["wdth"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://askbycall.autobot360.com"), // For the picture that is shown with a shared link.
  title: { default: "AskByCall: finish the calls you keep avoiding", template: "%s | AskByCall" },
  description: "Tell AskByCall the phone call you keep avoiding. An AI does the talking in 11 languages and writes you a report. Try it without an account.",
  applicationName: "AskByCall",
  openGraph: { siteName: "AskByCall", title: "AskByCall: finish the calls you keep avoiding", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f2f6fe" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
