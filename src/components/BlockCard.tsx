"use client";

import { useState } from "react";

interface Block {
  id: string;
  subject_name: string;
  subject_colour: string;
  start_time: string;
  end_time: string;
  completed: boolean;
  notes: string | null;
}

interface BlockCardProps {
  block: Block;
  onToggle: (id: string) => void;
  onNotesUpdate: (id: string, notes: string) => void;
}

export default function BlockCard({ block, onToggle, onNotesUpdate }: BlockCardProps) {
  const [notes, setNotes] = useState(block.notes || "");

  return (
    <div
      className="bg-white rounded-xl p-3 shadow-sm cursor-pointer transition-all duration-200"
      style={{ borderLeft: `4px solid ${block.completed ? "#a8d8b9" : "#f4a0c0"}` }}
      onClick={() => onToggle(block.id)}
    >
      <div className="flex items-center justify-between">
        <div>
          <span className="font-semibold text-plum">{block.subject_name}</span>
          <span className="text-sm text-plum-muted ml-2">
            {block.start_time} – {block.end_time}
          </span>
        </div>
        <span className={`text-lg transition-all duration-300 ${block.completed ? "text-success scale-110" : "text-gray-300"}`}>
          {block.completed ? "✓" : "○"}
        </span>
      </div>
      {block.completed && (
        <div className="mt-2" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            placeholder="What did you cover?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => onNotesUpdate(block.id, notes)}
            className="w-full text-sm border border-pink-border rounded-lg px-3 py-1.5 text-plum placeholder-plum-muted/50 focus:outline-none focus:border-pink-accent"
          />
        </div>
      )}
    </div>
  );
}
