# Bacain

Perpustakaan digital dengan asisten baca berbasis LLM. Anggota bisa membaca buku PDF dan bertanya tentang isinya. Jawaban disusun dengan RAG: pertanyaan dicocokkan dengan potongan teks buku lewat pencarian vektor (PostgreSQL + pgvector), lalu model AI menyusun jawaban dari potongan itu beserta sumbernya.

Semua fitur gratis untuk akun yang sudah masuk. Tidak ada sistem langganan atau kuota.

## Peran

| Peran | Bisa apa |
| --- | --- |
| Tamu | Melihat Beranda, Katalog, dan detail buku |
| Anggota | Membaca PDF, Tanya AI (semua buku atau satu buku), Asisten Baca, unduh PDF |
| Pustakawan | Semua fitur anggota, plus Dashboard: telemetri RAG, unggah dan kelola buku |

Pendaftaran dari halaman Daftar selalu membuat akun Anggota.

## Menjalankan secara lokal (Windows)

Kebutuhan: Node.js 20+, Docker Desktop.

> PowerShell memblokir `npm.ps1`, jadi pakai `npm.cmd` dan `npx.cmd`.

1. Buka Docker Desktop, lalu jalankan database (PostgreSQL 16 + pgvector):
   ```bash
   docker compose up -d
   ```
2. Salin `.env.example` menjadi `.env`, lalu isi `OPENAI_API_KEY`. `GEMINI_API_KEY` opsional; model Gemini hanya muncul kalau kuncinya diisi. Jangan commit `.env`.
3. Pasang dependensi dan siapkan database (langkah `db push` dan `db seed` cukup sekali di awal):
   ```bash
   npm.cmd install
   npx.cmd prisma db push
   npx.cmd prisma generate
   npx.cmd prisma db seed
   ```
4. Jalankan aplikasi:
   ```bash
   npm.cmd run dev
   ```
   Buka http://localhost:3000.

Setelah setup awal, cukup `docker compose up -d` lalu `npm.cmd run dev`.

### Akun demo

| Peran | Email | Password |
| --- | --- | --- |
| Pustakawan | admin@bacain.com | admin123 |
| Anggota | anggota@bacain.com | anggota123 |

Akun ini juga bisa diisi otomatis dari kotak "Akun demo" di halaman Masuk.

### Menambah buku

- Dari aplikasi: masuk sebagai Pustakawan, buka Dashboard, tab "Katalog dan unggah buku". PDF diekstrak, diunggah, lalu dibuatkan embedding. Buku baru berstatus draf dan baru tampil di katalog setelah diterbitkan.
- Dari skrip: taruh PDF di `data/pdfs/`, lalu jalankan `npx.cmd tsx scripts/ingest-pdfs.ts`. Skrip ini tidak menyalin PDF ke `public/books/`. Supaya bisa dibaca di aplikasi, salin berkasnya ke `public/books/book-<id>.pdf`.

## Troubleshooting

- Tampilan atau CSS tidak berubah setelah pindah branch: hentikan server dev, hapus folder `.next`, lalu jalankan `npm.cmd run dev` lagi.
- Error koneksi database: pastikan Docker Desktop terbuka dan container `bacain-db` berjalan (`docker ps`).

## Struktur singkat

- `app/` — halaman (App Router) dan API (`app/api/`)
- `app/components/` — komponen bersama: header, chat (`chat/`), komponen dasar (`ui/`)
- `app/dashboard/_components/` — bagian-bagian Dashboard pustakawan
- `app/globals.css` — token warna (mode terang dan gelap) dan gaya dasar
- `prisma/` — skema database dan seed

## Batasan yang diketahui

- Sesi login disimpan di `localStorage` tanpa token server, dan password di database belum di-hash. Belum layak untuk produksi.
- Nilai faithfulness di telemetri masih acak di sisi server, jadi tidak ditampilkan di Dashboard.
- Retrieval selalu memakai pencarian vektor (dense). Belum ada mode hybrid.
- "Potongan ke-n" pada sumber jawaban adalah urutan potongan teks, bukan nomor halaman PDF.
