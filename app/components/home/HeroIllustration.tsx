import { MessageSquare, Quote } from "lucide-react";
import { BookCover } from "../ui/BookCover";

/**
 * Ilustrasi hero: tumpukan buku + kartu contoh percakapan.
 * Sampul depan memakai buku asli dari koleksi; dua sampul di belakang hanya dekoratif (tanpa teks).
 * Kartu percakapan diberi label "Contoh" karena bukan data langsung.
 */
export function HeroIllustration({ book }: { book?: { judul: string; penulis: string; cover?: string | null } }) {
  return (
    <div className="relative mx-auto h-[470px] w-full max-w-[460px] sm:h-[440px]" aria-hidden>
      {/* Bentuk latar */}
      <div className="absolute right-4 top-6 h-64 w-64 rounded-full bg-accent-soft sm:h-80 sm:w-80" />
      <div className="absolute bottom-10 left-8 h-24 w-24 rounded-2xl bg-highlight-soft rotate-12" />

      {/* Tumpukan buku */}
      <div className="absolute right-[16%] top-4 rotate-[9deg]">
        <BookCover title="Rak tujuh" blank size="lg" />
      </div>
      <div className="absolute right-[26%] top-8 rotate-[-6deg]">
        <BookCover title="Rak tiga" blank size="lg" />
      </div>
      <div className="absolute right-[8%] top-12 rotate-[2deg] sm:right-[10%]">
        <BookCover
          title={book?.judul ?? "Koleksi Bacain"}
          author={book?.penulis}
          cover={book?.cover}
          size="lg"
        />
      </div>

      {/* Kartu contoh percakapan */}
      <div className="absolute bottom-0 left-0 w-[260px] rounded-xl border border-border bg-surface p-4 shadow-lift animate-float sm:w-[290px]">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <MessageSquare size={14} className="text-accent" />
          Contoh percakapan
        </p>
        <p className="mt-3 ml-auto w-fit max-w-[90%] rounded-lg rounded-br-sm bg-surface-muted px-3 py-2 text-xs text-foreground">
          Bagaimana cara membaca file teks di Python?
        </p>
        <p className="mt-3 text-xs leading-relaxed text-foreground">
          Buka file dengan <code className="rounded bg-surface-muted px-1">open()</code>, lalu baca isinya dengan{" "}
          <code className="rounded bg-surface-muted px-1">read()</code>.
        </p>
        <p className="mt-3 inline-flex max-w-full items-center gap-1.5 rounded-md bg-highlight-soft px-2 py-1 text-[11px] font-medium text-highlight">
          <Quote size={12} className="shrink-0" />
          <span className="truncate">Sumber: potongan dari isi buku</span>
        </p>
      </div>
    </div>
  );
}
