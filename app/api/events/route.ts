import { NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { userId, bookId, eventType, metadata } = body;

    if (!userId || !eventType) {
      return NextResponse.json(
        { success: false, message: "User ID dan Event Type diperlukan." },
        { status: 400 }
      );
    }

    // 1. Create LogEvent in database
    const newLog = await prisma.logEvent.create({
      data: {
        userId,
        eventType,
        bookId: bookId ? Number(bookId) : null,
        metadata: metadata || undefined,
      },
    });

    // 2. Increment reads/downloads counter in Book if applicable
    if (bookId && (eventType === "book_read" || eventType === "book_download")) {
      const fieldToIncrement = eventType === "book_read" ? "reads" : "downloads";
      
      await prisma.book.update({
        where: { id: Number(bookId) },
        data: {
          [fieldToIncrement]: {
            increment: 1,
          },
        },
      });
    }

    return NextResponse.json({ success: true, data: newLog });
  } catch (error: any) {
    console.error("POST /api/events error:", error);
    return NextResponse.json(
      { success: false, message: error.message || "Gagal menyimpan event log." },
      { status: 500 }
    );
  }
}
