import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { withAuth } from "@/lib/middleware";

async function handlePut(req: NextRequest) {
  await initDb();

  const { currentPassword, newPassword } = await req.json();
  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { error: "Both currentPassword and newPassword are required" },
      { status: 400 }
    );
  }

  if (typeof newPassword !== "string" || newPassword.length < 4) {
    return NextResponse.json(
      { error: "New password must be at least 4 characters" },
      { status: 400 }
    );
  }

  const result = await db.execute("SELECT password_hash FROM user WHERE id = 1");
  if (result.rows.length === 0) {
    return NextResponse.json({ error: "No user found" }, { status: 404 });
  }

  const valid = await verifyPassword(currentPassword, result.rows[0].password_hash as string);
  if (!valid) {
    return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 });
  }

  const newHash = await hashPassword(newPassword);
  await db.execute({
    sql: "UPDATE user SET password_hash = ? WHERE id = 1",
    args: [newHash],
  });

  return NextResponse.json({ success: true });
}

export const PUT = withAuth(handlePut);
