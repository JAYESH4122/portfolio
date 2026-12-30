import type { Metadata, Viewport } from "next";
import { Anton, Inter, JetBrains_Mono, Metal_Mania, Raleway } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { site } from "@/config/site";
import { loaderScript } from "@/story/loader";
import "./globals.css";
import "./projects.css";

const anton = Anton({ variable: "--font-anton", weight: "400", subsets: ["latin"] });
// With the optical size axis, large Inter gets its finer display shapes.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });
// Both only on the project cards, far down the page: the names on their backs, and the letters of My Learning Brain itself.
const metal = Metal_Mania({ variable: "--font-metal", weight: "400", subsets: ["latin"], preload: false });
const raleway = Raleway({ variable: "--font-raleway", weight: "500", subsets: ["latin"], preload: false });

export const metadata: Metadata = {
  title: `${site.name} — ${site.role}`,
  description: site.about,
};

export const viewport: Viewport = { themeColor: "#ECE7DD" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The script below marks <html> before React arrives.
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth" className={`${anton.variable} ${inter.variable} ${mono.variable} ${metal.variable} ${raleway.variable}`}>
      <body id="top">
        <script dangerouslySetInnerHTML={{ __html: loaderScript }} />
        <a className="skip-link" href="#main">Skip to content</a>
        <Header />
        {children}
        <Footer />
      </body>
    </html>
  );
}
