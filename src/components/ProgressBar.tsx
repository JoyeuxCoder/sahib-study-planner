"use client";

import StarRating from "./StarRating";

interface ProgressBarProps {
  subjectName: string;
  confidence: number;
  completed: number;
  total: number;
  colour: string;
}

export default function ProgressBar({ subjectName, confidence, completed, total, colour }: ProgressBarProps) {
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-plum">{subjectName}</span>
          <StarRating value={confidence} readonly />
        </div>
        <span className="text-xs text-plum-muted">{completed}/{total} blocks</span>
      </div>
      <div className="h-4 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${percent}%`, backgroundColor: colour }}
        />
      </div>
    </div>
  );
}
