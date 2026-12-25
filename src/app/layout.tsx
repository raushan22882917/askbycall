import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import "./globals.css";

// One family for both scripts, so Hindi and English sit together naturally.
const anek = Anek_Devanagari({ subsets: ["latin", "devanagari"], axes: ["wdth"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  title: { default: "AskByCall: finish the calls you keep avoiding", template: "%s | AskByCall" },
  description: "AskByCall plans the phone call you keep avoiding and lets you practise it with an AI voice, in Hindi or English.",
  applicationName: "AskByCall",
  openGraph: { siteName: "AskByCall", title: "AskByCall: finish the calls you keep avoiding", type: "website" },
};

export const viewport: Viewport = { themeColor: "#f2f6fe" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
