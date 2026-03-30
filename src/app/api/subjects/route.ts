import { NextRequest, NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";
import { calculateRecommendedBlocks } from "@/lib/recommendations";

const COLOUR_PALETTE = [
  "#e8729a",
  "#7c83ff",
  "#a8d8b9",
  "#f4a0c0",
  "#ffb74d",
  "#80cbc4",
  "#ce93d8",
  "#90a4ae",
];

export const GET = withAuth(async () => {
  await initDb();

  const subjects = await db.execute(
    "SELECT * FROM subject ORDER BY confidence ASC"
  );

  const userResult = await db.execute(
    "SELECT daily_block_count FROM user WHERE id = 1"
  );
  const dailyBlockCount =
    userResult.rows.length > 0
      ? (userResult.rows[0].daily_block_count as number)
      : 4;
  const totalWeeklyBlocks = dailyBlockCount * 7;

  const subjectList = subjects.rows.map((s) => ({
    id: s.id as string,
    confidence: s.confidence as number,
  }));

  const recommended = calculateRecommendedBlocks(subjectList, totalWeeklyBlocks);

  const result = subjects.rows.map((s) => ({
    ...s,
    recommended_blocks_per_week: recommended[s.id as string] || 0,
  }));

  return NextResponse.json(result);
});

export const POST = withAuth(async (req: NextRequest) => {
  await initDb();

  const { name, confidence } = await req.json();
  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }
  if (!confidence || confidence < 1 || confidence > 5) {
    return NextResponse.json(
      { error: "Confidence must be between 1 and 5" },
      { status: 400 }
    );
  }

  // Count existing subjects to determine colour index
  const countResult = await db.execute("SELECT COUNT(*) as count FROM subject");
  const count = (countResult.rows[0].count as number) || 0;
  const colour = COLOUR_PALETTE[count % COLOUR_PALETTE.length];

  const id = uuid();
  await db.execute({
    sql: "INSERT INTO subject (id, name, confidence, colour) VALUES (?, ?, ?, ?)",
    args: [id, name, confidence, colour],
  });

  const result = await db.execute({
    sql: "SELECT * FROM subject WHERE id = ?",
    args: [id],
  });

  return NextResponse.json(result.rows[0], { status: 201 });
});
