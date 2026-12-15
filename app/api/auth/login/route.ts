// ============================================================
// API Route: POST /api/auth/login
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { normalizeRole } from "../../../lib/roles";

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json(
        { success: false, message: "Email dan password harus diisi." },
        { status: 400 }
      );
    }

    // Find user in PostgreSQL database
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User tidak ditemukan." },
        { status: 401 }
      );
    }

    // In a production app, verify hashed passwords (e.g., using bcrypt)
    // For this blueprint, we check plain text matching
    if (user.password !== password) {
      return NextResponse.json(
        { success: false, message: "Password salah." },
        { status: 401 }
      );
    }

    if (user.isBlocked) {
      return NextResponse.json(
        { success: false, message: "Akun Anda diblokir oleh admin." },
        { status: 403 }
      );
    }

    // Role lama dari era langganan dinormalisasi jadi "member".
    const role = normalizeRole(user.role) ?? "member";

    // Generate response token (mock JWT token for simplicity)
    const token = `jwt-token-${user.id}-${role}`;

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role,
          avatarUrl: user.avatarUrl,
        },
        token,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/login error:", error);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan sistem." },
      { status: 500 }
    );
  }
}
