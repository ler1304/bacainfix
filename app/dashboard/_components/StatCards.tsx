import { Coins, Database, Library, Timer, type LucideIcon } from "lucide-react";
import { Skeleton } from "../../components/ui/Skeleton";
import { formatLatency, type Monitoring } from "./types";

export function StatCards({ data }: { data: Monitoring | null }) {
  const s = data?.stats;
  const items: { label: string; value: string; note: string; icon: LucideIcon }[] = [
    { label: "Buku terdaftar", value: s ? String(s.totalBooks) : "", note: "Semua status", icon: Library },
    {
      label: "Potongan vektor",
      value: s ? s.totalChunks.toLocaleString("id-ID") : "",
      note: "Tersimpan di pgvector",
      icon: Database,
    },
    {
      label: "Rata-rata latensi",
      value: s ? formatLatency(s.avgLatencyMs) : "",
      note: s ? `Dari ${s.totalQueries} pertanyaan` : "",
      icon: Timer,
    },
    { label: "Biaya token", value: s ? `$${s.totalCostUSD.toFixed(4)}` : "", note: "Estimasi dari pemakaian token", icon: Coins },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map(({ label, value, note, icon: Icon }) => (
        <div key={label} className="rounded-xl border border-border bg-surface p-5 shadow-card">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-muted">{label}</p>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent" aria-hidden>
              <Icon size={16} />
            </span>
          </div>
          {data ? (
            <p className="mt-2 font-serif text-3xl font-medium tabular-nums text-foreground">{value}</p>
          ) : (
            <Skeleton className="mt-3 h-8 w-20" />
          )}
          <p className="mt-1 text-xs text-muted">{note}</p>
        </div>
      ))}
    </div>
  );
}
