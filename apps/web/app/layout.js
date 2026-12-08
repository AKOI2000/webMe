import { Google_Sans, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import Curtain from "./_transition/Curtain";
import "../styles/globals.scss";

// Body and headings: Google Sans (variable, 400 to 700). Code: Geist Mono.
const googleSans = Google_Sans({
  variable: "--font-google-sans",
  subsets: ["latin"],
  display: "swap",
  // Next has no metrics for Google Sans yet, so no size-matched fallback.
  adjustFontFallback: false,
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
    <html lang="en" className={`${googleSans.variable} ${geistMono.variable}`}>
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
