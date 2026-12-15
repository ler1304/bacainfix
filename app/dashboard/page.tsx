"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getModelMonitoringStats } from "../services/api";
import { isLibrarian } from "../lib/roles";
import { useSession } from "../lib/session";
import { Tabs } from "../components/ui/Tabs";
import { StatCards } from "./_components/StatCards";
import { LatencyChart } from "./_components/LatencyChart";
import { ObservabilityPanel } from "./_components/ObservabilityPanel";
import { BooksTable } from "./_components/BooksTable";
import { UploadForm } from "./_components/UploadForm";
import type { AdminBook, Monitoring } from "./_components/types";

type Tab = "ringkasan" | "katalog";

async function fetchAdminBooks(): Promise<AdminBook[]> {
  try {
    const json = await (await fetch("/api/books?role=librarian")).json();
    return json.success ? json.data : [];
  } catch {
    return [];
  }
}

export default function DashboardPage() {
  const router = useRouter();
  const session = useSession();
  const allowed = !!session && isLibrarian(session.role);

  const [tab, setTab] = useState<Tab>("ringkasan");
  const [monitoring, setMonitoring] = useState<Monitoring | null>(null);
  const [loadingMonitoring, setLoadingMonitoring] = useState(true);
  const [books, setBooks] = useState<AdminBook[] | null>(null);

  const loadMonitoring = useCallback(() => {
    getModelMonitoringStats()
      .then(setMonitoring)
      .catch(() => {}) // kerangka tetap tampil; "Muat ulang" bisa dicoba lagi
      .finally(() => setLoadingMonitoring(false));
  }, []);

  const loadBooks = useCallback(() => {
    fetchAdminBooks().then(setBooks);
  }, []);

  // Dashboard hanya untuk pustakawan; selain itu kembali ke Beranda.
  useEffect(() => {
    if (session === undefined) return;
    if (!allowed) {
      router.replace("/");
      return;
    }
    loadMonitoring();
    loadBooks();
  }, [session, allowed, router, loadMonitoring, loadBooks]);

  if (!allowed) return null;

  const refreshMonitoring = () => {
    setLoadingMonitoring(true);
    loadMonitoring();
  };

  const refreshAll = () => {
    loadBooks();
    loadMonitoring();
  };

  return (
    <div className="w-full">
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-dots opacity-70" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-0 pt-10 sm:px-6">
          <p className="text-sm font-medium text-highlight">Pustakawan</p>
          <h1 className="mt-1 font-serif text-4xl font-medium tracking-tight text-foreground sm:text-5xl">Dashboard</h1>
          <p className="mt-2 text-muted">Pantau pemakaian asisten AI dan kelola buku di koleksi.</p>
          <Tabs<Tab>
            className="mt-8 border-b-0"
            tabs={[
              { value: "ringkasan", label: "Ringkasan" },
              { value: "katalog", label: "Katalog dan unggah buku" },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
        {tab === "ringkasan" ? (
          <>
            <StatCards data={monitoring} />
            {monitoring && monitoring.ragChatLogs.length > 0 && (
              <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
                <h2 className="font-serif text-2xl font-medium text-foreground">Latensi jawaban terakhir</h2>
                <p className="mb-4 mt-1 text-sm text-muted">Waktu respons {Math.min(12, monitoring.ragChatLogs.length)} pertanyaan terakhir, dalam detik.</p>
                <LatencyChart logs={monitoring.ragChatLogs} />
              </section>
            )}
            <ObservabilityPanel data={monitoring} loading={loadingMonitoring} onRefresh={refreshMonitoring} />
          </>
        ) : (
          <div className="space-y-8">
            <BooksTable books={books} onChange={refreshAll} />
            <UploadForm onDone={refreshAll} />
          </div>
        )}
      </div>
    </div>
  );
}
