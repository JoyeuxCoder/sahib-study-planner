import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";

export const GET = withAuth(async (req: NextRequest) => {
  await initDb();

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (date) {
    const result = await db.execute({
      sql: `SELECT b.*, s.name as subject_name, s.colour as subject_colour
            FROM block b
            JOIN subject s ON b.subject_id = s.id
            WHERE b.date = ?
            ORDER BY b.start_time ASC`,
      args: [date],
    });
    return NextResponse.json(result.rows);
  }

  if (from && to) {
    const result = await db.execute({
      sql: `SELECT b.*, s.name as subject_name, s.colour as subject_colour
            FROM block b
            JOIN subject s ON b.subject_id = s.id
            WHERE b.date >= ? AND b.date <= ?
            ORDER BY b.date ASC, b.start_time ASC`,
      args: [from, to],
    });
    return NextResponse.json(result.rows);
  }

  return NextResponse.json(
    { error: "Provide ?date=YYYY-MM-DD or ?from=YYYY-MM-DD&to=YYYY-MM-DD" },
    { status: 400 }
  );
});

export const POST = withAuth(async (req: NextRequest) => {
  await initDb();

  const { subject_id, date, start_time, end_time } = await req.json();
  if (!subject_id || !date || !start_time || !end_time) {
    return NextResponse.json(
      { error: "subject_id, date, start_time, and end_time are required" },
      { status: 400 }
    );
  }

  const id = uuid();
  await db.execute({
    sql: "INSERT INTO block (id, subject_id, date, start_time, end_time) VALUES (?, ?, ?, ?, ?)",
    args: [id, subject_id, date, start_time, end_time],
  });

  return NextResponse.json({ id, subject_id, date, start_time, end_time, completed: 0 });
});
