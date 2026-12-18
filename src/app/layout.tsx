import type { Metadata, Viewport } from "next";
import { Cairo, Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import { AudioProvider } from "@/context/AudioContext";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Midnight 2027 ✨",
  description: "A private New Year 2027 surprise crafted with midnight velvet & champagne gold.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#070914",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${jakarta.variable} ${cairo.variable} dark`}
    >
      <body className="min-h-dvh antialiased selection:bg-[#f5d08a]/30 selection:text-[#fff5de]">
        <AudioProvider>{children}</AudioProvider>
      </body>
    </html>
  );
}
