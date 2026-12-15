"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Library,
  MessageSquare,
  MousePointerClick,
  Quote,
  Search,
  Users,
} from "lucide-react";
import { getBooks, getSystemStats } from "./services/api";
import type { Book } from "./types";
import { BookCard } from "./components/ui/BookCard";
import { Button, buttonStyles } from "./components/ui/Button";
import { Skeleton } from "./components/ui/Skeleton";
import { EmptyState } from "./components/ui/EmptyState";
import { HeroIllustration } from "./components/home/HeroIllustration";
import { loginHref, useSession } from "./lib/session";

type Stats = Awaited<ReturnType<typeof getSystemStats>>;

// Contoh pertanyaan dibuat dari judul buku yang benar-benar ada di koleksi.
const QUESTION_TEMPLATES = [
  (t: string) => `Apa gagasan utama buku ${t}?`,
  (t: string) => `Ringkas bab pertama ${t}`,
  (t: string) => `Konsep penting apa saja yang dibahas di ${t}?`,
];

function exampleQuestions(books: Book[]) {
  if (books.length === 0) return [];
  return QUESTION_TEMPLATES.map((make, i) => make(books[i % books.length].judul));
}

const fmt = (n: number) => n.toLocaleString("id-ID");

const STEPS = [
  { icon: MousePointerClick, title: "Pilih buku atau seluruh koleksi", text: "Bertanya tentang satu buku yang sedang dibaca, atau tentang semua buku sekaligus." },
  { icon: MessageSquare, title: "Ajukan pertanyaan", text: "Tulis pertanyaan dengan bahasa sehari-hari. Bacain mencari bagian buku yang paling relevan." },
  { icon: Quote, title: "Baca jawaban dan sumbernya", text: "Jawaban disusun dari potongan teks buku, dan potongan itu ditampilkan supaya bisa Anda periksa." },
];

