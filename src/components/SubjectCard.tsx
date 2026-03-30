"use client";

import StarRating from "./StarRating";

interface Subject {
  id: string;
  name: string;
  confidence: number;
  colour: string;
  recommended_blocks_per_week: number;
  manual_block_adjustment: number;
}

interface SubjectCardProps {
  subject: Subject;
  onUpdate: (id: string, data: Partial<Subject>) => void;
  onDelete: (id: string) => void;
}

export default function SubjectCard({ subject, onUpdate, onDelete }: SubjectCardProps) {
  const totalBlocks = subject.recommended_blocks_per_week + subject.manual_block_adjustment;

  return (
    <div className="bg-white rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: subject.colour }} />
          <span className="font-semibold text-plum">{subject.name}</span>
        </div>
        <button
          onClick={() => onDelete(subject.id)}
          className="text-red-400 text-sm hover:text-red-500"
        >
          Delete
        </button>
      </div>
      <div className="flex items-center justify-between">
        <StarRating
          value={subject.confidence}
          onChange={(confidence) => onUpdate(subject.id, { confidence })}
        />
        <div className="flex items-center gap-2">
          <button
            onClick={() => onUpdate(subject.id, { manual_block_adjustment: subject.manual_block_adjustment - 1 })}
            className="w-7 h-7 rounded-full border border-pink-accent text-pink-accent flex items-center justify-center text-sm font-bold"
          >
            −
          </button>
          <span className="text-sm text-plum font-medium w-20 text-center">
            {totalBlocks} blocks/wk
          </span>
          <button
            onClick={() => onUpdate(subject.id, { manual_block_adjustment: subject.manual_block_adjustment + 1 })}
            className="w-7 h-7 rounded-full border border-pink-accent text-pink-accent flex items-center justify-center text-sm font-bold"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
