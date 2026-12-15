// ============================================================
// API Route: POST /api/auth/register
// ============================================================

import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function POST(request: Request) {
  try {
    // Role dari request diabaikan: pendaftar selalu jadi "member".
    // Role "librarian" hanya diberikan lewat seed/database.
    const { name, email, password } = await request.json();

    // ── Validate required fields ──
    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, message: "Nama, email, dan password harus diisi." },
        { status: 400 }
      );
    }

    // ── Validate email format ──
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, message: "Format email tidak valid." },
        { status: 400 }
      );
    }

    // ── Validate password length ──
    if (password.length < 8) {
      return NextResponse.json(
        { success: false, message: "Password minimal 8 karakter." },
        { status: 400 }
      );
    }

    // ── Check for duplicate email ──
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { success: false, message: "Email sudah terdaftar. Silakan gunakan email lain atau login." },
        { status: 409 }
      );
    }

    // ── Create user in database ──
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password, // In production, hash this with bcrypt
        role: "member",
      },
    });

    // ── Return success with user data ──
    const token = `jwt-token-${user.id}-${user.role}`;

    return NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatarUrl: user.avatarUrl,
        },
        token,
      },
    });
  } catch (error) {
    console.error("POST /api/auth/register error:", error);
    return NextResponse.json(
      { success: false, message: "Terjadi kesalahan sistem." },
      { status: 500 }
    );
  }
}