export default function HomePage() {
  const router = useRouter();
  const session = useSession();
  const [query, setQuery] = useState("");
  const [books, setBooks] = useState<Book[] | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    getBooks()
      .then((data) =>
        setBooks([...data].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
      )
      .catch(() => setBooks([]));
    getSystemStats().then(setStats).catch(() => setStats(null));
  }, []);

  const ask = (q: string) => {
    const text = q.trim();
    if (!text) return;
    const target = `/tanya?q=${encodeURIComponent(text)}`;
    router.push(session ? target : loginHref(target));
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    ask(query);
  };

  const examples = books ? exampleQuestions(books) : [];
  const latest = books?.slice(0, 10) ?? [];
  const featured = books?.[0];
  const tanyaHref = session ? "/tanya" : loginHref("/tanya");

  return (
    <div className="w-full">
      {/* ── Hero ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-dots opacity-70" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-20 lg:pt-16">
          <div>
            <h1 className="font-serif text-[38px] font-medium leading-[1.08] tracking-tight text-foreground sm:text-6xl">
              Baca buku, lalu{" "}
              <span className="relative whitespace-nowrap text-accent">
                tanyakan isinya
                <svg aria-hidden viewBox="0 0 300 12" preserveAspectRatio="none" className="absolute -bottom-1 left-0 h-3 w-full text-highlight">
                  <path d="M2 9 C 60 3, 140 2, 298 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
              .
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Bacain menjawab pertanyaan Anda langsung dari isi buku di koleksi, lengkap dengan potongan sumbernya.
            </p>

            {/* Kotak tanya */}
            <form
              onSubmit={onSubmit}
              className="mt-8 flex flex-col gap-2 rounded-2xl border border-border bg-surface p-2 shadow-lift transition-colors focus-within:border-accent sm:flex-row sm:items-center"
            >
              <label htmlFor="hero-ask" className="sr-only">
                Pertanyaan tentang isi buku
              </label>
              <div className="flex flex-1 items-center gap-2 px-2">
                <Search size={18} aria-hidden className="shrink-0 text-muted" />
                <input
                  id="hero-ask"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tulis pertanyaan tentang isi buku"
                  className="h-11 w-full bg-transparent text-base text-foreground placeholder:text-muted focus-visible:outline-none"
                />
              </div>
              <Button type="submit" variant="primary" className="h-11 rounded-xl px-6">
                Tanya
                <ArrowRight size={16} aria-hidden />
              </Button>
            </form>

            {examples.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-muted">Coba tanyakan:</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {examples.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => ask(q)}
                      className="rounded-full border border-border bg-surface px-3.5 py-1.5 text-left text-sm text-foreground shadow-card transition-all hover:-translate-y-0.5 hover:border-accent hover:text-accent cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <HeroIllustration book={featured} />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* ── Statistik (disembunyikan kalau gagal dimuat) ─────── */}
        {stats && (
          <section aria-label="Statistik" className="relative z-10 -mt-8">
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { label: "Buku di koleksi", value: stats.totalBooks, icon: Library, tone: "accent" },
                { label: "Kali dibaca", value: stats.totalReads, icon: BookOpenCheck, tone: "highlight" },
                { label: "Pertanyaan ke AI", value: stats.totalQueries, icon: MessageSquare, tone: "accent" },
                { label: "Pengguna terdaftar", value: stats.activeMembers, icon: Users, tone: "highlight" },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4 shadow-card sm:p-5">
                  <span
                    className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                      s.tone === "accent" ? "bg-accent-soft text-accent" : "bg-highlight-soft text-highlight"
                    }`}
                  >
                    <s.icon size={20} aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <dd className="font-serif text-2xl leading-none text-foreground sm:text-3xl">{fmt(s.value)}</dd>
                    <dt className="mt-1.5 text-xs text-muted sm:text-sm">{s.label}</dt>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* ── Dua cara memakai Bacain ───────────────────────── */}
        <section className="py-16 sm:py-20">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-highlight">Dua cara memakai Bacain</p>
            <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              Baca satu buku, atau tanyai seluruh rak.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {/* Asisten Baca: kartu hijau tua */}
            <div className="relative overflow-hidden rounded-2xl bg-band p-6 text-band-foreground shadow-lift sm:p-8">
              <div className="absolute inset-0 bg-dots opacity-[0.08]" aria-hidden />
              <div className="relative">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-band-foreground/10">
                  <BookOpen size={20} aria-hidden />
                </span>
                <h3 className="mt-5 font-serif text-2xl">Asisten Baca</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-band-muted">
                  Tanya jawab yang dibatasi pada satu buku yang sedang Anda baca. Asisten hanya mencari jawaban di dalam buku itu.
                </p>

                {/* Mini mockup: halaman baca + panel asisten */}
                <div className="mt-6 grid grid-cols-[1fr_0.8fr] gap-2 rounded-xl bg-band-foreground/10 p-2" aria-hidden>
                  <div className="space-y-1.5 rounded-lg bg-band-foreground/90 p-3">
                    {[100, 92, 96, 70, 88, 94, 60].map((w, i) => (
                      <div key={i} className="h-1.5 rounded-full bg-band/25" style={{ width: `${w}%` }} />
                    ))}
                  </div>
                  <div className="flex flex-col justify-end gap-1.5 rounded-lg bg-band-foreground/15 p-2.5">
                    <div className="ml-auto h-3 w-3/4 rounded-md bg-band-foreground/40" />
                    <div className="h-3 w-full rounded-md bg-band-foreground/70" />
                    <div className="h-3 w-2/3 rounded-md bg-band-foreground/70" />
                  </div>
                </div>

                <Link
                  href="/katalog"
                  className="mt-6 inline-flex items-center gap-1.5 rounded-lg bg-band-foreground px-4 py-2.5 text-sm font-medium text-band transition-opacity hover:opacity-90"
                >
                  Pilih buku untuk dibaca
                  <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </div>

            {/* Tanya Koleksi: kartu hangat */}
            <div className="relative overflow-hidden rounded-2xl border border-border bg-highlight-soft p-6 shadow-card sm:p-8">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-highlight shadow-card">
                <Search size={20} aria-hidden />
              </span>
              <h3 className="mt-5 font-serif text-2xl text-foreground">Tanya Koleksi</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                Mencari dan merangkum jawaban dari seluruh koleksi. Setiap jawaban menyertakan potongan teks yang dipakai sebagai sumber.
              </p>

              {/* Mini mockup: jawaban + daftar sumber */}
              <div className="mt-6 space-y-2 rounded-xl border border-border bg-surface p-3 shadow-card" aria-hidden>
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-surface-muted" />
                  <div className="h-2 w-11/12 rounded-full bg-surface-muted" />
                  <div className="h-2 w-3/5 rounded-full bg-surface-muted" />
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {["Sumber 1", "Sumber 2", "Sumber 3"].map((s) => (
                    <span key={s} className="rounded-md bg-highlight-soft px-2 py-0.5 text-[11px] font-medium text-highlight">
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <Link href={tanyaHref} className={buttonStyles("secondary", "md", "mt-6 rounded-lg shadow-card")}>
                Buka Tanya AI
                <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        {/* ── Cara kerja ─────────────────────────────────────── */}
        <section className="pb-16 sm:pb-20">
          <h2 className="font-serif text-2xl font-medium text-foreground sm:text-3xl">Cara kerjanya</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative rounded-xl border border-border bg-surface p-5 shadow-card">
                <span className="absolute right-4 top-3 font-serif text-5xl leading-none text-accent-soft" aria-hidden>
                  {i + 1}
                </span>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <step.icon size={18} aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-medium text-foreground">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* ── Koleksi terbaru: rak di dalam container ─────────── */}
      <section className="border-y border-border bg-surface-muted">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-highlight">Rak Bacain</p>
              <h2 className="mt-1 font-serif text-2xl font-medium text-foreground sm:text-3xl">Koleksi terbaru</h2>
            </div>
            <Link href="/katalog" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
              Lihat katalog
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>

          <div className="mt-8">
            {books === null ? (
              <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="space-y-3">
                    <Skeleton className="aspect-[2/3] w-full bg-surface" />
                    <Skeleton className="h-3 w-1/3 bg-surface" />
                    <Skeleton className="h-4 w-4/5 bg-surface" />
                  </div>
                ))}
              </div>
            ) : latest.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface">
                <EmptyState icon={Library} title="Koleksi masih kosong" description="Buku yang sudah diterbitkan pustakawan akan tampil di sini." />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
                {latest.map((book) => (
                  <BookCard key={book.id} book={book} />
                ))}
              </div>
            )}
            {/* Papan rak */}
            {latest.length > 0 && <div className="mt-6 h-2 rounded-full bg-border shadow-card" aria-hidden />}
          </div>
        </div>
      </section>

      {/* ── Pita ajakan ────────────────────────────────────── */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="relative overflow-hidden rounded-2xl bg-band px-6 py-10 text-band-foreground shadow-lift sm:px-10">
          <div className="absolute inset-0 bg-dots opacity-[0.08]" aria-hidden />
          <BookOpen
            aria-hidden
            strokeWidth={1}
            className="absolute -bottom-10 right-6 hidden h-64 w-64 -rotate-12 text-band-foreground/10 md:block"
          />
          <div className="relative max-w-xl">
            <h2 className="font-serif text-2xl sm:text-3xl">
              {session ? "Punya pertanyaan tentang buku?" : "Mulai membaca dan bertanya."}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-band-muted sm:text-base">
              {session
                ? "Buka Tanya AI untuk bertanya ke seluruh koleksi, atau pilih buku dari katalog."
                : "Masuk untuk membaca buku dan bertanya ke AI. Pendaftaran hanya butuh nama, email, dan password."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {session ? (
                <Link href="/tanya" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-band-foreground px-4 text-sm font-medium text-band hover:opacity-90">
                  Buka Tanya AI
                  <ArrowRight size={16} aria-hidden />
                </Link>
              ) : (
                <>
                  <Link href="/login?signup=true" className="inline-flex h-10 items-center rounded-lg bg-band-foreground px-4 text-sm font-medium text-band hover:opacity-90">
                    Daftar
                  </Link>
                  <Link href={loginHref("/")} className="inline-flex h-10 items-center rounded-lg border border-band-foreground/30 px-4 text-sm font-medium text-band-foreground hover:bg-band-foreground/10">
                    Masuk
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
