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

  // Interleave subjects round-robin
  const remaining = allocations.map((a) => ({ ...a }));
  const subjectQueue: string[] = [];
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

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}
