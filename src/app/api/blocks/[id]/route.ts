import { NextRequest, NextResponse } from "next/server";
import db, { initDb } from "@/lib/db";
import { withAuth } from "@/lib/middleware";

function extractId(req: NextRequest): string {
  const segments = new URL(req.url).pathname.split("/");
  // /api/blocks/[id] -> last segment is the id
  return segments[segments.length - 1];
}

export const PUT = withAuth(async (req: NextRequest) => {
  await initDb();

  const id = extractId(req);
  const body = await req.json();

  // Check block exists
  const existing = await db.execute({
    sql: "SELECT * FROM block WHERE id = ?",
    args: [id],
  });
  if (existing.rows.length === 0) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  const block = existing.rows[0];
  const fields: string[] = [];
  const args: (string | number | null)[] = [];

  // Handle completion toggle
  if (body.completed !== undefined) {
    const nowCompleted = body.completed ? 1 : 0;
    fields.push("completed = ?");
    args.push(nowCompleted);
    fields.push("completed_at = ?");
    args.push(body.completed ? new Date().toISOString() : null);
  }

  // Handle notes update
  if (body.notes !== undefined) {
    fields.push("notes = ?");
    args.push(body.notes);
  }

  // Handle subject swap
  if (body.subject_id !== undefined) {
    fields.push("subject_id = ?");
    args.push(body.subject_id);
  }

  if (fields.length === 0) {
    return NextResponse.json(
      { error: "No fields to update" },
      { status: 400 }
    );
  }

  args.push(id);
  await db.execute({
    sql: `UPDATE block SET ${fields.join(", ")} WHERE id = ?`,
    args,
  });

  // Streak logic after completion toggle
  if (body.completed !== undefined) {
    const blockDate = block.date as string;

    // Check if ALL blocks for that date are now complete
    const dayBlocksResult = await db.execute({
      sql: "SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed FROM block WHERE date = ?",
      args: [blockDate],
    });
    const totalBlocks = dayBlocksResult.rows[0].total as number;
    const completedBlocks = dayBlocksResult.rows[0].completed as number;
    const dayFullyComplete =
      totalBlocks > 0 && completedBlocks === totalBlocks;

    // Get current streak info
    const streakResult = await db.execute(
      "SELECT current, longest, last_completed_date FROM streak WHERE id = 1"
    );
    const streak = streakResult.rows[0];
    let currentStreak = (streak.current as number) || 0;
    let longestStreak = (streak.longest as number) || 0;
    const lastCompletedDate = streak.last_completed_date as string | null;

    if (dayFullyComplete && body.completed) {
      // Day is now fully complete
      const today = new Date(blockDate + "T00:00:00");
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toISOString().split("T")[0];

      if (lastCompletedDate === yesterdayStr) {
        // Consecutive day - increment streak
        currentStreak += 1;
      } else if (lastCompletedDate === blockDate) {
        // Same day, already counted - no change
      } else {
        // Not consecutive - reset to 1
        currentStreak = 1;
      }

      if (currentStreak > longestStreak) {
        longestStreak = currentStreak;
      }

      await db.execute({
        sql: "UPDATE streak SET current = ?, longest = ?, last_completed_date = ? WHERE id = 1",
        args: [currentStreak, longestStreak, blockDate],
      });
    } else if (!body.completed && !dayFullyComplete) {
      // Un-completing a block and day is no longer fully complete
      if (lastCompletedDate === blockDate) {
        // The streak was set based on this day, so we need to revert
        const yesterday = new Date(blockDate + "T00:00:00");
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().split("T")[0];

        const yesterdayResult = await db.execute({
          sql: "SELECT COUNT(*) as total, SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) as completed FROM block WHERE date = ?",
          args: [yesterdayStr],
        });
        const yTotal = yesterdayResult.rows[0].total as number;
        const yCompleted = yesterdayResult.rows[0].completed as number;
        const yesterdayComplete = yTotal > 0 && yCompleted === yTotal;

        if (yesterdayComplete) {
          // Yesterday was complete, decrement and point to yesterday
          currentStreak = Math.max(0, currentStreak - 1);
          await db.execute({
            sql: "UPDATE streak SET current = ?, last_completed_date = ? WHERE id = 1",
            args: [currentStreak, yesterdayStr],
          });
        } else {
          // Yesterday wasn't complete either, reset streak
          await db.execute({
            sql: "UPDATE streak SET current = 0, last_completed_date = NULL WHERE id = 1",
            args: [],
          });
        }
      }
    }
  }

  // Return updated block
  const updated = await db.execute({
    sql: `SELECT b.*, s.name as subject_name, s.colour as subject_colour
          FROM block b
          JOIN subject s ON b.subject_id = s.id
          WHERE b.id = ?`,
    args: [id],
  });

  return NextResponse.json(updated.rows[0]);
});

export const DELETE = withAuth(async (req: NextRequest) => {
  await initDb();

  const id = extractId(req);

  const existing = await db.execute({
    sql: "SELECT id FROM block WHERE id = ?",
    args: [id],
  });
  if (existing.rows.length === 0) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  await db.execute({
    sql: "DELETE FROM block WHERE id = ?",
    args: [id],
  });

  return NextResponse.json({ success: true });
});
