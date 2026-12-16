"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, BookX, ChevronDown, FileX, PanelRightClose, PanelRightOpen, Sparkles } from "lucide-react";
import { getBookById, trackReading } from "../../services/api";
import type { Book } from "../../types";
import { loginHref, useSession } from "../../lib/session";
import { ThemeToggle } from "../../components/ThemeToggle";
import { useRagChat } from "../../components/chat/useRagChat";
import { useModels } from "../../components/chat/useModels";
import { ChatMessageList } from "../../components/chat/ChatMessageList";
import { ChatInput } from "../../components/chat/ChatInput";
import { Select } from "../../components/ui/Input";
import { EmptyState } from "../../components/ui/EmptyState";
import { Spinner } from "../../components/ui/Spinner";
import { buttonStyles } from "../../components/ui/Button";

type Tab = "baca" | "asisten";

const PROMPTS = ["Ringkas isi buku ini", "Apa topik utama buku ini?", "Jelaskan satu konsep penting di buku ini"];

const iconBtn =
  "h-9 w-9 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-muted hover:text-foreground";

export default function BacaPage() {
  const router = useRouter();
  const params = useParams();
  const bookId = Number(params.id);
  const session = useSession();

  // undefined = memuat, null = tidak ditemukan
  const [book, setBook] = useState<Book | null | undefined>(undefined);
  // undefined = belum dicek, "" = berkas PDF tidak tersedia
  const [pdfUrl, setPdfUrl] = useState<string | undefined>(undefined);
  const [panelOpen, setPanelOpen] = useState(true);
  const [tab, setTab] = useState<Tab>("baca");
  const { models, model, setModel } = useModels();
  const chat = useRagChat({ model, scope: "single", bookId });
  const tracked = useRef(false);

  useEffect(() => {
    if (session === null) router.replace(loginHref(`/baca/${bookId}`));
  }, [session, bookId, router]);

  useEffect(() => {
    if (!session) return;
    getBookById(bookId, session.role ?? undefined)
      .then(setBook)
      .catch(() => setBook(null));
    // Cari PDF di folder public/books dulu, lalu di Supabase Storage (buku hasil unggahan).
    const sources = [`/books/book-${bookId}.pdf`];
    const storage = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (storage) sources.push(`${storage}/storage/v1/object/public/books/book-${bookId}.pdf`);
    (async () => {
      for (const url of sources) {
        const found = await fetch(url, { method: "HEAD" }).then((r) => r.ok, () => false);
        if (found) return setPdfUrl(url);
      }
      setPdfUrl("");
    })();
    if (!tracked.current) {
      tracked.current = true;
      trackReading(session.id, bookId).catch(() => {});
    }
  }, [session, bookId]);

  if (!session) return null;

  if (book === null) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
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
    );
  }

  const assistant = (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground" aria-hidden>
            <Sparkles size={16} />
          </span>
          <div>
            <h2 className="text-sm font-medium text-foreground">Asisten Baca</h2>
            <p className="text-xs text-muted">Pertanyaan dibatasi pada buku ini</p>
          </div>
        </div>
        <details className="group relative">
          <summary className="flex cursor-pointer list-none items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
            <span className="max-w-[120px] truncate">{model}</span>
            <ChevronDown size={14} aria-hidden className="transition-transform group-open:rotate-180" />
          </summary>
          <div className="absolute right-0 z-20 mt-2 w-60 rounded-xl border border-border bg-surface p-3 shadow-lift">
            <label htmlFor="reader-model" className="mb-1.5 block text-xs font-medium text-muted">
              Model
            </label>
            <Select id="reader-model" value={model} onChange={(e) => setModel(e.target.value)}>
              {models.length === 0 && <option value={model}>{model}</option>}
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
        </details>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        {chat.messages.length === 0 && !chat.pending ? (
          <div>
            <p className="text-sm text-muted">
              Tanyakan apa saja tentang {book ? <span className="text-foreground">{book.judul}</span> : "buku ini"}. Jawaban
              disusun dari potongan teks buku ini.
            </p>
            <div className="mt-4 flex flex-col gap-2">
              {PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => chat.send(p)}
                  className="cursor-pointer rounded-lg border border-border bg-background px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-border-strong"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ChatMessageList messages={chat.messages} pending={chat.pending} />
        )}
      </div>

      <div className="border-t border-border p-3">
        <ChatInput onSend={chat.send} disabled={chat.pending} placeholder="Tanya tentang buku ini" />
      </div>
    </div>
  );

  const viewer =
    pdfUrl === undefined ? (
      <div className="flex h-full items-center justify-center">
        <Spinner />
      </div>
    ) : pdfUrl ? (
      <iframe src={pdfUrl} title={book?.judul ?? "PDF"} className="h-full w-full border-0" />
    ) : (
      <div className="flex h-full items-center justify-center p-6">
        <div className="rounded-2xl border border-border bg-surface shadow-card">
          <EmptyState
            icon={FileX}
            title="Berkas PDF belum tersedia"
            description="Anda tetap bisa bertanya tentang isi buku ini lewat Asisten Baca."
          />
        </div>
      </div>
    );

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-2 sm:px-4">
        <Link href={`/katalog/${bookId}`} aria-label="Kembali ke detail buku" className={`${iconBtn} inline-flex`}>
          <ArrowLeft size={18} aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-serif text-lg font-medium text-foreground">{book?.judul ?? "Memuat"}</h1>
        <ThemeToggle />
        <button
          type="button"
          onClick={() => setPanelOpen((o) => !o)}
          aria-label={panelOpen ? "Tutup Asisten Baca" : "Buka Asisten Baca"}
          aria-pressed={panelOpen}
          className={`${iconBtn} hidden lg:inline-flex`}
        >
          {panelOpen ? <PanelRightClose size={18} aria-hidden /> : <PanelRightOpen size={18} aria-hidden />}
        </button>
      </header>

      {/* Tab (mobile) */}
      <div role="tablist" className="grid shrink-0 grid-cols-2 border-b border-border bg-surface lg:hidden">
        {(
          [
            ["baca", "Baca"],
            ["asisten", "Asisten"],
          ] as const
        ).map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={tab === v}
            onClick={() => setTab(v)}
            className={`-mb-px cursor-pointer border-b-2 py-2.5 text-sm font-medium ${
              tab === v ? "border-accent text-accent" : "border-transparent text-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex min-h-0 flex-1">
        <div className={`min-w-0 flex-1 bg-surface-muted ${tab === "baca" ? "block" : "hidden"} lg:block`}>{viewer}</div>
        <aside
          className={`min-h-0 w-full border-border lg:w-[380px] lg:shrink-0 lg:border-l ${
            tab === "asisten" ? "block" : "hidden"
          } ${panelOpen ? "lg:block" : "lg:hidden"}`}
        >
          {assistant}
        </aside>
      </div>
    </div>
  );
}
