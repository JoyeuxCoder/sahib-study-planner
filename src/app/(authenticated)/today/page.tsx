"use client";

import { useEffect, useState, useCallback } from "react";
import StatsRow from "@/components/StatsRow";
import BlockCard from "@/components/BlockCard";
import { getQuoteOfTheDay } from "@/lib/quotes";

interface Block {
  id: string;
  subject_id: string;
  subject_name: string;
  subject_colour: string;
  start_time: string;
  end_time: string;
  completed: boolean;
  notes: string | null;
}

interface Subject {
  id: string;
  name: string;
  colour: string;
}

interface Stats {
  blocksCompletedToday: number;
  blocksTotalToday: number;
  weeklyCompleted: number;
  weeklyTotal: number;
  streak: { current: number; longest: number };
  examCountdownDays: number | null;
}

interface WeekBlock {
  id: string;
  subject_name: string;
  subject_colour: string;
  completed: boolean;
}

type WeekData = Record<string, WeekBlock[]>;

export default function TodayPage() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [weekData, setWeekData] = useState<WeekData>({});
  const [loading, setLoading] = useState(true);
  const [showAddBlock, setShowAddBlock] = useState(false);
  const [addSubjectId, setAddSubjectId] = useState("");
  const [showWeek, setShowWeek] = useState(false);

  const today = new Date().toISOString().split("T")[0];
  const dayFormatted = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  // Get current week range (Mon-Sun)
  const getWeekRange = useCallback(() => {
    const now = new Date();
    const day = now.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(now);
    monday.setDate(now.getDate() + mondayOffset);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return {
      from: monday.toISOString().split("T")[0],
      to: sunday.toISOString().split("T")[0],
    };
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const { from, to } = getWeekRange();
      const [blocksRes, statsRes, subjectsRes, weekRes] = await Promise.all([
        fetch(`/api/blocks?date=${today}`),
        fetch("/api/stats"),
        fetch("/api/subjects"),
        fetch(`/api/blocks?from=${from}&to=${to}`),
      ]);
      const blocksData = await blocksRes.json();
      const statsData = await statsRes.json();
      const subjectsData = await subjectsRes.json();
      const weekBlocks = await weekRes.json();

      setBlocks(blocksData);
      setStats(statsData);
      setSubjects(subjectsData);

      // Group week blocks by date
      const grouped: WeekData = {};
      for (const b of weekBlocks) {
        if (!grouped[b.date]) grouped[b.date] = [];
        grouped[b.date].push({
          id: b.id,
          subject_name: b.subject_name,
          subject_colour: b.subject_colour,
          completed: b.completed,
        });
      }
      setWeekData(grouped);

      if (subjectsData.length > 0) setAddSubjectId(subjectsData[0].id);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  }, [today, getWeekRange]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleBlock = async (id: string) => {
    const block = blocks.find((b) => b.id === id);
    if (!block) return;
    setBlocks(
      blocks.map((b) =>
        b.id === id ? { ...b, completed: !b.completed } : b
      )
    );
    await fetch(`/api/blocks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !block.completed }),
    });
    fetchData();
  };

  const updateNotes = async (id: string, notes: string) => {
    await fetch(`/api/blocks/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes }),
    });
  };

  const deleteBlock = async (id: string) => {
    setBlocks(blocks.filter((b) => b.id !== id));
    await fetch(`/api/blocks/${id}`, { method: "DELETE" });
    fetchData();
  };

  const addBlock = async () => {
    if (!addSubjectId) return;
    // Calculate next available time slot
    const lastBlock = blocks[blocks.length - 1];
    let nextStart = "09:00";
    if (lastBlock) {
      const [h, m] = lastBlock.end_time.split(":").map(Number);
      const nextMinutes = h * 60 + m + 30; // 30 min break
      nextStart = `${Math.floor(nextMinutes / 60)
        .toString()
        .padStart(2, "0")}:${(nextMinutes % 60).toString().padStart(2, "0")}`;
    }

    // Get settings for block duration
    const settingsRes = await fetch("/api/settings");
    const settings = await settingsRes.json();
    const duration = settings.block_duration_minutes || 150;
    const [sh, sm] = nextStart.split(":").map(Number);
    const endMinutes = sh * 60 + sm + duration;
    const endTime = `${Math.floor(endMinutes / 60)
      .toString()
      .padStart(2, "0")}:${(endMinutes % 60).toString().padStart(2, "0")}`;

    await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject_id: addSubjectId,
        date: today,
        start_time: nextStart,
        end_time: endTime,
      }),
    });
    setShowAddBlock(false);
    fetchData();
  };

  const swapBlock = async (blockId: string, newSubjectId: string) => {
    await fetch(`/api/blocks/${blockId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject_id: newSubjectId }),
    });
    fetchData();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-pink-accent text-lg">Loading...</div>
      </div>
    );
  }

  const quote = getQuoteOfTheDay();
  const percentOnTrack =
    stats && stats.weeklyTotal > 0
      ? Math.round((stats.weeklyCompleted / stats.weeklyTotal) * 100)
      : 0;

  // Week day labels
  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const { from: weekStart } = getWeekRange();
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart + "T00:00:00");
    d.setDate(d.getDate() + i);
    return d.toISOString().split("T")[0];
  });

  return (
    <div className="min-h-screen p-4 max-w-md mx-auto">
      {/* Header */}
      <div className="text-center mb-4 pt-2">
        <h1 className="text-xl font-bold text-pink-accent">
          Sahib&apos;s Study Planner
        </h1>
        <p className="text-sm text-plum-muted">
          {dayFormatted} — {blocks.length} block
          {blocks.length !== 1 ? "s" : ""} today
        </p>
      </div>

      {/* Quote */}
      <p className="text-xs text-plum-muted italic text-center mb-4">
        &ldquo;{quote}&rdquo;
      </p>

      {/* Stats */}
      {stats && (
        <div className="mb-4">
          <StatsRow
            doneToday={stats.blocksCompletedToday}
            totalToday={stats.blocksTotalToday}
            weeklyTotal={stats.weeklyCompleted}
            percentOnTrack={percentOnTrack}
          />
        </div>
      )}

      {/* Streak & Countdown */}
      <div className="flex justify-between mb-4">
        {stats && stats.streak.current > 0 && (
          <span className="text-sm text-plum">
            🔥 {stats.streak.current} day
            {stats.streak.current !== 1 ? "s" : ""} in a row!
          </span>
        )}
        {stats &&
          stats.examCountdownDays !== null &&
          stats.examCountdownDays > 0 && (
            <span className="text-sm text-plum-muted">
              📅 {stats.examCountdownDays} day
              {stats.examCountdownDays !== 1 ? "s" : ""} until exams
            </span>
          )}
      </div>

      {/* Weekly Overview Toggle */}
      <button
        onClick={() => setShowWeek(!showWeek)}
        className="w-full mb-4 py-2 rounded-xl bg-white shadow-sm text-sm font-medium text-pink-accent"
      >
        {showWeek ? "Hide Week View ▲" : "Show Week View ▼"}
      </button>

      {/* Weekly Overview */}
      {showWeek && (
        <div className="bg-white rounded-xl p-3 shadow-sm mb-4 overflow-x-auto">
          <div className="flex gap-1 min-w-[420px]">
            {weekDates.map((date, i) => {
              const isToday = date === today;
              const dayBlocks = weekData[date] || [];
              return (
                <div
                  key={date}
                  className={`flex-1 rounded-lg p-1.5 ${
                    isToday
                      ? "bg-pink-50 border border-pink-accent"
                      : "bg-gray-50"
                  }`}
                >
                  <div
                    className={`text-xs font-semibold text-center mb-1 ${
                      isToday ? "text-pink-accent" : "text-plum-muted"
                    }`}
                  >
                    {weekDays[i]}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {dayBlocks.length > 0 ? (
                      dayBlocks.map((b, j) => (
                        <div
                          key={j}
                          className="h-4 rounded-sm text-[8px] text-white flex items-center justify-center overflow-hidden"
                          style={{
                            backgroundColor: b.subject_colour,
                            opacity: b.completed ? 1 : 0.5,
                          }}
                          title={b.subject_name}
                        >
                          {b.subject_name.slice(0, 3)}
                        </div>
                      ))
                    ) : (
                      <div className="h-4 text-[8px] text-plum-muted text-center">
                        —
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Today's Blocks */}
      {blocks.length > 0 ? (
        <div className="space-y-3">
          {blocks.map((block) => (
            <div key={block.id} className="relative">
              <BlockCard
                block={block}
                onToggle={toggleBlock}
                onNotesUpdate={updateNotes}
              />
              {/* Swap & Delete controls */}
              <div className="flex items-center gap-2 mt-1 px-1">
                <select
                  value={block.subject_id}
                  onChange={(e) => swapBlock(block.id, e.target.value)}
                  className="flex-1 text-xs border border-pink-border rounded-lg px-2 py-1 text-plum bg-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => deleteBlock(block.id)}
                  className="text-xs text-red-400 hover:text-red-500 px-2 py-1"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl p-6 shadow-sm text-center">
          <p className="text-plum-muted text-sm">
            No blocks scheduled for today! Add one below or head to{" "}
            <span className="text-pink-accent font-medium">Subjects</span> to
            set up your revision plan.
          </p>
        </div>
      )}

      {/* Add Block */}
      {showAddBlock ? (
        <div className="mt-4 bg-white rounded-xl p-4 shadow-sm">
          <div className="text-sm font-medium text-plum mb-2">
            Add a block for today
          </div>
          <select
            value={addSubjectId}
            onChange={(e) => setAddSubjectId(e.target.value)}
            className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum mb-3"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <button
              onClick={() => setShowAddBlock(false)}
              className="flex-1 py-2 rounded-xl border border-pink-border text-plum-muted text-sm"
            >
              Cancel
            </button>
            <button
              onClick={addBlock}
              className="flex-1 py-2 rounded-xl bg-pink-accent text-white text-sm font-medium"
            >
              Add Block
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowAddBlock(true)}
          className="w-full mt-4 py-3 rounded-xl bg-pink-accent text-white font-semibold"
        >
          + Add Block
        </button>
      )}
    </div>
  );
}
