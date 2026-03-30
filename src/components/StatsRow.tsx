"use client";

interface StatsRowProps {
  doneToday: number;
  totalToday: number;
  weeklyTotal: number;
  percentOnTrack: number;
}

export default function StatsRow({ doneToday, totalToday, weeklyTotal, percentOnTrack }: StatsRowProps) {
  return (
    <div className="flex gap-2">
      <div className="flex-1 bg-white rounded-xl p-3 shadow-sm text-center">
        <div className="text-xl font-bold text-pink-accent">{doneToday}/{totalToday}</div>
        <div className="text-[10px] text-plum-muted uppercase tracking-wide">Done Today</div>
      </div>
      <div className="flex-1 bg-white rounded-xl p-3 shadow-sm text-center">
        <div className="text-xl font-bold text-pink-secondary">{weeklyTotal}</div>
        <div className="text-[10px] text-plum-muted uppercase tracking-wide">This Week</div>
      </div>
      <div className="flex-1 bg-white rounded-xl p-3 shadow-sm text-center">
        <div className="text-xl font-bold text-success">{percentOnTrack}%</div>
        <div className="text-[10px] text-plum-muted uppercase tracking-wide">On Track</div>
      </div>
    </div>
  );
}
