import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import fs from "fs";
import path from "path";
import { supabase } from "../../../lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const bookId = searchParams.get("bookId");
    const userId = searchParams.get("userId");

    if (!bookId) {
      return NextResponse.json(
        { success: false, message: "ID Buku diperlukan." },
        { status: 400 }
      );
    }

    // 1. Fetch book details
    const book = await prisma.book.findUnique({
      where: { id: Number(bookId) },
    });

    if (!book) {
      return NextResponse.json(
        { success: false, message: "Buku tidak ditemukan." },
        { status: 404 }
      );
    }

    // 2. Hanya pengguna yang sudah masuk (role apa pun) yang boleh mengunduh.
    const user = userId && userId !== "undefined"
      ? await prisma.user.findUnique({ where: { id: userId } })
      : null;

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Silakan masuk untuk mengunduh buku." },
        { status: 401 }
      );
    }

    // 3. Locate the file on disk, or in Supabase Storage if configured
    const filePath = path.join(process.cwd(), "public", "books", `book-${bookId}.pdf`);
    let fileBuffer: Buffer;

    if (fs.existsSync(filePath)) {
      fileBuffer = fs.readFileSync(filePath);
    } else if (supabase) {
      try {
        console.log(`Local file not found. Fetching book-${bookId}.pdf from Supabase Storage...`);
        const { data, error } = await supabase.storage
          .from("books")
          .download(`book-${bookId}.pdf`);

        if (error || !data) {
          throw new Error(error?.message || "File not found in Supabase Storage");
        }

        const arrayBuffer = await data.arrayBuffer();
        fileBuffer = Buffer.from(arrayBuffer);
      } catch (supErr: any) {
        console.error("Failed to fetch from Supabase Storage:", supErr);
        return NextResponse.json(
          { success: false, message: "Berkas PDF belum tersedia." },
          { status: 404 }
        );
      }
    } else {
      return NextResponse.json(
        { success: false, message: "Berkas PDF belum tersedia." },
        { status: 404 }
      );
    }

    // 5. Build friendly download filename
    const sanitizedTitle = book.judul.replace(/[^a-zA-Z0-9]/g, "_");
    const downloadName = `${sanitizedTitle}.pdf`;

    // 6. Return standard file stream response with attachment headers
    return new Response(fileBuffer as any, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${downloadName}"`,
      },
    });

  } catch (error: any) {
    console.error("GET /api/books/download error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Gagal mengunduh berkas PDF." },
      { status: 500 }
    );
  }
}
