"use client";

import { useEffect, useState, useCallback } from "react";
import StatsRow from "@/components/StatsRow";
import BlockCard from "@/components/BlockCard";
import { getQuoteOfTheDay } from "@/lib/quotes";

interface Block {
  id: string;
  subject_name: string;
  subject_colour: string;
  start_time: string;
  end_time: string;
  completed: boolean;
  notes: string | null;
}

interface Stats {
  blocksCompletedToday: number;
  blocksTotalToday: number;
  weeklyCompleted: number;
  weeklyTotal: number;
  streak: { current: number; longest: number };
  examCountdownDays: number | null;
}

export default function TodayPage() {
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const today = new Date().toISOString().split("T")[0];
  const dayFormatted = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const fetchData = useCallback(async () => {
    try {
      const [blocksRes, statsRes] = await Promise.all([
        fetch(`/api/blocks?date=${today}`),
        fetch("/api/stats"),
      ]);
      const blocksData = await blocksRes.json();
      const statsData = await statsRes.json();
      setBlocks(blocksData);
      setStats(statsData);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  }, [today]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleBlock = async (id: string) => {
    const block = blocks.find((b) => b.id === id);
    if (!block) return;

    // Optimistic update
    setBlocks(blocks.map((b) => (b.id === id ? { ...b, completed: !b.completed } : b)));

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-pink-accent text-lg">Loading...</div>
      </div>
    );
  }

  const quote = getQuoteOfTheDay();
  const percentOnTrack = stats && stats.weeklyTotal > 0
    ? Math.round((stats.weeklyCompleted / stats.weeklyTotal) * 100)
    : 0;

  return (
    <div className="min-h-screen p-4 max-w-md mx-auto">
      {/* Header */}
      <div className="text-center mb-4 pt-2">
        <h1 className="text-xl font-bold text-pink-accent">Sahib&apos;s Study Planner</h1>
        <p className="text-sm text-plum-muted">
          {dayFormatted} — {blocks.length} block{blocks.length !== 1 ? "s" : ""} today
        </p>
      </div>

      {/* Quote */}
      <p className="text-xs text-plum-muted italic text-center mb-4">&ldquo;{quote}&rdquo;</p>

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
            🔥 {stats.streak.current} day{stats.streak.current !== 1 ? "s" : ""} in a row!
          </span>
        )}
        {stats && stats.examCountdownDays !== null && stats.examCountdownDays > 0 && (
          <span className="text-sm text-plum-muted">
            📅 {stats.examCountdownDays} day{stats.examCountdownDays !== 1 ? "s" : ""} until exams
          </span>
        )}
      </div>

      {/* Blocks */}
      {blocks.length > 0 ? (
        <div className="space-y-3">
          {blocks.map((block) => (
            <BlockCard
              key={block.id}
              block={block}
              onToggle={toggleBlock}
              onNotesUpdate={updateNotes}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl p-6 shadow-sm text-center">
          <p className="text-plum-muted text-sm">
            No blocks scheduled for today! Head to{" "}
            <span className="text-pink-accent font-medium">Subjects</span> to set up your revision plan.
          </p>
        </div>
      )}
    </div>
  );
}
