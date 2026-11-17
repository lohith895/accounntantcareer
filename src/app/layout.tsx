import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  title: "AccountantsCareer.com | Specialised Accountant Recruitment Ecosystem",
  description: "Automated recruitment platform exclusively for Junior Accountants, Senior Accountants, AP/AR Specialists, and GST/Tax Accountants across Andhra Pradesh, Telangana, and India.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans bg-slate-50 text-slate-900">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
