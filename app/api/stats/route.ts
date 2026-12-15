import { NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const totalBooks = await prisma.book.count();
    
    const readsObj = await prisma.book.aggregate({
      _sum: {
        reads: true,
      },
    });
    const totalReads = readsObj._sum.reads || 0;

    const totalQueries = await prisma.logEvent.count({
      where: {
        eventType: "ai_query",
      },
    });

    const activeMembers = await prisma.user.count({
      where: {
        isBlocked: false,
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        totalBooks,
        totalReads,
        totalQueries,
        activeMembers,
      },
    });
  } catch (error: any) {
    console.error("GET /api/stats error:", error);
    return NextResponse.json(
      { success: false, message: "Gagal memuat statistik." },
      { status: 500 }
    );
  }
}
