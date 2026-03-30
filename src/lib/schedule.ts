import { v4 as uuid } from "uuid";

interface ScheduleConfig {
  studyStartTime: string;
  blockDurationMinutes: number;
  breakDurationMinutes: number;
}

interface SubjectAllocation {
  subjectId: string;
  blocksPerDay: number;
}

/**
 * Generates blocks for a day by interleaving subjects round-robin.
 * E.g. if Maths=2, English=1, Chemistry=1 → Maths, English, Chemistry, Maths
 * This ensures no day is dominated by a single subject.
 */
export function generateDayBlocks(
  date: string,
  allocations: SubjectAllocation[],
  config: ScheduleConfig
) {
  const blocks: {
    id: string;
    subject_id: string;
    date: string;
    start_time: string;
    end_time: string;
  }[] = [];
  let currentMinutes = timeToMinutes(config.studyStartTime);

  // Build interleaved queue: cycle through subjects one block at a time
  // Sort by most blocks first so the dominant subject is spread out
  const sorted = [...allocations].sort(
    (a, b) => b.blocksPerDay - a.blocksPerDay
  );
  const remaining = sorted.map((a) => ({ ...a }));
  const subjectQueue: string[] = [];

  // Round-robin: take one block from each subject per round
  while (remaining.some((r) => r.blocksPerDay > 0)) {
    for (const r of remaining) {
      if (r.blocksPerDay > 0) {
        subjectQueue.push(r.subjectId);
        r.blocksPerDay--;
      }
    }
  }

  for (const subjectId of subjectQueue) {
    const startTime = minutesToTime(currentMinutes);
    const endTime = minutesToTime(currentMinutes + config.blockDurationMinutes);
    blocks.push({
      id: uuid(),
      subject_id: subjectId,
      date,
      start_time: startTime,
      end_time: endTime,
    });
    currentMinutes += config.blockDurationMinutes + config.breakDurationMinutes;
  }
  return blocks;
}

/**
 * Distributes weekly block allocations across 7 days with maximum diversity.
 * Instead of giving each subject blocksPerWeek/7 per day (which clusters),
 * this spreads blocks across the week so each day has a mix of subjects.
 *
 * Returns: Record<dayIndex (0-6), SubjectAllocation[]>
 */
export function distributeWeeklyBlocks(
  weeklyAllocations: { subjectId: string; blocksPerWeek: number }[],
  dailyBlockCount: number
): Record<number, SubjectAllocation[]> {
  const result: Record<number, SubjectAllocation[]> = {};
  for (let d = 0; d < 7; d++) {
    result[d] = [];
  }

  // Build a flat pool of all blocks needed this week
  // Sorted by most blocks first (weakest subjects)
  const sorted = [...weeklyAllocations].sort(
    (a, b) => b.blocksPerWeek - a.blocksPerWeek
  );

  // Track how many blocks each subject has on each day
  const daySubjectCount: Record<number, Record<string, number>> = {};
  for (let d = 0; d < 7; d++) {
    daySubjectCount[d] = {};
  }
  const dayTotals = [0, 0, 0, 0, 0, 0, 0];

  // Assign each subject's blocks one at a time to the day that:
  // 1. Has room (< dailyBlockCount)
  // 2. Has the fewest of this subject already (spread it out)
  // 3. Ties broken by fewest total blocks on that day
  for (const allocation of sorted) {
    let remaining = allocation.blocksPerWeek;
    while (remaining > 0) {
      // Find the best day for this subject's next block
      let bestDay = -1;
      let bestSubjectCount = Infinity;
      let bestDayTotal = Infinity;

      for (let d = 0; d < 7; d++) {
        if (dayTotals[d] >= dailyBlockCount) continue; // day is full
        const subCount = daySubjectCount[d][allocation.subjectId] || 0;
        if (
          subCount < bestSubjectCount ||
          (subCount === bestSubjectCount && dayTotals[d] < bestDayTotal)
        ) {
          bestDay = d;
          bestSubjectCount = subCount;
          bestDayTotal = dayTotals[d];
        }
      }

      if (bestDay === -1) break; // all days full

      daySubjectCount[bestDay][allocation.subjectId] =
        (daySubjectCount[bestDay][allocation.subjectId] || 0) + 1;
      dayTotals[bestDay]++;
      remaining--;
    }
  }

  // Convert counts to allocations
  for (let d = 0; d < 7; d++) {
    for (const [subjectId, count] of Object.entries(daySubjectCount[d])) {
      if (count > 0) {
        result[d].push({ subjectId, blocksPerDay: count });
      }
    }
  }

  return result;
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}
