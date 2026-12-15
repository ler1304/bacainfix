import type { Session } from "../lib/session";

export type NavItem = { name: string; href: string; match: string[] };

/** Item navbar sesuai status login. Dipakai navbar desktop dan panel menu HP. */
export function navItems(session: Session | undefined): NavItem[] {
  const items: NavItem[] = [
    { name: "Beranda", href: "/", match: ["/"] },
    { name: "Katalog", href: "/katalog", match: ["/katalog"] },
  ];
  if (session) items.push({ name: "Tanya AI", href: "/tanya", match: ["/tanya"] });
  if (session?.role === "librarian") items.push({ name: "Dashboard", href: "/dashboard", match: ["/dashboard"] });
  return items;
}

export function isActive(pathname: string, item: NavItem) {
  return item.match.some((m) => (m === "/" ? pathname === "/" : pathname === m || pathname.startsWith(m + "/")));
}
