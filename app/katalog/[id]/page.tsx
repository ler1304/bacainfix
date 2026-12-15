"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BookOpen, BookX, ChevronRight, Download, Eye, FileText, MessageSquare, Sparkles } from "lucide-react";
import { getBookById, getBooks, initiateDownload, showNotificationPopup } from "../../services/api";
import type { Book } from "../../types";
import { BookCover } from "../../components/ui/BookCover";
import { BookCard } from "../../components/ui/BookCard";
import { Badge } from "../../components/ui/Badge";
import { Button, buttonStyles } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { EmptyState } from "../../components/ui/EmptyState";
import { loginHref, useSession } from "../../lib/session";

const TYPE_LABEL: Record<Book["type"], string> = {
  ebook: "E-book",
  print: "Edisi cetak",
  both: "E-book dan edisi cetak",
};

export default function BookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bookId = Number(params.id);
  const session = useSession();

  // undefined = memuat, null = tidak ditemukan
  const [book, setBook] = useState<Book | null | undefined>(undefined);
  const [related, setRelated] = useState<Book[]>([]);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    getBookById(bookId)
      .then((b) => {
        setBook(b);
        if (!b) return;
        getBooks()
          .then((all) => setRelated(all.filter((x) => x.id !== b.id && x.kategori === b.kategori).slice(0, 5)))
          .catch(() => setRelated([]));
      })
      .catch(() => setBook(null));
  }, [bookId]);

  const here = `/katalog/${bookId}`;

  // Tamu: semua aksi tetap tampil, tapi diarahkan ke login lalu langsung ke tujuan aksinya.
  const go = (target: string) => router.push(session ? target : loginHref(target));

  const download = async () => {
    if (!session) return router.push(loginHref(here));
    setDownloading(true);
    try {
      const { url } = await initiateDownload(bookId, session.id);
      const res = await fetch(url);
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || "Berkas PDF belum tersedia.");
      }
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${book?.judul ?? "buku"}.pdf`;
      a.click();
      URL.revokeObjectURL(a.href);
      showNotificationPopup("Unduhan dimulai", "Berkas PDF sedang disimpan ke perangkat Anda.", "success");
    } catch (err) {
      showNotificationPopup("Gagal mengunduh", err instanceof Error ? err.message : "Silakan coba lagi.", "error");
    } finally {
      setDownloading(false);
    }
  };

  if (book === null) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-border bg-surface shadow-card">
          <EmptyState
            icon={BookX}
            title="Buku tidak ditemukan"
            description={`Buku dengan ID ${bookId} tidak ada di koleksi.`}
            action={
              <Link href="/katalog" className={buttonStyles("secondary")}>
                Kembali ke katalog
              </Link>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-dots opacity-70" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-6">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-muted">
            <Link href="/katalog" className="hover:text-foreground">
              Katalog
            </Link>
            <ChevronRight size={14} aria-hidden />
            <span className="truncate text-foreground">{book ? book.judul : "Memuat"}</span>
          </nav>

          <div className="mt-8 grid gap-10 md:grid-cols-[auto_1fr] md:gap-14">
            <div className="flex justify-center md:block">
              <div className="relative">
                <div className="absolute -left-6 -top-6 h-40 w-40 rounded-full bg-accent-soft" aria-hidden />
                <div className="absolute -bottom-4 -right-6 h-20 w-20 rotate-12 rounded-2xl bg-highlight-soft" aria-hidden />
                <div className="relative">
                  {book ? (
                    <BookCover title={book.judul} author={book.penulis} cover={book.cover} size="lg" />
                  ) : (
                    <Skeleton className="aspect-[2/3] w-48 sm:w-56" />
                  )}
                </div>
              </div>
            </div>

            <div className="min-w-0">
              {book ? (
                <>
                  <Badge>{book.kategori}</Badge>
                  <h1 className="mt-3 font-serif text-4xl font-medium leading-tight tracking-tight text-foreground sm:text-5xl">
                    {book.judul}
                  </h1>
                  <p className="mt-2 text-lg text-muted">{book.penulis}</p>

                  <dl className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
                    <div className="flex items-center gap-1.5">
                      <FileText size={16} aria-hidden />
                      <dt className="sr-only">Jenis</dt>
                      <dd>{TYPE_LABEL[book.type] ?? book.type}</dd>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Eye size={16} aria-hidden />
                      <dt className="sr-only">Dibaca</dt>
                      <dd>{book.reads.toLocaleString("id-ID")} kali dibaca</dd>
                    </div>
                  </dl>

                  <div className="mt-8 flex flex-wrap gap-3">
                    <Button variant="primary" onClick={() => go(`/baca/${bookId}`)} className="h-11 rounded-lg px-5">
                      <BookOpen size={18} aria-hidden />
                      Baca buku
                    </Button>
                    <Button onClick={() => go(`/tanya?book=${bookId}`)} className="h-11 rounded-lg px-5 shadow-card">
                      <MessageSquare size={18} aria-hidden />
                      Tanya tentang buku ini
                    </Button>
                    <Button variant="ghost" onClick={download} disabled={downloading} className="h-11 rounded-lg px-4">
                      <Download size={18} aria-hidden />
                      {downloading ? "Menyiapkan..." : "Unduh PDF"}
                    </Button>
                  </div>
                  {session === null && (
                    <p className="mt-3 text-sm text-muted">Masuk untuk membaca, bertanya, dan mengunduh buku ini.</p>
                  )}
                </>
              ) : (
                <div className="space-y-4">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-12 w-4/5" />
                  <Skeleton className="h-5 w-40" />
                  <Skeleton className="mt-8 h-11 w-72" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        {/* Ringkasan AI */}
        <section className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
          <h2 className="flex items-center gap-2 text-sm font-medium text-highlight">
            <Sparkles size={16} aria-hidden />
            Ringkasan AI
          </h2>
          {book ? (
            <p className="mt-4 max-w-[65ch] font-serif text-lg leading-relaxed text-foreground sm:text-xl">{book.sinopsisAI}</p>
          ) : (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-11/12" />
              <Skeleton className="h-5 w-2/3" />
            </div>
          )}
          <p className="mt-4 text-xs text-muted">Ringkasan dibuat otomatis oleh AI dari isi buku dan bisa saja kurang tepat.</p>
        </section>

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="font-serif text-2xl font-medium text-foreground">Buku lain di kategori ini</h2>
            <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
              {related.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
