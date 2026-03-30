import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";

function extractId(req: NextRequest): string {
  const segments = new URL(req.url).pathname.split("/");
  // /api/subjects/[id] -> last segment is the id
  return segments[segments.length - 1];
}

export const PUT = withAuth(async (req: NextRequest) => {
  await initDb();

  const id = extractId(req);
  const body = await req.json();

  const fields: string[] = [];
  const args: (string | number)[] = [];

  if (body.name !== undefined) {
    fields.push("name = ?");
    args.push(body.name);
  }
  if (body.confidence !== undefined) {
    if (body.confidence < 1 || body.confidence > 5) {
      return NextResponse.json(
        { error: "Confidence must be between 1 and 5" },
        { status: 400 }
      );
    }
    fields.push("confidence = ?");
    args.push(body.confidence);
  }
  if (body.manual_block_adjustment !== undefined) {
    fields.push("manual_block_adjustment = ?");
    args.push(body.manual_block_adjustment);
  }

  if (fields.length === 0) {
    return NextResponse.json(
      { error: "No fields to update" },
      { status: 400 }
    );
  }

  args.push(id);
  await db.execute({
    sql: `UPDATE subject SET ${fields.join(", ")} WHERE id = ?`,
    args,
  });

  const result = await db.execute({
    sql: "SELECT * FROM subject WHERE id = ?",
    args: [id],
  });

  if (result.rows.length === 0) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  return NextResponse.json(result.rows[0]);
});

export const DELETE = withAuth(async (req: NextRequest) => {
  await initDb();

  const id = extractId(req);

  const existing = await db.execute({
    sql: "SELECT id FROM subject WHERE id = ?",
    args: [id],
  });

  if (existing.rows.length === 0) {
    return NextResponse.json({ error: "Subject not found" }, { status: 404 });
  }

  await db.execute({
    sql: "DELETE FROM subject WHERE id = ?",
    args: [id],
  });

  return NextResponse.json({ success: true });
});
