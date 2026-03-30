"use client";

import { useEffect, useState } from "react";
import ProgressBar from "@/components/ProgressBar";

type Period = "week" | "2weeks" | "month";

interface SubjectProgress {
  subject_name: string;
  subject_colour: string;
  confidence: number;
  completed: number;
  total: number;
}

export default function ProgressPage() {
  const [period, setPeriod] = useState<Period>("week");
  const [data, setData] = useState<SubjectProgress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProgress = async () => {
      setLoading(true);
      const today = new Date();
      const from = new Date(today);
      const to = new Date(today);

      if (period === "week") {
        const day = today.getDay();
        const mondayOffset = day === 0 ? -6 : 1 - day;
        from.setDate(today.getDate() + mondayOffset);
        to.setDate(from.getDate() + 6);
      } else if (period === "2weeks") {
        const day = today.getDay();
        const mondayOffset = day === 0 ? -6 : 1 - day;
        from.setDate(today.getDate() + mondayOffset);
        to.setDate(from.getDate() + 13);
      } else {
        from.setDate(1);
        to.setMonth(to.getMonth() + 1, 0);
      }

      const fromStr = from.toISOString().split("T")[0];
      const toStr = to.toISOString().split("T")[0];

      try {
        const [blocksRes, subjectsRes] = await Promise.all([
          fetch(`/api/blocks?from=${fromStr}&to=${toStr}`),
          fetch("/api/subjects"),
        ]);
        const blocks = await blocksRes.json();
        const subjects = await subjectsRes.json();

        // Group by subject
        const map: Record<string, SubjectProgress> = {};
        for (const s of subjects) {
          map[s.id] = {
            subject_name: s.name,
            subject_colour: s.colour,
            confidence: s.confidence,
            completed: 0,
            total: 0,
          };
        }
        for (const b of blocks) {
          const sid = b.subject_id;
          if (!map[sid]) continue;
          map[sid].total++;
          if (b.completed) map[sid].completed++;
        }

        setData(Object.values(map));
      } catch (err) {
        console.error("Failed to load progress:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProgress();
  }, [period]);

  const totalCompleted = data.reduce((sum, d) => sum + d.completed, 0);
  const totalBlocks = data.reduce((sum, d) => sum + d.total, 0);
  const overallPercent = totalBlocks > 0 ? Math.round((totalCompleted / totalBlocks) * 100) : 0;

  return (
    <div className="min-h-screen p-4 max-w-md mx-auto">
      <h1 className="text-xl font-bold text-pink-accent text-center mb-4 pt-2">Progress</h1>

      {/* Period toggle */}
      <div className="flex bg-white rounded-xl shadow-sm p-1 mb-6">
        {([["week", "Week"], ["2weeks", "2 Weeks"], ["month", "Month"]] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setPeriod(key)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              period === key
                ? "bg-pink-accent text-white"
                : "text-plum-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center text-pink-accent">Loading...</div>
      ) : data.length === 0 ? (
        <div className="bg-white rounded-xl p-6 shadow-sm text-center">
          <p className="text-plum-muted text-sm">No subjects yet. Add some to track your progress!</p>
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl p-4 shadow-sm mb-6">
            {data.map((d, i) => (
              <ProgressBar
                key={i}
                subjectName={d.subject_name}
                confidence={d.confidence}
                completed={d.completed}
                total={d.total}
                colour={d.subject_colour}
              />
            ))}
          </div>

          {/* Overall */}
          <div className="bg-white rounded-xl p-4 shadow-sm text-center">
            <div className="text-4xl font-bold text-pink-accent">{overallPercent}%</div>
            <div className="text-sm text-plum-muted mt-1">
              {totalCompleted}/{totalBlocks} blocks completed
            </div>
            <p className="text-sm mt-2">
              {overallPercent >= 70 ? (
                <span className="text-success font-medium">You&apos;re doing amazing! Keep it up! 🌟</span>
              ) : overallPercent >= 40 ? (
                <span className="text-pink-accent font-medium">Great progress! Keep going! 💪</span>
              ) : (
                <span className="text-plum-muted font-medium">Every block counts — you&apos;ve got this! 🎯</span>
              )}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
