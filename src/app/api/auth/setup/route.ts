import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { hashPassword, createToken } from "@/lib/auth";

export async function GET() {
  await initDb();
  const result = await db.execute("SELECT id FROM user WHERE id = 1");
  return NextResponse.json({ exists: result.rows.length > 0 });
}

export async function POST(req: NextRequest) {
  await initDb();

  const { password } = await req.json();
  if (!password || typeof password !== "string" || password.length < 4) {
    return NextResponse.json(
      { error: "Password must be at least 4 characters" },
      { status: 400 }
    );
  }

  // Check if user already exists
  const existing = await db.execute("SELECT id FROM user WHERE id = 1");
  if (existing.rows.length > 0) {
    return NextResponse.json(
      { error: "User already exists. Please log in instead." },
      { status: 409 }
    );
  }

  const hash = await hashPassword(password);
  await db.execute({
    sql: "INSERT INTO user (id, password_hash) VALUES (1, ?)",
    args: [hash],
  });

  const token = await createToken();
  const response = NextResponse.json({ success: true });
  response.cookies.set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });

  return response;
}
