import { Open_Sans, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import Curtain from "./_transition/Curtain";
import "../styles/globals.scss";

// Body and headings: Open Sans (variable font, all weights). Code: Geist Mono.
const openSans = Open_Sans({
  variable: "--font-open-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  // Pages set their own title; the template adds the product name.
  title: { default: "whosLooking", template: "%s · whosLooking" },
  description: "Developer-first, privacy-friendly website analytics.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${openSans.variable} ${geistMono.variable}`}>
      <body>
        {children}
        {/* The page transition; stays mounted across routes. */}
        <Suspense fallback={null}>
          <Curtain />
        </Suspense>
      </body>
    </html>
  );
}
