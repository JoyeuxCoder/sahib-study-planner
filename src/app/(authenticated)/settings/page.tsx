"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ConfirmDialog";

export default function SettingsPage() {
  const router = useRouter();
  const [blockDuration, setBlockDuration] = useState(150);
  const [dailyBlocks, setDailyBlocks] = useState(4);
  const [startTime, setStartTime] = useState("09:00");
  const [breakDuration, setBreakDuration] = useState(30);
  const [examDate, setExamDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState("");

  // Reset
  const [showReset, setShowReset] = useState(false);
  const [resetPassword, setResetPassword] = useState("");
  const [resetMsg, setResetMsg] = useState("");

  // Regen confirm
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch("/api/settings");
        const data = await res.json();
        setBlockDuration(data.block_duration_minutes || 150);
        setDailyBlocks(data.daily_block_count || 4);
        setStartTime(data.study_start_time || "09:00");
        setBreakDuration(data.break_duration_minutes || 30);
        setExamDate(data.exam_start_date || "");
      } catch (err) {
        console.error("Failed to fetch settings:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const saveSettings = async () => {
    setShowRegenConfirm(true);
  };

  const confirmSave = async () => {
    setShowRegenConfirm(false);
    setSaving(true);
    try {
      await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          block_duration_minutes: blockDuration,
          daily_block_count: dailyBlocks,
          study_start_time: startTime,
          break_duration_minutes: breakDuration,
          exam_start_date: examDate || null,
        }),
      });

      // Regenerate future blocks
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

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error("Failed to save settings:", err);
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    setPasswordMsg("");
    try {
      const res = await fetch("/api/auth/password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.ok) {
        setPasswordMsg("Password changed!");
        setCurrentPassword("");
        setNewPassword("");
      } else {
        const data = await res.json();
        setPasswordMsg(data.error || "Failed to change password");
      }
    } catch {
      setPasswordMsg("Error changing password");
    }
  };

  const resetData = async () => {
    setResetMsg("");
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: resetPassword }),
      });
      if (res.ok) {
        setShowReset(false);
        router.push("/setup");
      } else {
        setResetMsg("Incorrect password");
      }
    } catch {
      setResetMsg("Error resetting data");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-pink-accent">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 max-w-md mx-auto">
      <h1 className="text-xl font-bold text-pink-accent text-center mb-4 pt-2">Settings</h1>

      {/* Schedule Settings */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-4">
        <h2 className="text-sm font-semibold text-pink-accent uppercase tracking-wide mb-3">Schedule</h2>
        <div className="space-y-3">
          <div>
            <label className="text-sm text-plum block mb-1">Block duration (minutes)</label>
            <input
              type="number"
              min={30}
              max={300}
              value={blockDuration}
              onChange={(e) => setBlockDuration(Number(e.target.value))}
              className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
            />
          </div>
          <div>
            <label className="text-sm text-plum block mb-1">Blocks per day</label>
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
            <label className="text-sm text-plum block mb-1">Start time</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
            />
          </div>
          <div>
            <label className="text-sm text-plum block mb-1">Break between blocks (minutes)</label>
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
            <label className="text-sm text-plum block mb-1">Exam start date</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum focus:outline-none focus:border-pink-accent"
            />
          </div>
        </div>
        <button
          onClick={saveSettings}
          disabled={saving}
          className="w-full mt-4 py-2 rounded-xl bg-pink-accent text-white font-medium disabled:opacity-60"
        >
          {saving ? "Saving..." : saved ? "Saved!" : "Save Settings"}
        </button>
      </div>

      {/* Change Password */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-4">
        <h2 className="text-sm font-semibold text-pink-accent uppercase tracking-wide mb-3">Password</h2>
        <div className="space-y-3">
          <input
            type="password"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum placeholder-plum-muted/50 focus:outline-none focus:border-pink-accent"
          />
          <input
            type="password"
            placeholder="New password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum placeholder-plum-muted/50 focus:outline-none focus:border-pink-accent"
          />
        </div>
        <button
          onClick={changePassword}
          disabled={!currentPassword || !newPassword}
          className="w-full mt-3 py-2 rounded-xl bg-pink-accent text-white font-medium disabled:opacity-40"
        >
          Change Password
        </button>
        {passwordMsg && (
          <p className={`text-sm mt-2 text-center ${passwordMsg.includes("changed") ? "text-success" : "text-red-400"}`}>
            {passwordMsg}
          </p>
        )}
      </div>

      {/* Reset */}
      <div className="bg-white rounded-xl p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-red-400 uppercase tracking-wide mb-3">Danger Zone</h2>
        {showReset ? (
          <div>
            <p className="text-sm text-plum-muted mb-3">Enter your password to confirm reset. This deletes all subjects, blocks, and progress.</p>
            <input
              type="password"
              placeholder="Enter password to confirm"
              value={resetPassword}
              onChange={(e) => setResetPassword(e.target.value)}
              className="w-full border border-pink-border rounded-lg px-3 py-2 text-plum placeholder-plum-muted/50 focus:outline-none focus:border-red-300 mb-3"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setShowReset(false); setResetPassword(""); setResetMsg(""); }}
                className="flex-1 py-2 rounded-xl border border-gray-300 text-plum-muted text-sm"
              >
                Cancel
              </button>
              <button
                onClick={resetData}
                disabled={!resetPassword}
                className="flex-1 py-2 rounded-xl bg-red-500 text-white text-sm font-medium disabled:opacity-40"
              >
                Reset Everything
              </button>
            </div>
            {resetMsg && <p className="text-sm text-red-400 mt-2 text-center">{resetMsg}</p>}
          </div>
        ) : (
          <button
            onClick={() => setShowReset(true)}
            className="w-full py-2 rounded-xl border border-red-300 text-red-400 font-medium"
          >
            Reset All Data
          </button>
        )}
      </div>

      <ConfirmDialog
        open={showRegenConfirm}
        message="Saving will regenerate your schedule from tomorrow. Today's blocks won't change."
        onConfirm={confirmSave}
        onCancel={() => setShowRegenConfirm(false)}
      />
    </div>
  );
}
