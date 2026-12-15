import type { Metadata } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "./components/SiteHeader";
import { SiteFooter } from "./components/SiteFooter";
import { AiDrawer } from "./components/AiDrawer";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-newsreader",
});

export const metadata: Metadata = {
  title: "Bacain — Perpustakaan Digital dengan Asisten Baca",
  description:
    "Bacain adalah perpustakaan digital yang menjawab pertanyaan Anda langsung dari isi buku di koleksi, lengkap dengan potongan sumbernya.",
};

// Dijalankan sinkron di <head> sebelum halaman dilukis, supaya tema tidak berkedip.
// Pilihan tersimpan di localStorage; kalau belum ada, ikut prefers-color-scheme.
const themeScript = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark")}catch(e){}})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${inter.variable} ${newsreader.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
        <SiteHeader />
        <main className="flex flex-grow flex-col">{children}</main>
        <SiteFooter />
        <AiDrawer />
      </body>
    </html>
  );
}
