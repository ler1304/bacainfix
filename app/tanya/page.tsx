"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BookOpen, Database, Library, SlidersHorizontal, Trash2, X } from "lucide-react";
import { getBooks } from "../services/api";
import type { Book } from "../types";
import { loginHref, useSession } from "../lib/session";
import { useRagChat } from "../components/chat/useRagChat";
import { useModels } from "../components/chat/useModels";
import { ChatMessageList } from "../components/chat/ChatMessageList";
import { ChatInput } from "../components/chat/ChatInput";
import { Select } from "../components/ui/Input";
import { Button } from "../components/ui/Button";

type Scope = "global" | "single";

const STYLES = [
  { value: "", label: "Standar" },
  { value: "akademik", label: "Akademik" },
  { value: "santai", label: "Santai" },
  { value: "lucu", label: "Lucu" },
];

// Templat saran; judul diisi dari buku yang benar-benar ada di koleksi.
const TEMPLATES = [
  (b: Book) => `Ringkas isi buku ${b.judul}`,
  (b: Book) => `Apa topik utama yang dibahas dalam ${b.judul}?`,
  (b: Book) => `Jelaskan satu konsep penting dari ${b.judul}`,
  (b: Book) => `Untuk siapa buku ${b.judul} cocok dibaca?`,
];

function SettingLabel({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
      {children}
    </label>
  );
}

