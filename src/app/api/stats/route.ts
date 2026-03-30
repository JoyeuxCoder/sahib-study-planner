import { NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";

export const GET = withAuth(async () => {
  await initDb();

  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];

  // Calculate Monday of this week
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon, ...
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(today);
  monday.setDate(today.getDate() + mondayOffset);
  const mondayStr = monday.toISOString().split("T")[0];

  // Sunday of this week
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  const sundayStr = sunday.toISOString().split("T")[0];

  // Today's blocks
  const todayResult = await db.execute({
    sql: `SELECT
            COUNT(*) as total,
            SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed
          FROM block WHERE date = ?`,
    args: [todayStr],
  });
  const blocksCompletedToday =
    (todayResult.rows[0].completed as number) || 0;
  const blocksTotalToday = (todayResult.rows[0].total as number) || 0;

  // Weekly blocks
  const weekResult = await db.execute({
    sql: `SELECT
            COUNT(*) as total,
            SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed
          FROM block WHERE date >= ? AND date <= ?`,
    args: [mondayStr, sundayStr],
  });
  const weeklyCompleted = (weekResult.rows[0].completed as number) || 0;
  const weeklyTotal = (weekResult.rows[0].total as number) || 0;

  // Streak
  const streakResult = await db.execute(
    "SELECT current, longest FROM streak WHERE id = 1"
  );
  const streak = {
    current: (streakResult.rows[0]?.current as number) || 0,
    longest: (streakResult.rows[0]?.longest as number) || 0,
  };

  // Exam countdown
  const userResult = await db.execute(
    "SELECT exam_start_date FROM user WHERE id = 1"
  );
  let examCountdownDays: number | null = null;
  if (userResult.rows.length > 0 && userResult.rows[0].exam_start_date) {
    const examDate = new Date(
      (userResult.rows[0].exam_start_date as string) + "T00:00:00"
    );
    const diffMs = examDate.getTime() - today.getTime();
    examCountdownDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  }

  return NextResponse.json({
    blocksCompletedToday,
    blocksTotalToday,
    weeklyCompleted,
    weeklyTotal,
    streak,
    examCountdownDays,
  });
});
