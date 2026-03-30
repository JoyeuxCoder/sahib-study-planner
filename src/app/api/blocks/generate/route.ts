import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";
import { calculateRecommendedBlocks } from "@/lib/recommendations";
import { generateDayBlocks } from "@/lib/schedule";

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
  const recommended = calculateRecommendedBlocks(
    subjects,
    totalWeeklyBlocks
  );

  // Calculate effective weekly blocks per subject (recommended + manual adjustment)
  const weeklyAllocations = subjects.map((s) => ({
    subjectId: s.id,
    blocksPerWeek: Math.max(0, (recommended[s.id] || 0) + s.manual_block_adjustment),
  }));

  // Delete future incomplete blocks in the date range
  await db.execute({
    sql: `DELETE FROM block WHERE date >= ? AND date <= ? AND completed = 0`,
    args: [startDate, endDate],
  });

  // Generate blocks day by day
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

    // Check how many completed blocks already exist for this day
    const existingResult = await db.execute({
      sql: "SELECT COUNT(*) as count FROM block WHERE date = ? AND completed = 1",
      args: [dateStr],
    });
    const existingCompleted = (existingResult.rows[0].count as number) || 0;
    const slotsAvailable = dailyBlockCount - existingCompleted;

    if (slotsAvailable > 0) {
      // Distribute weekly allocations into daily allocations
      // Each subject gets blocksPerWeek / 7 per day, distributed round-robin
      const dayOfWeek = current.getDay(); // 0=Sun, 1=Mon, ...

      const dailyAllocations = weeklyAllocations
        .map((wa) => {
          // Distribute blocks across the week: some days get ceil, some get floor
          const basePerDay = Math.floor(wa.blocksPerWeek / 7);
          const extraDays = wa.blocksPerWeek % 7;
          // Give extra blocks to earlier days of the week
          const blocksToday = basePerDay + (dayOfWeek < extraDays ? 1 : 0);
          return {
            subjectId: wa.subjectId,
            blocksPerDay: blocksToday,
          };
        })
        .filter((a) => a.blocksPerDay > 0);

      // Cap total daily blocks at available slots
      const totalDailyBlocks = dailyAllocations.reduce(
        (sum, a) => sum + a.blocksPerDay,
        0
      );
      if (totalDailyBlocks > slotsAvailable) {
        // Scale down proportionally
        const scale = slotsAvailable / totalDailyBlocks;
        let assigned = 0;
        for (let i = 0; i < dailyAllocations.length; i++) {
          if (i === dailyAllocations.length - 1) {
            dailyAllocations[i].blocksPerDay = slotsAvailable - assigned;
          } else {
            dailyAllocations[i].blocksPerDay = Math.round(
              dailyAllocations[i].blocksPerDay * scale
            );
            assigned += dailyAllocations[i].blocksPerDay;
          }
        }
      }

      const filteredAllocations = dailyAllocations.filter(
        (a) => a.blocksPerDay > 0
      );

      if (filteredAllocations.length > 0) {
        const blocks = generateDayBlocks(dateStr, filteredAllocations, config);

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
