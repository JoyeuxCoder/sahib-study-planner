import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";
import { verifyPassword } from "@/lib/auth";

export const POST = withAuth(async (req: NextRequest) => {
  await initDb();

  const { password } = await req.json();
  if (!password || typeof password !== "string") {
    return NextResponse.json(
      { error: "Password is required" },
      { status: 400 }
    );
  }

  // Verify password
  const userResult = await db.execute(
    "SELECT password_hash FROM user WHERE id = 1"
  );
  if (userResult.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const valid = await verifyPassword(
    password,
    userResult.rows[0].password_hash as string
  );
  if (!valid) {
    return NextResponse.json(
      { error: "Incorrect password" },
      { status: 401 }
    );
  }

  // Delete all blocks, subjects, and reset streak
  await db.batch([
    "DELETE FROM block",
    "DELETE FROM subject",
    "UPDATE streak SET current = 0, longest = 0, last_completed_date = NULL WHERE id = 1",
  ]);

  return NextResponse.json({ success: true });
});
