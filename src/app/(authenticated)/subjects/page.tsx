"use client";

import { useEffect, useState } from "react";
import SubjectCard from "@/components/SubjectCard";
import StarRating from "@/components/StarRating";
import ConfirmDialog from "@/components/ConfirmDialog";

interface Subject {
  id: string;
  name: string;
  confidence: number;
  colour: string;
  recommended_blocks_per_week: number;
  manual_block_adjustment: number;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newConfidence, setNewConfidence] = useState(3);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState<{ id: string; data: Partial<Subject> } | null>(null);

  const fetchSubjects = async () => {
    try {
      const res = await fetch("/api/subjects");
      const data = await res.json();
      setSubjects(data);
    } catch (err) {
      console.error("Failed to fetch subjects:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubjects();
  }, []);

  const addSubject = async () => {
    if (!newName.trim()) return;
    await fetch("/api/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newName.trim(), confidence: newConfidence }),
    });
    setNewName("");
    setNewConfidence(3);
    setShowAdd(false);
    fetchSubjects();
    regenerateBlocks();
  };

  const handleUpdate = (id: string, data: Partial<Subject>) => {
    setPendingUpdate({ id, data });
    setShowRegenConfirm(true);
  };

  const confirmUpdate = async () => {
    if (!pendingUpdate) return;
    await fetch(`/api/subjects/${pendingUpdate.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(pendingUpdate.data),
    });
    setPendingUpdate(null);
    setShowRegenConfirm(false);
    fetchSubjects();
    regenerateBlocks();
  };

  const deleteSubject = async () => {
    if (!confirmDelete) return;
    await fetch(`/api/subjects/${confirmDelete}`, { method: "DELETE" });
    setConfirmDelete(null);
    fetchSubjects();
    regenerateBlocks();
  };

  const regenerateBlocks = async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const twoWeeks = new Date(tomorrow);
    twoWeeks.setDate(twoWeeks.getDate() + 13);
    await fetch("/api/blocks/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startDate: tomorrow.toISOString().split("T")[0],
        endDate: twoWeeks.toISOString().split("T")[0],
      }),
    });
  };

  return (
    <div className="min-h-screen p-4 max-w-md mx-auto">
      <h1 className="text-xl font-bold text-pink-accent text-center mb-4 pt-2">Subjects</h1>

      {loading ? (
        <div className="text-center text-pink-accent">Loading...</div>
      ) : (
        <>
          <div className="space-y-3 mb-4">
            {subjects.map((s) => (
              <SubjectCard
                key={s.id}
                subject={s}
                onUpdate={handleUpdate}
                onDelete={(id) => setConfirmDelete(id)}
              />
            ))}
          </div>

          {subjects.length === 0 && !showAdd && (
            <div className="bg-white rounded-xl p-6 shadow-sm text-center mb-4">
              <p className="text-plum-muted text-sm">No subjects yet. Add your first one!</p>
            </div>
          )}

          {/* Add subject form */}
          {showAdd ? (
            <div className="bg-white rounded-xl p-4 shadow-sm mb-4">
              <input
                type="text"
                placeholder="Subject name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addSubject()}
                className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum placeholder-plum-muted/50 focus:outline-none focus:border-pink-accent mb-3"
              />
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-plum-muted">Confidence:</span>
                <StarRating value={newConfidence} onChange={setNewConfidence} />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowAdd(false)}
                  className="flex-1 py-2 rounded-xl border border-pink-border text-plum-muted text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={addSubject}
                  disabled={!newName.trim()}
                  className="flex-1 py-2 rounded-xl bg-pink-accent text-white text-sm font-medium disabled:opacity-40"
                >
                  Add
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowAdd(true)}
              className="w-full py-3 rounded-xl bg-pink-accent text-white font-semibold"
            >
              + Add Subject
            </button>
          )}
        </>
      )}

      <ConfirmDialog
        open={confirmDelete !== null}
        message="Are you sure you want to delete this subject? All related blocks will also be removed."
        onConfirm={deleteSubject}
        onCancel={() => setConfirmDelete(null)}
      />

      <ConfirmDialog
        open={showRegenConfirm}
        message="This will regenerate your schedule from tomorrow. Today's blocks won't change."
        onConfirm={confirmUpdate}
        onCancel={() => {
          setShowRegenConfirm(false);
          setPendingUpdate(null);
        }}
      />
    </div>
  );
}
