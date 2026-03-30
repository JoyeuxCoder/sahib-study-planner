"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StarRating from "@/components/StarRating";

interface SubjectDraft {
  name: string;
  confidence: number;
}

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [subjects, setSubjects] = useState<SubjectDraft[]>([]);
  const [newName, setNewName] = useState("");
  const [newConfidence, setNewConfidence] = useState(3);

  // Schedule settings
  const [dailyBlocks, setDailyBlocks] = useState(4);
  const [startTime, setStartTime] = useState("09:00");
  const [breakDuration, setBreakDuration] = useState(30);
  const [examDate, setExamDate] = useState("");

  // Recommendations
  const [recommendations, setRecommendations] = useState<Record<string, number>>({});
  const [adjustments, setAdjustments] = useState<Record<string, number>>({});

  const [loading, setLoading] = useState(false);

  const addSubject = () => {
    if (!newName.trim()) return;
    setSubjects([...subjects, { name: newName.trim(), confidence: newConfidence }]);
    setNewName("");
    setNewConfidence(3);
  };

  const removeSubject = (index: number) => {
    setSubjects(subjects.filter((_, i) => i !== index));
  };

  const goToStep2 = () => {
    if (subjects.length === 0) return;
    setStep(2);
  };

  const goToStep3 = () => {
    // Calculate recommendations locally
    const WEIGHTS: Record<number, number> = { 1: 5, 2: 4, 3: 3, 4: 2, 5: 1 };
    const totalWeekly = dailyBlocks * 7;
    const totalWeight = subjects.reduce((sum, s) => sum + (WEIGHTS[s.confidence] || 3), 0);
    const recs: Record<string, number> = {};
    const adjs: Record<string, number> = {};
    subjects.forEach((s, i) => {
      const key = i.toString();
      const weight = WEIGHTS[s.confidence] || 3;
      recs[key] = Math.round((weight / totalWeight) * totalWeekly);
      adjs[key] = 0;
    });
    setRecommendations(recs);
    setAdjustments(adjs);
    setStep(3);
  };

  const finishSetup = async () => {
    setLoading(true);
    try {
      // Save settings
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          daily_block_count: dailyBlocks,
          study_start_time: startTime,
          break_duration_minutes: breakDuration,
          exam_start_date: examDate || null,
          setup_complete: 1,
        }),
      });

      // Create subjects
      for (let i = 0; i < subjects.length; i++) {
        const adj = adjustments[i.toString()] || 0;
        await fetch("/api/subjects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: subjects[i].name,
            confidence: subjects[i].confidence,
            manual_block_adjustment: adj,
          }),
        });
      }

      // Generate blocks for next 2 weeks
      const today = new Date();
      const twoWeeks = new Date(today);
      twoWeeks.setDate(twoWeeks.getDate() + 13);
      await fetch("/api/blocks/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: today.toISOString().split("T")[0],
          endDate: twoWeeks.toISOString().split("T")[0],
        }),
      });

      router.push("/today");
    } catch (err) {
      console.error("Setup failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen p-4 max-w-md mx-auto">
      {/* Progress dots */}
      <div className="flex justify-center gap-2 mb-6 pt-4">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className={`w-3 h-3 rounded-full ${
              s === step ? "bg-pink-accent" : s < step ? "bg-success" : "bg-pink-border"
            }`}
          />
        ))}
      </div>

      {/* Step 1: Add Subjects */}
      {step === 1 && (
        <div>
          <h1 className="text-2xl font-bold text-pink-accent text-center mb-2">
            What are you studying?
          </h1>
          <p className="text-sm text-plum-muted text-center mb-6">
            Add your GCSE subjects and rate your confidence
          </p>

          {/* Added subjects */}
          <div className="space-y-2 mb-4">
            {subjects.map((s, i) => (
              <div key={i} className="bg-white rounded-xl p-3 flex items-center justify-between shadow-sm">
                <div>
                  <span className="font-semibold text-plum">{s.name}</span>
                  <div className="flex mt-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <span key={star} className={`text-sm ${star <= s.confidence ? "text-yellow-400" : "text-gray-300"}`}>
                        {star <= s.confidence ? "★" : "☆"}
                      </span>
                    ))}
                  </div>
                </div>
                <button onClick={() => removeSubject(i)} className="text-red-400 text-sm">
                  Remove
                </button>
              </div>
            ))}
          </div>

          {/* Add subject form */}
          <div className="bg-white rounded-xl p-4 shadow-sm mb-4">
            <input
              type="text"
              placeholder="Subject name (e.g. Maths)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addSubject()}
              className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum placeholder-plum-muted/50 focus:outline-none focus:border-pink-accent mb-3"
            />
            <div className="flex items-center justify-between">
              <span className="text-sm text-plum-muted">Confidence:</span>
              <StarRating value={newConfidence} onChange={setNewConfidence} />
            </div>
            <button
              onClick={addSubject}
              disabled={!newName.trim()}
              className="w-full mt-3 py-2 rounded-xl bg-pink-accent text-white font-medium disabled:opacity-40"
            >
              Add Subject
            </button>
          </div>

          <button
            onClick={goToStep2}
            disabled={subjects.length === 0}
            className="w-full py-3 rounded-xl bg-pink-accent text-white font-semibold disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}

      {/* Step 2: Schedule Settings */}
      {step === 2 && (
        <div>
          <h1 className="text-2xl font-bold text-pink-accent text-center mb-2">
            Set your schedule
          </h1>
          <p className="text-sm text-plum-muted text-center mb-6">
            How would you like to structure your study days?
          </p>

          <div className="bg-white rounded-xl p-4 shadow-sm space-y-4">
            <div>
              <label className="text-sm font-medium text-plum block mb-1">
                Blocks per day
              </label>
              <input
                type="number"
                min={1}
                max={8}
                value={dailyBlocks}
                onChange={(e) => setDailyBlocks(Number(e.target.value))}
                className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-plum block mb-1">
                Start time
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-plum block mb-1">
                Break between blocks (minutes)
              </label>
              <input
                type="number"
                min={0}
                max={120}
                value={breakDuration}
                onChange={(e) => setBreakDuration(Number(e.target.value))}
                className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-plum block mb-1">
                Exam start date
              </label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
              />
            </div>
          </div>

          <div className="flex gap-3 mt-6">
            <button
              onClick={() => setStep(1)}
              className="flex-1 py-3 rounded-xl border border-pink-border text-plum-muted font-medium"
            >
              ← Back
            </button>
            <button
              onClick={goToStep3}
              className="flex-1 py-3 rounded-xl bg-pink-accent text-white font-semibold"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Review Recommendations */}
      {step === 3 && (
        <div>
          <h1 className="text-2xl font-bold text-pink-accent text-center mb-2">
            Your study plan
          </h1>
          <p className="text-sm text-plum-muted text-center mb-6">
            Weaker subjects get more blocks. Adjust if you like!
          </p>

          <div className="space-y-2 mb-4">
            {subjects.map((s, i) => {
              const key = i.toString();
              const rec = recommendations[key] || 0;
              const adj = adjustments[key] || 0;
              const total = rec + adj;
              return (
                <div key={i} className="bg-white rounded-xl p-4 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-semibold text-plum">{s.name}</span>
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <span key={star} className={`text-xs ${star <= s.confidence ? "text-yellow-400" : "text-gray-300"}`}>
                          {star <= s.confidence ? "★" : "☆"}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-plum-muted">Recommended: {rec}/week</span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setAdjustments({ ...adjustments, [key]: adj - 1 })}
                        className="w-7 h-7 rounded-full border border-pink-accent text-pink-accent flex items-center justify-center text-sm font-bold"
                      >
                        −
                      </button>
                      <span className="text-sm font-semibold text-plum w-8 text-center">{total}</span>
                      <button
                        onClick={() => setAdjustments({ ...adjustments, [key]: adj + 1 })}
                        className="w-7 h-7 rounded-full border border-pink-accent text-pink-accent flex items-center justify-center text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-xl p-3 shadow-sm text-center mb-6">
            <span className="text-sm text-plum-muted">Total: </span>
            <span className="text-lg font-bold text-pink-accent">
              {subjects.reduce((sum, _, i) => {
                const key = i.toString();
                return sum + (recommendations[key] || 0) + (adjustments[key] || 0);
              }, 0)}
            </span>
            <span className="text-sm text-plum-muted"> blocks/week</span>
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setStep(2)}
              className="flex-1 py-3 rounded-xl border border-pink-border text-plum-muted font-medium"
            >
              ← Back
            </button>
            <button
              onClick={finishSetup}
              disabled={loading}
              className="flex-1 py-3 rounded-xl bg-pink-accent text-white font-semibold disabled:opacity-60"
            >
              {loading ? "Setting up..." : "Start Planning! 🎯"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
