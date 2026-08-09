import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { GlobalVoiceControl } from "@/components/voice/GlobalVoiceControl";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Desi Dhaba — AI Restaurant Management System",
  description:
    "AI-powered restaurant management system with voice ordering in English and Urdu. Manage menu, orders, customers, and deliveries.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`} suppressHydrationWarning>
        <ToastProvider>
          {children}
          <GlobalVoiceControl />
        </ToastProvider>
      </body>
    </html>
  );
}
