import { ChevronRight } from "lucide-react";
import type { ChatMessage } from "../../types";

type Source = NonNullable<ChatMessage["sources"]>[number];

/**
 * Daftar sumber jawaban. `pageNumber` dari API dihitung dari urutan potongan
 * (chunkIndex + 1), bukan nomor halaman PDF, jadi labelnya "Potongan ke-n".
 */
export function SourceList({ sources }: { sources: Source[] }) {
  if (sources.length === 0) return null;
  return (
    <details className="group mt-3 rounded-md border border-border">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 text-xs font-medium text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
        <ChevronRight size={14} aria-hidden className="transition-transform group-open:rotate-90" />
        Sumber ({sources.length})
      </summary>
      <ol className="divide-y divide-border border-t border-border">
        {sources.map((src, i) => (
          <li key={i} className="space-y-1 px-3 py-2.5">
            <p className="text-xs">
              <span className="font-medium text-foreground">{src.bookTitle}</span>
              <span className="text-muted"> · Potongan ke-{src.pageNumber}</span>
            </p>
            <p className="text-xs leading-relaxed text-muted line-clamp-3">{src.chunkText}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
