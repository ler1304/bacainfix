"use client";

// Sesi masih berbasis localStorage (userId, userName, userRole), sama seperti
// sebelumnya. Modul ini hanya membungkusnya supaya komponen bisa berlangganan
// perubahan (login/logout) tanpa membaca localStorage sendiri-sendiri.

import { useSyncExternalStore } from "react";
import { normalizeRole, type Role } from "./roles";

export type Session = { id: string; name: string; role: Role } | null;

const EVENT = "bacain-session";

function read(): string {
  try {
    const id = localStorage.getItem("userId");
    const role = normalizeRole(localStorage.getItem("userRole"));
    if (!id || !role) return "";
    return JSON.stringify({ id, name: localStorage.getItem("userName") || "", role });
  } catch {
    return "";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// undefined = belum diketahui (render server / hidrasi), null = tamu.
export function useSession(): Session | undefined {
  const raw = useSyncExternalStore(subscribe, read, () => undefined);
  if (raw === undefined) return undefined;
  return raw ? (JSON.parse(raw) as Session) : null;
}

export function saveSession(user: { id: string; name: string; role: string }) {
  localStorage.setItem("userId", user.id);
  localStorage.setItem("userName", user.name);
  localStorage.setItem("userRole", normalizeRole(user.role) ?? "member");
  window.dispatchEvent(new Event(EVENT));
}

export function clearSession() {
  localStorage.removeItem("userId");
  localStorage.removeItem("userName");
  localStorage.removeItem("userRole");
  window.dispatchEvent(new Event(EVENT));
}

/** URL login yang membawa halaman asal sebagai ?next=. */
export function loginHref(next: string) {
  return `/login?next=${encodeURIComponent(next)}`;
}
