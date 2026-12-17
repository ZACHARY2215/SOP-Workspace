import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL || "https://sop-workspace.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SOP Workspace",
    template: "%s — SOP Workspace",
  },
  description:
    "Create, organize, and follow step-by-step Standard Operating Procedures with rich walkthroughs and role-based access control.",
  applicationName: "SOP Workspace",
  openGraph: {
    type: "website",
    siteName: "SOP Workspace",
    title: "SOP Workspace",
    description:
      "Create, organize, and follow step-by-step Standard Operating Procedures with rich walkthroughs and role-based access control.",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "SOP Workspace",
    description:
      "Create, organize, and follow step-by-step Standard Operating Procedures with rich walkthroughs and role-based access control.",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F8F9FA" },
    { media: "(prefers-color-scheme: dark)", color: "#131314" },
  ],
};

const themeInitScript = `(function(){try{var v=localStorage.getItem("color-scheme");if(v==="light"||v==="dark"){var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute("content",v);}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(geistSans.variable, geistMono.variable)}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-svh bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