function TanyaView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const session = useSession();

  const initialBook = Number(params.get("book")) || null;
  const [books, setBooks] = useState<Book[]>([]);
  const [scope, setScope] = useState<Scope>(initialBook ? "single" : "global");
  const [bookId, setBookId] = useState<number | null>(initialBook);
  const [chatStyle, setChatStyle] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const { models, model, setModel } = useModels();
  const chat = useRagChat({ model, scope, bookId: bookId ?? undefined, chatStyle });
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const autoSent = useRef(false);

  // Tamu diarahkan ke login lalu kembali ke URL ini (termasuk ?q= dan ?book=).
  useEffect(() => {
    if (session === null) {
      const qs = params.toString();
      router.replace(loginHref(qs ? `${pathname}?${qs}` : pathname));
    }
  }, [session, params, pathname, router]);

  useEffect(() => {
    getBooks()
      .then((list) => {
        setBooks(list);
        setBookId((cur) => cur ?? list[0]?.id ?? null);
      })
      .catch(() => setBooks([]));
  }, []);

  // ?q= dikirim sekali saat halaman dibuka.
  const q = params.get("q");
  useEffect(() => {
    if (session && q && !autoSent.current) {
      autoSent.current = true;
      chat.send(q);
    }
  }, [session, q, chat]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheetOpen]);

  const selectedBook = books.find((b) => b.id === bookId);
  const indexed = books.filter((b) => (b._count?.chunks ?? 0) > 0);
  const chunkTotal = books.reduce((n, b) => n + (b._count?.chunks ?? 0), 0);

  const suggestions = useMemo(() => {
    const pool = scope === "single" && selectedBook ? [selectedBook] : books;
    if (!pool.length) return [];
    return TEMPLATES.map((t, i) => t(pool[i % pool.length]));
  }, [books, scope, selectedBook]);

  if (!session) return null;

  const settings = (
    <div className="space-y-6">
      <div>
        <SettingLabel htmlFor="model">Model</SettingLabel>
        <Select id="model" value={model} onChange={(e) => setModel(e.target.value)}>
          {models.length === 0 && <option value={model}>{model}</option>}
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <SettingLabel>Cakupan</SettingLabel>
        <div role="radiogroup" aria-label="Cakupan" className="grid grid-cols-2 gap-1 rounded-lg bg-surface-muted p-1">
          {(
            [
              ["global", "Semua buku"],
              ["single", "Buku tertentu"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={scope === v}
              onClick={() => setScope(v)}
              className={`cursor-pointer rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${
                scope === v ? "bg-surface text-foreground shadow-card" : "text-muted hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {scope === "single" && (
          <Select
            className="mt-2"
            aria-label="Pilih buku"
            value={bookId ?? ""}
            onChange={(e) => setBookId(Number(e.target.value))}
          >
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.judul}
              </option>
            ))}
          </Select>
        )}
      </div>

      <div>
        <SettingLabel htmlFor="style">Gaya jawaban</SettingLabel>
        <Select id="style" value={chatStyle} onChange={(e) => setChatStyle(e.target.value)}>
          {STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      <section className="rounded-xl border border-border bg-surface-muted p-4">
        <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
          <Database size={16} className="text-accent" aria-hidden />
          Status indeks
        </h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Buku terindeks</dt>
            <dd className="font-medium tabular-nums text-foreground">
              {indexed.length} dari {books.length}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Potongan vektor</dt>
            <dd className="font-medium tabular-nums text-foreground">{chunkTotal.toLocaleString("id-ID")}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">pgvector</dt>
            <dd className={`font-medium ${chunkTotal > 0 ? "text-accent" : "text-muted"}`}>
              {chunkTotal > 0 ? "Berisi data" : "Belum ada data"}
            </dd>
          </div>
        </dl>
      </section>

      <Button variant="ghost" className="w-full" onClick={chat.clear} disabled={chat.messages.length === 0}>
        <Trash2 size={16} aria-hidden />
        Bersihkan obrolan
      </Button>
    </div>
  );

  const empty = chat.messages.length === 0 && !chat.pending;

  return (
    <div className="flex h-[calc(100dvh-4rem)] w-full">
      {/* Panel pengaturan (desktop) */}
      <aside className="hidden w-[280px] shrink-0 overflow-y-auto border-r border-border bg-surface p-5 lg:block">
        {settings}
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        <div className="absolute inset-0 bg-dots opacity-50" aria-hidden />

        {/* Bar atas (mobile) */}
        <div className="relative flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2 lg:hidden">
          <p className="truncate text-sm text-muted">
            {scope === "single" && selectedBook ? selectedBook.judul : "Semua buku"} · {model}
          </p>
          <Button size="sm" onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal size={16} aria-hidden />
            Pengaturan
          </Button>
        </div>

        <div className="relative flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[720px] px-4 py-8 sm:px-6">
            {empty ? (
              <div className="pt-4 sm:pt-10">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-card">
                  <Library size={22} aria-hidden />
                </span>
                <h1 className="mt-5 font-serif text-4xl font-medium tracking-tight text-foreground">Tanya koleksi Bacain</h1>
                <p className="mt-3 max-w-[60ch] text-muted">
                  Pertanyaan Anda dicocokkan dengan potongan teks buku yang paling relevan, lalu model AI menyusun jawaban dari
                  potongan itu dan menampilkan sumbernya.
                </p>
                {suggestions.length > 0 && (
                  <div className="mt-8 grid gap-3 sm:grid-cols-2">
                    {suggestions.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => chat.send(s)}
                        className="group flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4 text-left shadow-card transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-lift"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-highlight-soft text-highlight">
                          <BookOpen size={16} aria-hidden />
                        </span>
                        <span className="text-sm text-foreground">{s}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <ChatMessageList messages={chat.messages} pending={chat.pending} />
            )}
          </div>
        </div>

        <div className="relative border-t border-border bg-background/95 px-4 py-3 sm:px-6">
          <div className="mx-auto w-full max-w-[720px]">
            <ChatInput
              ref={inputRef}
              onSend={chat.send}
              disabled={chat.pending}
              placeholder={scope === "single" && selectedBook ? `Tanya tentang ${selectedBook.judul}` : "Tanya tentang isi koleksi"}
            />
            <p className="mt-2 text-center text-xs text-muted">Enter untuk kirim, Shift+Enter untuk baris baru.</p>
          </div>
        </div>
      </div>

      {/* Sheet pengaturan (mobile) */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-background/70 animate-fadeIn" onClick={() => setSheetOpen(false)} aria-hidden />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-title"
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-surface p-5 shadow-lift"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="sheet-title" className="font-serif text-xl font-medium text-foreground">
                Pengaturan
              </h2>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-muted hover:bg-surface-muted hover:text-foreground"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
            {settings}
          </div>
        </div>
      )}
    </div>
  );
}

export default function TanyaPage() {
  return (
    <Suspense fallback={null}>
      <TanyaView />
    </Suspense>
  );
}
