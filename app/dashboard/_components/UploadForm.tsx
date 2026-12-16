"use client";

import { useState, type FormEvent } from "react";
import { Check, FileUp, Upload } from "lucide-react";
import { processBookAI, showNotificationPopup, updateBookMetadata } from "../../services/api";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import { Spinner } from "../../components/ui/Spinner";

// Urutan sesuai proses sebenarnya: teks diekstrak di browser, lalu diunggah,
// lalu server membuat embedding lewat aksi re-index.
const STEPS = ["Mengekstrak teks PDF", "Mengunggah ke server", "Membuat embedding", "Selesai"];

/* eslint-disable @typescript-eslint/no-explicit-any -- pdf.js dimuat dari CDN tanpa tipe */
function loadPdfJs(): Promise<any> {
  const w = window as any;
  if (w.pdfjsLib) return Promise.resolve(w.pdfjsLib);
  const base = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174";
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = `${base}/pdf.min.js`;
    s.onload = () => {
      w.pdfjsLib.GlobalWorkerOptions.workerSrc = `${base}/pdf.worker.min.js`;
      resolve(w.pdfjsLib);
    };
    s.onerror = () => reject(new Error("Gagal memuat pembaca PDF."));
    document.head.appendChild(s);
  });
}

async function extractPdf(file: File) {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;

  // Halaman pertama dirender jadi gambar sampul.
  const first = await pdf.getPage(1);
  const viewport = first.getViewport({ scale: 1 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  let cover: Blob | null = null;
  if (ctx) {
    await first.render({ canvasContext: ctx, viewport }).promise;
    cover = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  }

  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    text += content.items.map((it: any) => it.str).join(" ") + "\n\n";
  }
  return { text, cover };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function UploadForm({ onDone }: { onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState({ judul: "", penulis: "", kategori: "" });
  const [step, setStep] = useState(-1); // -1 = belum mulai

  const busy = step >= 0 && step < STEPS.length - 1;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    try {
      setStep(0);
      const { text, cover } = await extractPdf(file);

      setStep(1);
      const form = new FormData();
      form.append("pdf", file);
      form.append("text", text);
      if (cover) form.append("cover", cover, "cover.png");
      const res = await fetch("/api/books/upload", { method: "POST", body: form });
      if (res.status === 413) throw new Error("PDF terlalu besar. Batas unggahan di Vercel sekitar 4,5 MB.");
      const json = await res.json();
      if (!json.success) throw new Error(json.message || "Unggahan gagal.");
      const id: number = json.data.id;

      // Isian manual menimpa metadata hasil ekstraksi AI.
      const overrides = Object.fromEntries(Object.entries(meta).filter(([, v]) => v.trim()));
      if (Object.keys(overrides).length) await updateBookMetadata({ id, ...overrides });

      setStep(2);
      await processBookAI(id, "re-index");

      setStep(3);
      showNotificationPopup("Buku ditambahkan", `"${overrides.judul ?? json.data.judul}" siap diterbitkan.`, "success");
      setFile(null);
      setMeta({ judul: "", penulis: "", kategori: "" });
      onDone();
    } catch (err) {
      setStep(-1);
      showNotificationPopup("Gagal memproses PDF", err instanceof Error ? err.message : "Silakan coba lagi.", "error");
      onDone();
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
      <h2 className="font-serif text-2xl font-medium text-foreground">Unggah buku</h2>
      <p className="mt-1 text-sm text-muted">Judul, penulis, dan kategori yang dikosongkan diisi otomatis oleh AI dari isi PDF.</p>

      <form onSubmit={submit} className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-surface-muted px-4 py-8 text-center transition-colors hover:border-accent">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent">
            <FileUp size={20} aria-hidden />
          </span>
          <span className="text-sm font-medium text-foreground">{file ? file.name : "Pilih berkas PDF"}</span>
          <span className="text-xs text-muted">{file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : "Klik untuk memilih"}</span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setStep(-1);
            }}
          />
        </label>

        <div className="space-y-4">
        {(["judul", "penulis", "kategori"] as const).map((k) => (
          <div key={k}>
            <label htmlFor={`up-${k}`} className="mb-1.5 block text-sm font-medium text-foreground">
              {k[0].toUpperCase() + k.slice(1)} <span className="font-normal text-muted">(opsional)</span>
            </label>
            <Input id={`up-${k}`} value={meta[k]} disabled={busy} onChange={(e) => setMeta({ ...meta, [k]: e.target.value })} />
          </div>
        ))}
        </div>

        {step >= 0 && (
          <ol className="space-y-2 rounded-xl border border-border p-4 md:col-span-2" aria-live="polite">
            {STEPS.map((label, i) => {
              const done = i < step || step === STEPS.length - 1;
              const current = i === step && !done;
              return (
                <li key={label} className={`flex items-center gap-2.5 text-sm ${done || current ? "text-foreground" : "text-muted"}`}>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full ${
                      done ? "bg-accent text-accent-foreground" : current ? "" : "border border-border"
                    }`}
                  >
                    {done ? <Check size={12} aria-hidden /> : current ? <Spinner /> : null}
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>
        )}

        <Button type="submit" variant="primary" disabled={!file || busy} className="h-11 w-full rounded-lg md:col-span-2">
          <Upload size={16} aria-hidden />
          {busy ? "Memproses..." : "Unggah dan proses"}
        </Button>
      </form>
    </section>
  );
}
