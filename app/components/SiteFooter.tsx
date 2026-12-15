"use client";

import { usePathname } from "next/navigation";

export function SiteFooter() {
  const pathname = usePathname();
  // Halaman baca dan Tanya AI memakai tinggi layar penuh.
  if (pathname.startsWith("/baca/") || pathname === "/tanya") return null;

  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-20 pt-6 text-sm text-muted sm:flex-row sm:justify-between sm:px-6 sm:pb-6 sm:pr-20">
        <p>
          <span className="font-serif text-foreground">Bacain</span> · Perpustakaan digital dengan asisten baca berbasis LLM
        </p>
        <p>{new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}
