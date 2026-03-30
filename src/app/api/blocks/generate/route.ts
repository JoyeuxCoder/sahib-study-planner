import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";
import { calculateRecommendedBlocks } from "@/lib/recommendations";
import { generateDayBlocks, distributeWeeklyBlocks } from "@/lib/schedule";

export const POST = withAuth(async (req: NextRequest) => {
  await initDb();

  const { startDate, endDate } = await req.json();
  if (!startDate || !endDate) {
    return NextResponse.json(
      { error: "startDate and endDate are required" },
      { status: 400 }
    );
  }

  // Get user settings
  const userResult = await db.execute(
    "SELECT block_duration_minutes, daily_block_count, study_start_time, break_duration_minutes FROM user WHERE id = 1"
  );
  if (userResult.rows.length === 0) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }
  const user = userResult.rows[0];
  const dailyBlockCount = user.daily_block_count as number;
  const totalWeeklyBlocks = dailyBlockCount * 7;

  // Get all subjects
  const subjectsResult = await db.execute(
    "SELECT id, confidence, manual_block_adjustment FROM subject ORDER BY confidence ASC"
  );
  if (subjectsResult.rows.length === 0) {
    return NextResponse.json(
      { error: "No subjects found. Add subjects first." },
      { status: 400 }
    );
  }

  const subjects = subjectsResult.rows.map((s) => ({
    id: s.id as string,
    confidence: s.confidence as number,
    manual_block_adjustment: (s.manual_block_adjustment as number) || 0,
  }));

  // Calculate recommended blocks per week per subject
  const recommended = calculateRecommendedBlocks(subjects, totalWeeklyBlocks);

  // Calculate effective weekly blocks per subject
  const weeklyAllocations = subjects.map((s) => ({
    subjectId: s.id,
    blocksPerWeek: Math.max(
      0,
      (recommended[s.id] || 0) + s.manual_block_adjustment
    ),
  }));

  // Distribute across the week with maximum diversity per day
  const weekDistribution = distributeWeeklyBlocks(
    weeklyAllocations,
    dailyBlockCount
  );

  // Delete future incomplete blocks in the date range
  await db.execute({
    sql: `DELETE FROM block WHERE date >= ? AND date <= ? AND completed = 0`,
    args: [startDate, endDate],
  });

  const config = {
    studyStartTime: user.study_start_time as string,
    blockDurationMinutes: user.block_duration_minutes as number,
    breakDurationMinutes: user.break_duration_minutes as number,
  };

  let totalGenerated = 0;
  const current = new Date(startDate + "T00:00:00");
  const end = new Date(endDate + "T00:00:00");

  while (current <= end) {
    const dateStr = current.toISOString().split("T")[0];
    const dayOfWeek = current.getDay(); // 0=Sun ... 6=Sat

    // Check how many completed blocks already exist for this day
    const existingResult = await db.execute({
      sql: "SELECT COUNT(*) as count FROM block WHERE date = ? AND completed = 1",
      args: [dateStr],
    });
    const existingCompleted = (existingResult.rows[0].count as number) || 0;
    const slotsAvailable = dailyBlockCount - existingCompleted;

    if (slotsAvailable > 0) {
      // Get the pre-distributed allocations for this day of the week
      const dayAllocations = weekDistribution[dayOfWeek] || [];

      // Cap to available slots
      const totalNeeded = dayAllocations.reduce(
        (sum, a) => sum + a.blocksPerDay,
        0
      );
      const capped = dayAllocations.map((a) => ({ ...a }));

      if (totalNeeded > slotsAvailable) {
        const scale = slotsAvailable / totalNeeded;
        let assigned = 0;
        for (let i = 0; i < capped.length; i++) {
          if (i === capped.length - 1) {
            capped[i].blocksPerDay = slotsAvailable - assigned;
          } else {
            capped[i].blocksPerDay = Math.round(capped[i].blocksPerDay * scale);
            assigned += capped[i].blocksPerDay;
          }
        }
      }

      const filtered = capped.filter((a) => a.blocksPerDay > 0);

      if (filtered.length > 0) {
        const blocks = generateDayBlocks(dateStr, filtered, config);

        for (const block of blocks) {
          await db.execute({
            sql: "INSERT INTO block (id, subject_id, date, start_time, end_time) VALUES (?, ?, ?, ?, ?)",
            args: [
              block.id,
              block.subject_id,
              block.date,
              block.start_time,
              block.end_time,
            ],
          });
          totalGenerated++;
        }
      }
    }

    current.setDate(current.getDate() + 1);
  }

  return NextResponse.json({
    success: true,
    blocksGenerated: totalGenerated,
  });
});
