import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, Lora } from "next/font/google";
import "./globals.css";
import { SITE_URL, SITE_NAME, SITE_TITLE, SITE_DESCRIPTION, SITE_KEYWORDS } from "@/lib/seo";
import JsonLd, { siteJsonLd } from "@/components/seo/JsonLd";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  colorScheme: "light",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5F0" },
    { media: "(prefers-color-scheme: dark)", color: "#F7F5F0" },
  ],
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  authors: [{ name: "Lokin Labs" }],
  creator: "Lokin Labs",
  publisher: "Lokin Labs",
  category: "games",
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "en_NG",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/icons/fey-icon.svg", type: "image/svg+xml" },
    ],
    apple: [
      { url: "/icons/fey-icon-512.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

import { cookies } from "next/headers";
import AppLayout from "@/components/ui/AppLayout";
import { PostHogProvider } from "@/components/analytics/PostHogProvider";
import ServiceWorkerRegistrar from "@/components/notifications/ServiceWorkerRegistrar";
import { ONBOARDED_COOKIE_NAME } from "@/lib/onboarding-cookie";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const initialOnboarded = cookieStore.get(ONBOARDED_COOKIE_NAME)?.value === "1";
  return (
    <html lang="en">
      <head>
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__feyDeferredInstallPrompt=e;window.dispatchEvent(new Event("fey:install-prompt-ready"));});window.addEventListener("appinstalled",function(){window.__feyDeferredInstallPrompt=null;window.__feyAppInstalled=true;window.dispatchEvent(new Event("fey:app-installed"));});`,
          }}
        />
        <JsonLd data={siteJsonLd()} />
      </head>
      <body
        className={`${inter.variable} ${spaceGrotesk.variable} ${lora.variable} font-sans antialiased`}
        style={{ background: "var(--bg-base)", color: "var(--text)" }}
      >
        <PostHogProvider>
          <AppLayout initialOnboarded={initialOnboarded}>{children}</AppLayout>
        </PostHogProvider>
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}

