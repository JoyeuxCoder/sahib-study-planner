import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { verifyPassword, createToken } from "@/lib/auth";

export async function POST(req: NextRequest) {
  await initDb();

  const { password } = await req.json();
  if (!password || typeof password !== "string") {
    return NextResponse.json({ error: "Password is required" }, { status: 400 });
  }

  const result = await db.execute("SELECT password_hash, setup_complete FROM user WHERE id = 1");
  if (result.rows.length === 0) {
    return NextResponse.json({ error: "No user found. Please set up first." }, { status: 404 });
  }

  const user = result.rows[0];
  const valid = await verifyPassword(password, user.password_hash as string);
  if (!valid) {
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }

  const token = await createToken();
  const response = NextResponse.json({
    success: true,
    setupComplete: Boolean(user.setup_complete),
  });
  response.cookies.set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  });

  return response;
}
