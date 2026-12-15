"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut, Menu, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { buttonStyles } from "./ui/Button";
import { Avatar } from "./UserMenu";
import { isActive, type NavItem } from "./nav";
import { clearSession, loginHref, type Session } from "../lib/session";
import { roleLabel } from "../lib/roles";

/** Tombol menu + panel untuk layar < md. Dirender dengan key=pathname, jadi tertutup otomatis saat pindah halaman. */
export function MobileNav({ items, pathname, session }: { items: NavItem[]; pathname: string; session: Session | undefined }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? "Tutup menu" : "Buka menu"}
        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-foreground hover:bg-surface-muted cursor-pointer"
      >
        {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
      </button>

      {open && (
        <div id="mobile-nav" className="absolute inset-x-0 top-16 z-40 border-b border-border bg-background px-4 pb-4 pt-2">
          <nav className="flex flex-col">
            {items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-2.5 text-base ${
                    active ? "bg-accent-soft font-medium text-accent" : "text-foreground hover:bg-surface-muted"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-border pt-3">
            {session ? (
              <div className="flex items-center justify-between gap-3 px-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={session.name} />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-medium text-foreground">{session.name}</p>
                    <p className="text-xs text-muted">{roleLabel(session.role)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearSession();
                    router.push("/");
                  }}
                  className={buttonStyles("ghost", "sm")}
                >
                  <LogOut size={16} aria-hidden />
                  Keluar
                </button>
              </div>
            ) : session === null ? (
              <div className="grid grid-cols-2 gap-2">
                <Link href={loginHref(pathname === "/login" ? "/" : pathname)} className={buttonStyles("secondary", "md")}>
                  Masuk
                </Link>
                <Link href="/login?signup=true" className={buttonStyles("primary", "md")}>
                  Daftar
                </Link>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
