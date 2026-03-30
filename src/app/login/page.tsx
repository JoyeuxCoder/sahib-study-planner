"use client";

import { useState, useEffect, FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [userExists, setUserExists] = useState(false);

  useEffect(() => {
    fetch("/api/auth/setup")
      .then((res) => res.json())
      .then((data) => {
        setUserExists(data.exists);
        setChecking(false);
      })
      .catch(() => setChecking(false));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (userExists) {
        // Login flow
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        });
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Incorrect password");
          setLoading(false);
          return;
        }

        router.push(data.setupComplete ? "/today" : "/setup");
      } else {
        // Setup flow
        const res = await fetch("/api/auth/setup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password }),
        });
        const data = await res.json();

        if (!res.ok) {
          setError(data.error || "Failed to create password");
          setLoading(false);
          return;
        }

        router.push("/setup");
      }
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#fff0f5] to-[#fce4ec]">
        <div className="text-[#b8899a] text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#fff0f5] to-[#fce4ec] px-4">
      <div
        className="w-full max-w-sm bg-white p-8 shadow-lg"
        style={{
          borderRadius: "20px",
          boxShadow: "0 8px 32px rgba(212, 84, 138, 0.15)",
        }}
      >
        <h1
          className="text-2xl font-bold text-center mb-2"
          style={{ color: "#d4548a" }}
        >
          Sahib&apos;s Study Planner
        </h1>
        <p className="text-center text-sm mb-6" style={{ color: "#b8899a" }}>
          {userExists
            ? "Enter your password to continue"
            : "Create a password to get started"}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl outline-none transition-all focus:ring-2"
              style={{
                border: "2px solid #f5d5e0",
                color: "#4a3040",
                backgroundColor: "#fff",
              }}
              onFocus={(e) => (e.target.style.borderColor = "#d4548a")}
              onBlur={(e) => (e.target.style.borderColor = "#f5d5e0")}
              autoFocus
              required
              minLength={4}
            />
          </div>

          {error && (
            <p className="text-sm text-center" style={{ color: "#e74c6f" }}>
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || password.length < 4}
            className="w-full py-3 rounded-xl text-white font-semibold transition-all disabled:opacity-50"
            style={{
              backgroundColor: "#d4548a",
            }}
            onMouseOver={(e) => {
              if (!(e.target as HTMLButtonElement).disabled)
                (e.target as HTMLElement).style.backgroundColor = "#c44a7e";
            }}
            onMouseOut={(e) =>
              ((e.target as HTMLElement).style.backgroundColor = "#d4548a")
            }
          >
            {loading
              ? "Please wait..."
              : userExists
              ? "Log In"
              : "Create Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
