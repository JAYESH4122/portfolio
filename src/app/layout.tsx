import type { Metadata, Viewport } from "next";
import { Anton, Inter, JetBrains_Mono } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { site } from "@/config/site";
import "./globals.css";
import "./projects.css";

const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
// With the optical size axis, large Inter gets its finer display shapes.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: `${site.name} — ${site.role}`,
  description: site.about,
};

export const viewport: Viewport = { themeColor: "#ECE7DD" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${anton.variable} ${inter.variable} ${mono.variable}`}>
      <body id="top">
        <a className="skip-link" href="#main">Skip to content</a>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
