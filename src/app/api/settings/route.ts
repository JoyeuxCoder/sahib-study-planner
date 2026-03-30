import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";

export const GET = withAuth(async () => {
  await initDb();

  const result = await db.execute(
    "SELECT block_duration_minutes, daily_block_count, study_start_time, break_duration_minutes, exam_start_date, setup_complete FROM user WHERE id = 1"
  );

  if (result.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json(result.rows[0]);
});

export const PUT = withAuth(async (req: NextRequest) => {
  await initDb();

  const body = await req.json();
  const fields: string[] = [];
  const args: (string | number)[] = [];

  if (body.block_duration_minutes !== undefined) {
    fields.push("block_duration_minutes = ?");
    args.push(body.block_duration_minutes);
  }
  if (body.daily_block_count !== undefined) {
    fields.push("daily_block_count = ?");
    args.push(body.daily_block_count);
  }
  if (body.study_start_time !== undefined) {
    fields.push("study_start_time = ?");
    args.push(body.study_start_time);
  }
  if (body.break_duration_minutes !== undefined) {
    fields.push("break_duration_minutes = ?");
    args.push(body.break_duration_minutes);
  }
  if (body.exam_start_date !== undefined) {
    fields.push("exam_start_date = ?");
    args.push(body.exam_start_date);
  }
  if (body.setup_complete !== undefined) {
    fields.push("setup_complete = ?");
    args.push(body.setup_complete ? 1 : 0);
  }

  if (fields.length === 0) {
    return NextResponse.json(
      { error: "No fields to update" },
      { status: 400 }
    );
  }

  args.push(1);
  await db.execute({
    sql: `UPDATE user SET ${fields.join(", ")} WHERE id = ?`,
    args,
  });

  const result = await db.execute(
    "SELECT block_duration_minutes, daily_block_count, study_start_time, break_duration_minutes, exam_start_date, setup_complete FROM user WHERE id = 1"
  );

  return NextResponse.json(result.rows[0]);
});
