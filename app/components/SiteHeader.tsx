"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "./Wordmark";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { MobileNav } from "./MobileNav";
import { buttonStyles } from "./ui/Button";
import { isActive, navItems } from "./nav";
import { loginHref, useSession } from "../lib/session";

export function SiteHeader() {
  const pathname = usePathname();
  const session = useSession();

  // Halaman baca memakai header sendiri.
  if (pathname.startsWith("/baca/")) return null;

  const items = navItems(session);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Wordmark />
          <nav aria-label="Navigasi utama" className="hidden items-center gap-6 md:flex">
            {items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`border-b-2 py-5 text-sm transition-colors ${
                    active
                      ? "border-accent font-medium text-accent"
                      : "border-transparent text-muted hover:text-foreground"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <ThemeToggle />
          {/* session undefined = belum terbaca (sebelum hidrasi): ruang dibiarkan kosong agar tidak berkedip */}
          <div className="hidden items-center gap-2 md:flex">
            {session ? (
              <UserMenu session={session} />
            ) : session === null ? (
              <>
                <Link href={loginHref(pathname === "/login" ? "/" : pathname)} className={buttonStyles("ghost", "sm")}>
                  Masuk
                </Link>
                <Link href="/login?signup=true" className={buttonStyles("primary", "sm")}>
                  Daftar
                </Link>
              </>
            ) : null}
          </div>
          <MobileNav key={pathname} items={items} pathname={pathname} session={session} />
        </div>
      </div>
    </header>
  );
}
