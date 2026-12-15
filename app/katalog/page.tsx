"use client";

import { useEffect, useMemo, useState } from "react";
import { Library, Search, SearchX } from "lucide-react";
import { getBooks } from "../services/api";
import type { Book } from "../types";
import { PageHeader } from "../components/ui/PageHeader";
import { BookCard } from "../components/ui/BookCard";
import { Skeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { Button } from "../components/ui/Button";

const ALL = "Semua";

export default function KatalogPage() {
  const [books, setBooks] = useState<Book[] | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);

  useEffect(() => {
    getBooks()
      .then(setBooks)
      .catch(() => setBooks([]));
  }, []);

  // Kategori diambil dari data buku yang ada, bukan daftar tetap.
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of books ?? []) counts.set(b.kategori, (counts.get(b.kategori) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "id"));
  }, [books]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (books ?? []).filter(
      (b) =>
        (category === ALL || b.kategori === category) &&
        (!q || b.judul.toLowerCase().includes(q) || b.penulis.toLowerCase().includes(q))
    );
  }, [books, query, category]);

  const reset = () => {
    setQuery("");
    setCategory(ALL);
  };

  return (
    <div className="w-full">
      <PageHeader
        eyebrow="Rak Bacain"
        title={
          <>
            Katalog{" "}
            {books && <span className="align-middle font-sans text-base font-normal text-muted">{books.length} buku</span>}
          </>
        }
        description="Cari buku berdasarkan judul atau penulis, lalu buka untuk membaca dan bertanya tentang isinya."
      >
        <div className="flex max-w-xl items-center gap-2 rounded-2xl border border-border bg-surface px-4 shadow-lift transition-colors focus-within:border-accent">
          <Search size={18} aria-hidden className="shrink-0 text-muted" />
          <label htmlFor="katalog-cari" className="sr-only">
            Cari judul atau penulis
          </label>
          <input
            id="katalog-cari"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul atau penulis"
            className="h-12 w-full bg-transparent text-base text-foreground placeholder:text-muted focus-visible:outline-none"
          />
        </div>
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {/* Chip kategori */}
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter kategori">
            {[[ALL, books?.length ?? 0] as [string, number], ...categories].map(([name, count]) => {
              const active = category === name;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(name)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors cursor-pointer ${
                    active
                      ? "border-transparent bg-accent-soft font-medium text-accent"
                      : "border-border bg-surface text-foreground shadow-card hover:border-border-strong"
                  }`}
                >
                  {name}
                  <span className={`text-xs ${active ? "text-accent" : "text-muted"}`}>{count}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-8">
          {books === null ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-[2/3] w-full" />
                  <Skeleton className="h-3 w-1/3" />
                  <Skeleton className="h-4 w-4/5" />
                </div>
              ))}
            </div>
          ) : books.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface shadow-card">
              <EmptyState icon={Library} title="Koleksi masih kosong" description="Buku yang sudah diterbitkan pustakawan akan tampil di sini." />
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface shadow-card">
              <EmptyState
                icon={SearchX}
                title="Tidak ada buku yang cocok"
                description="Coba kata kunci lain atau pilih kategori Semua."
                action={<Button onClick={reset}>Hapus filter</Button>}
              />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
              {filtered.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
