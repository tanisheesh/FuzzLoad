import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800", "900"],
  variable: "--font-barlow-condensed",
});
const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-sans",
});
const plexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex-mono",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#080808",
  colorScheme: "dark",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FuzzLoad: Adaptive Load Balancing with ANFIS and GP",
    template: "%s | FuzzLoad",
  },
  description:
    "Adaptive Web Server Load Balancing Using Genetic Programming and 5-Layer Takagi-Sugeno Neuro-Fuzzy (ANFIS) Control. Lock-free Go Reverse Proxy + Real-Time Chaos Engineering Console.",
  applicationName: "FuzzLoad",
  authors: [{ name: "Tanish Poddar", url: "https://tanisheesh.in" }],
  creator: "Tanish Poddar",
  publisher: "Tanish Poddar",
  keywords: [
    "FuzzLoad",
    "Adaptive Load Balancing",
    "Neuro-Fuzzy Control",
    "ANFIS",
    "Takagi-Sugeno Fuzzy Logic",
    "Genetic Programming",
    "Reverse Proxy",
    "Go Load Balancer",
    "Distributed Systems",
    "Tail Latency Optimization",
    "Soft Computing",
    "Tanish Poddar",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
  },
  category: "technology",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${barlowCondensed.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body className="min-h-screen overflow-x-hidden antialiased selection:bg-[#ff5500] selection:text-black">
        {children}
      </body>
    </html>
  );
}
