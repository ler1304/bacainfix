"use client";

import { useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { formatLatency, latencyClass, type Monitoring } from "./types";

const TABS = [
  { id: "chat", label: "Log chat RAG" },
  { id: "gap", label: "Celah konten" },
  { id: "index", label: "Kesehatan indeks" },
  { id: "cost", label: "Biaya AI" },
  { id: "search", label: "Pencarian populer" },
  { id: "books", label: "Buku paling dirujuk" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const th = "bg-surface-muted px-3 py-2.5 text-left text-xs font-medium text-muted";
const td = "px-3 py-2.5";
const num = "text-right tabular-nums";

function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-border">{head}</tr>
        </thead>
        <tbody className="divide-y divide-border [&>tr]:transition-colors [&>tr:hover]:bg-surface-muted">{children}</tbody>
      </table>
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="py-10 text-center text-sm text-muted">{children}</p>;

export function ObservabilityPanel({ data, loading, onRefresh }: { data: Monitoring | null; loading: boolean; onRefresh: () => void }) {
  const [tab, setTab] = useState<TabId>("chat");

  const body = () => {
    if (!data) return <Skeleton className="h-48 w-full" />;
    switch (tab) {
      case "chat":
        return data.ragChatLogs.length === 0 ? (
          <Empty>Belum ada percakapan AI.</Empty>
        ) : (
          <Table
            head={
              <>
                <th className={th}>Pertanyaan</th>
                <th className={th}>Model</th>
                <th className={th}>Intent</th>
                <th className={`${th} text-right`}>Latensi</th>
                <th className={`${th} text-right`}>Waktu</th>
              </>
            }
          >
            {data.ragChatLogs.map((l) => (
              <tr key={l.id}>
                <td className={`${td} max-w-xs truncate text-foreground`} title={l.query}>
                  {l.query}
                </td>
                <td className={`${td} whitespace-nowrap text-muted`}>{l.selectedModel}</td>
                <td className={td}>
                  <Badge>{l.intent}</Badge>
                </td>
                <td className={`${td} ${num} whitespace-nowrap font-medium ${latencyClass(l.latencyMs)}`}>{formatLatency(l.latencyMs)}</td>
                <td className={`${td} ${num} whitespace-nowrap text-muted`}>
                  {new Date(l.timestamp).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </td>
              </tr>
            ))}
          </Table>
        );
      case "gap":
        return data.citationGaps.length === 0 ? (
          <Empty>Belum ada pertanyaan yang gagal dijawab dari koleksi.</Empty>
        ) : (
          <Table
            head={
              <>
                <th className={th}>Pertanyaan</th>
                <th className={th}>Jenis</th>
                <th className={`${th} text-right`}>Tanggal</th>
              </>
            }
          >
            {data.citationGaps.map((g) => (
              <tr key={g.id}>
                <td className={`${td} text-foreground`}>{g.query}</td>
                <td className={td}>
                  <Badge>{g.gapType}</Badge>
                </td>
                <td className={`${td} ${num} text-muted`}>{new Date(g.timestamp).toLocaleDateString("id-ID")}</td>
              </tr>
            ))}
          </Table>
        );
      case "index": {
        const h = data.knowledgeHealth;
        return (
          <Table
            head={
              <>
                <th className={th}>Metrik</th>
                <th className={`${th} text-right`}>Nilai</th>
              </>
            }
          >
            <tr>
              <td className={td}>Buku yang sudah punya vektor</td>
              <td className={`${td} ${num} font-medium`}>
                {h.booksWithVectors} dari {h.totalBooks}
              </td>
            </tr>
            <tr>
              <td className={td}>Total potongan vektor</td>
              <td className={`${td} ${num} font-medium`}>{h.totalVectors.toLocaleString("id-ID")}</td>
            </tr>
          </Table>
        );
      }
      case "cost": {
        const rows = Object.entries(data.aiCost).filter(([k, v]) => k !== "total" && v > 0);
        return (
          <Table
            head={
              <>
                <th className={th}>Penyedia</th>
                <th className={`${th} text-right`}>Biaya (USD)</th>
              </>
            }
          >
            {rows.map(([k, v]) => (
              <tr key={k}>
                <td className={`${td} capitalize`}>{k === "openai" ? "OpenAI" : k}</td>
                <td className={`${td} ${num}`}>${v.toFixed(4)}</td>
              </tr>
            ))}
            <tr className="font-medium">
              <td className={td}>Total</td>
              <td className={`${td} ${num}`}>${data.aiCost.total.toFixed(4)}</td>
            </tr>
          </Table>
        );
      }
      case "search":
        return data.searchLog.length === 0 ? (
          <Empty>Belum ada pencarian.</Empty>
        ) : (
          <Table
            head={
              <>
                <th className={th}>Kata kunci</th>
                <th className={`${th} text-right`}>Jumlah</th>
              </>
            }
          >
            {data.searchLog.map((s) => (
              <tr key={s.query}>
                <td className={td}>{s.query}</td>
                <td className={`${td} ${num}`}>{s.count}</td>
              </tr>
            ))}
          </Table>
        );
      case "books":
        return data.bookAnalytics.length === 0 ? (
          <Empty>Belum ada buku yang dirujuk AI.</Empty>
        ) : (
          <Table
            head={
              <>
                <th className={th}>Buku</th>
                <th className={`${th} text-right`}>Dirujuk</th>
              </>
            }
          >
            {data.bookAnalytics.map((b) => (
              <tr key={b.bookTitle}>
                <td className={td}>{b.bookTitle}</td>
                <td className={`${td} ${num}`}>{b.count} kali</td>
              </tr>
            ))}
          </Table>
        );
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-medium text-foreground">Log dan observabilitas RAG</h2>
          <p className="mt-1 text-sm text-muted">Telemetri dari setiap pertanyaan ke asisten AI.</p>
        </div>
        <Button size="sm" variant="ghost" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={14} aria-hidden className={loading ? "animate-spin" : ""} />
          Muat ulang
        </Button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        <div role="tablist" aria-orientation="vertical" className="flex gap-1 overflow-x-auto lg:flex-col">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-2 text-left text-sm transition-colors ${
                tab === t.id ? "bg-accent-soft font-medium text-accent" : "text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div role="tabpanel" className="min-w-0">
          {body()}
        </div>
      </div>
    </section>
  );
}
