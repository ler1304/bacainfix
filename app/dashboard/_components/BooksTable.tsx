"use client";

import { useState } from "react";
import { Eye, EyeOff, RefreshCw, Trash2 } from "lucide-react";
import { processBookAI, showNotificationPopup, updateBookMetadata } from "../../services/api";
import { BookCover } from "../../components/ui/BookCover";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import type { AdminBook } from "./types";

const STATUS: Record<string, { label: string; tone: "neutral" | "accent" }> = {
  published: { label: "Terbit", tone: "accent" },
  "diproses ai": { label: "Siap terbit", tone: "neutral" },
  draft: { label: "Draf", tone: "neutral" },
};

const th = "bg-surface-muted px-3 py-2.5 text-left text-xs font-medium text-muted";
const td = "px-3 py-3 align-middle";

export function BooksTable({ books, onChange }: { books: AdminBook[] | null; onChange: () => void }) {
  const [busyId, setBusyId] = useState<number | null>(null);

  const run = async (id: number, task: () => Promise<unknown>, ok: string) => {
    setBusyId(id);
    try {
      await task();
      showNotificationPopup("Berhasil", ok, "success");
      onChange();
    } catch (err) {
      showNotificationPopup("Gagal", err instanceof Error ? err.message : "Silakan coba lagi.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const reindex = (b: AdminBook) => run(b.id, () => processBookAI(b.id, "re-index"), `Embedding "${b.judul}" dibuat ulang.`);

  const togglePublish = (b: AdminBook) => {
    const publish = b.status.toLowerCase() !== "published";
    return run(
      b.id,
      () => updateBookMetadata({ id: b.id, status: publish ? "published" : "draft", isPublished: publish }),
      publish ? `"${b.judul}" tampil di katalog.` : `"${b.judul}" ditarik dari katalog.`
    );
  };

  const remove = (b: AdminBook) => {
    if (!window.confirm(`Hapus "${b.judul}" beserta seluruh potongan vektornya? Tindakan ini tidak bisa dibatalkan.`)) return;
    return run(
      b.id,
      async () => {
        const json = await (await fetch(`/api/books?id=${b.id}`, { method: "DELETE" })).json();
        if (!json.success) throw new Error(json.message || "Gagal menghapus buku.");
      },
      `"${b.judul}" dihapus.`
    );
  };

  // Di layar kecil aksi tampil sebagai ikon di bawah judul; di layar lebar sebagai kolom berlabel.
  const actions = (b: AdminBook, compact: boolean) => {
    const busy = busyId === b.id;
    const published = b.status.toLowerCase() === "published";
    const items = [
      { label: published ? "Tarik" : "Terbitkan", icon: published ? EyeOff : Eye, onClick: () => togglePublish(b), cls: "" },
      { label: "Proses ulang", icon: RefreshCw, onClick: () => reindex(b), cls: "" },
      { label: "Hapus", icon: Trash2, onClick: () => remove(b), cls: "text-danger" },
    ];
    return items.map(({ label, icon: Icon, onClick, cls }) => (
      <Button
        key={label}
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={onClick}
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        className={`${cls} ${compact ? "w-9 px-0" : ""}`}
      >
        <Icon size={14} aria-hidden className={busy && label === "Proses ulang" ? "animate-spin" : ""} />
        {!compact && label}
      </Button>
    ));
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
      <h2 className="font-serif text-2xl font-medium text-foreground">Buku di katalog</h2>
      <p className="mt-1 text-sm text-muted">Buku baru berstatus draf. Terbitkan agar tampil untuk anggota.</p>

      <div className="mt-5 overflow-x-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border">
              <th className={th}>Judul</th>
              <th className={`${th} hidden md:table-cell`}>Kategori</th>
              <th className={th}>Status</th>
              <th className={`${th} hidden text-right md:table-cell`}>Potongan</th>
              <th className={`${th} hidden text-right sm:table-cell`}>
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {books === null ? (
              <tr>
                <td colSpan={5} className="p-3">
                  <Skeleton className="h-14 w-full" />
                </td>
              </tr>
            ) : books.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-muted">
                  Belum ada buku. Unggah PDF pertama lewat formulir.
                </td>
              </tr>
            ) : (
              books.map((b) => {
                const st = STATUS[b.status.toLowerCase()] ?? { label: b.status, tone: "neutral" as const };
                return (
                  <tr key={b.id} className="transition-colors hover:bg-surface-muted">
                    <td className={td}>
                      <div className="flex items-center gap-3 sm:min-w-[220px]">
                        <BookCover title={b.judul} author={b.penulis} cover={b.cover} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium text-foreground">{b.judul}</p>
                          <p className="text-xs text-muted">{b.penulis}</p>
                          <div className="-ml-2 mt-1 flex gap-1 sm:hidden">{actions(b, true)}</div>
                        </div>
                      </div>
                    </td>
                    <td className={`${td} hidden whitespace-nowrap text-muted md:table-cell`}>{b.kategori}</td>
                    <td className={td}>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </td>
                    <td className={`${td} hidden text-right tabular-nums md:table-cell`}>{(b._count?.chunks ?? 0).toLocaleString("id-ID")}</td>
                    <td className={`${td} hidden sm:table-cell`}>
                      <div className="flex justify-end gap-1">{actions(b, false)}</div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
