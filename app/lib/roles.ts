// Bacain hanya punya dua role: "member" (Anggota) dan "librarian" (Pustakawan).
// Nilai lama dari era langganan (free_user, basic_member, premium_member)
// di localStorage atau database diperlakukan sebagai "member".

export type Role = "member" | "librarian";

export function normalizeRole(role: string | null | undefined): Role | null {
  if (!role || role === "guest") return null;
  return role === "librarian" ? "librarian" : "member";
}

export function isLibrarian(role: string | null | undefined): boolean {
  return normalizeRole(role) === "librarian";
}

export function isMember(role: string | null | undefined): boolean {
  return normalizeRole(role) !== null;
}

export function roleLabel(role: string | null | undefined): string {
  const r = normalizeRole(role);
  if (r === "librarian") return "Pustakawan";
  if (r === "member") return "Anggota";
  return "Tamu";
}
