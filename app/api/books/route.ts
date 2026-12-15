// ============================================================
// API Route: GET /api/books & POST /api/books
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";
import * as fs from "fs";
import * as path from "path";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const kategori = searchParams.get("kategori");
    const role = searchParams.get("role") || "guest";
    const isLibrarian = role === "librarian";

    if (id) {
      const book = await prisma.book.findUnique({
        where: { id: Number(id) },
      });
      if (book) {
        // Tamu hanya mendapat sebagian isi; pengguna yang masuk mendapat isi penuh.
        if (role === "guest") {
          const sliceCount = Math.max(1, Math.ceil(book.konten.length * 0.5));
          book.konten = book.konten.slice(0, sliceCount);
        }
      }
      return NextResponse.json({ success: true, data: book });
    }

    const books = await prisma.book.findMany({
      where: {
        ...(isLibrarian ? {} : { isPublished: true }),
        ...(kategori && kategori !== "Semua" ? { kategori } : {}),
      },
      include: {
        _count: {
          select: { chunks: true },
        },
      },
      orderBy: {
        reads: "desc",
      },
    });

    return NextResponse.json({ success: true, data: books });
  } catch (error) {
    console.error("GET /api/books error:", error);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan internal server." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, judul, penulis, kategori, cover, type, sinopsisAI, status, isPublished } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID buku diperlukan." },
        { status: 400 }
      );
    }

    const updateData: any = {};
    if (judul !== undefined) updateData.judul = judul;
    if (penulis !== undefined) updateData.penulis = penulis;
    if (kategori !== undefined) updateData.kategori = kategori;
    if (cover !== undefined) updateData.cover = cover;
    if (type !== undefined) updateData.type = type;
    if (sinopsisAI !== undefined) updateData.sinopsisAI = sinopsisAI;
    if (status !== undefined) updateData.status = status;
    if (isPublished !== undefined) updateData.isPublished = isPublished;

    const updatedBook = await prisma.book.update({
      where: { id: Number(id) },
      data: updateData,
    });

    return NextResponse.json({ success: true, data: updatedBook });
  } catch (error) {
    console.error("PUT /api/books error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memperbarui data buku." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { judul, penulis, kategori, cover, type, sinopsisAI } = body;

    if (!judul || !penulis || !kategori || !type || !sinopsisAI) {
      return NextResponse.json(
        { success: false, message: "Data buku tidak lengkap." },
        { status: 400 }
      );
    }

    const newBook = await prisma.book.create({
      data: {
        judul,
        penulis,
        kategori,
        cover: cover || "",
        type,
        sinopsisAI,
        hargaCetak: 0, // kolom lama, tidak dipakai lagi
        konten: body.konten || ["Bab 1: Pendahuluan"],
      },
    });

    return NextResponse.json({ success: true, data: newBook });
  } catch (error) {
    console.error("POST /api/books error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menyimpan buku baru." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { success: false, message: "ID buku tidak diberikan." },
        { status: 400 }
      );
    }

    const bookId = Number(id);

    // 1. Delete files from disk if they exist
    try {
      const pdfPath = path.join(process.cwd(), "public", "books", `book-${bookId}.pdf`);
      if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
      
      const coverPath = path.join(process.cwd(), "public", "covers", `book-${bookId}.png`);
      if (fs.existsSync(coverPath)) fs.unlinkSync(coverPath);
    } catch (err) {
      console.warn("Could not delete book files from disk:", err);
    }

    // 2. Delete book from database (cascades to BookChunk vectors)
    await prisma.book.delete({
      where: { id: bookId },
    });

    return NextResponse.json({ success: true, message: "Buku berhasil dihapus." });
  } catch (error) {
    console.error("DELETE /api/books error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal menghapus buku dari database." },
      { status: 500 }
    );
  }
}
