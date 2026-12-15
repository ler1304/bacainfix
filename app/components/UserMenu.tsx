"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut } from "lucide-react";
import { clearSession, type Session } from "../lib/session";
import { roleLabel } from "../lib/roles";

export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-medium text-accent"
    >
      {(name.trim().charAt(0) || "?").toUpperCase()}
    </span>
  );
}

export function UserMenu({ session }: { session: NonNullable<Session> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const logout = () => {
    clearSession();
    setOpen(false);
    router.push("/");
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2.5 rounded-md py-1 pl-1 pr-2 transition-colors hover:bg-surface-muted cursor-pointer"
      >
        <Avatar name={session.name} />
        <span className="hidden text-left leading-tight lg:block">
          <span className="block max-w-[160px] truncate text-sm font-medium text-foreground">{session.name}</span>
          <span className="block text-xs text-muted">{roleLabel(session.role)}</span>
        </span>
        <ChevronDown size={16} aria-hidden className="text-muted" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-56 rounded-lg border border-border bg-surface p-1 shadow-sm"
        >
          <div className="border-b border-border px-3 py-2 lg:hidden">
            <p className="truncate text-sm font-medium text-foreground">{session.name}</p>
            <p className="text-xs text-muted">{roleLabel(session.role)}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={logout}
            className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-foreground hover:bg-surface-muted cursor-pointer"
          >
            <LogOut size={16} aria-hidden className="text-muted" />
            Keluar
          </button>
        </div>
      )}
    </div>
  );
}
