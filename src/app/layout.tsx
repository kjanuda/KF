import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Kelly Felder | MeetSpace",
    template: "%s | Kelly Felder MeetSpace",
  },

  description:
    "Kelly Felder MeetSpace - Meeting room reservation, live availability, daily schedules and meeting management.",

  applicationName: "Kelly Felder MeetSpace",

  authors: [
    { name: "Kelly Felder" },
  ],

  openGraph: {
    title: "Kelly Felder | MeetSpace",
    description:
      "A professional meeting room reservation and scheduling platform.",
    url: "https://kelley-felder-meet.vercel.app",
    siteName: "Kelly Felder MeetSpace",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#202022",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
