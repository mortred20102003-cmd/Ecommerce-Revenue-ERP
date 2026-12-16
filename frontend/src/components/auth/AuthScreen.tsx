"use client";

import React, { useState } from "react";
import { UserSession } from "@/types/erp";
import { API_BASE, DEMO_ACCOUNTS, SESSION_KEY } from "@/lib/formatters";

interface AuthScreenProps {
  onAuthenticated: (user: UserSession) => void;
}

export default function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [isDemoMode, setIsDemoMode] = useState(true);

  const [email, setEmail] = useState("owner@pcforge.ph");
  const [password, setPassword] = useState("owner123");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState<{ type: "error" | "info"; text: string } | null>(
    null
  );

  const [regForm, setRegForm] = useState({
    fullName: "",
    email: "",
    password: "",
    region: "BARMM",
    segment: "Gamer",
  });

  const handleLogin = async (loginEmail: string, loginPass: string) => {
    setAuthLoading(true);
    setAuthMessage(null);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPass }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMessage({ type: "error", text: data.error || "Invalid credentials." });
        return;
      }
      if (rememberMe) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
      }
      onAuthenticated(data.user);
    } catch {
      setAuthMessage({
        type: "error",
        text: "Unable to connect to backend API on http://localhost:5001.",
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMessage(null);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthMessage({ type: "error", text: data.error || "Registration failed." });
        return;
      }
      if (rememberMe) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(data.user));
      }
      onAuthenticated(data.user);
    } catch {
      setAuthMessage({ type: "error", text: "Unable to connect to backend API." });
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020617] text-[#F8FAFC] flex flex-col justify-between p-6">
      <div className="flex-1 flex items-center justify-center">
        <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 bg-[#0F172A] border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
          <div className="lg:col-span-7 p-8 md:p-10 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-black text-lg">
                  PC
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-emerald-400">
                    ITD 100.1 • Star Schema ERP
                  </span>
                  <h1 className="text-2xl font-bold tracking-tight">PCForge E-Commerce ERP</h1>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDemoMode}
                  onChange={(e) => setIsDemoMode(e.target.checked)}
                  className="accent-emerald-500"
                />
                Demo Mode
              </label>
            </div>

            {authMessage && (
              <div
                className={`text-xs p-3.5 rounded-lg border ${
                  authMessage.type === "error"
                    ? "bg-rose-500/10 border-rose-500/40 text-rose-300"
                    : "bg-sky-500/10 border-sky-500/40 text-sky-300"
                }`}
              >
                {authMessage.text}
              </div>
            )}

            {authMode === "login" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleLogin(email, password);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="text-xs font-medium text-slate-300">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full mt-1.5 bg-[#020617] border border-slate-700 focus:border-emerald-500 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-medium text-slate-300">Password</label>
                    <button
                      type="button"
                      onClick={() =>
                        setAuthMessage({
                          type: "info",
                          text: "Demo reset simulated. Default passwords: owner123, staff123, cust123.",
                        })
                      }
                      className="text-xs text-sky-400 hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#020617] border border-slate-700 focus:border-emerald-500 focus:outline-none rounded-lg px-3.5 py-2.5 text-sm pr-16"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="accent-emerald-500"
                    />
                    Remember Me
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("register");
                      setAuthMessage(null);
                    }}
                    className="text-emerald-400 hover:underline font-medium cursor-pointer"
                  >
                    New Customer? Create Account →
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-[#10B981] hover:bg-emerald-500 disabled:opacity-50 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition cursor-pointer"
                >
                  {authLoading ? "Authenticating..." : "Sign In to PCForge"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="text-base font-semibold">Customer Registration</h2>
                  <button
                    type="button"
                    onClick={() => setAuthMode("login")}
                    className="text-xs text-sky-400 hover:underline cursor-pointer"
                  >
                    ← Back to Sign In
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  className="w-full bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-sm"
                />
                <input
                  type="password"
                  required
                  placeholder="Password"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  className="w-full bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Region (e.g. BARMM, NCR)"
                    value={regForm.region}
                    onChange={(e) => setRegForm({ ...regForm, region: e.target.value })}
                    className="bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-sm"
                  />
                  <select
                    value={regForm.segment}
                    onChange={(e) => setRegForm({ ...regForm, segment: e.target.value })}
                    className="bg-[#020617] border border-slate-700 rounded-lg px-3.5 py-2 text-sm"
                  >
                    <option value="Gamer">Gamer</option>
                    <option value="Workstation">Workstation</option>
                    <option value="Enthusiast">Enthusiast</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-[#10B981] hover:bg-emerald-500 text-slate-950 font-bold py-2.5 rounded-lg text-sm cursor-pointer"
                >
                  {authLoading ? "Creating Account..." : "Register & Open PC Builder"}
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 bg-[#1E293B]/60 border-t lg:border-t-0 lg:border-l border-slate-800 p-8 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Role-Based Portal Access
                </span>
                <span className="text-[11px] text-slate-400">
                  {isDemoMode ? "Presentation Mode ON" : "Production Mode"}
                </span>
              </div>

              {isDemoMode ? (
                <div className="space-y-3">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      onClick={() => handleLogin(acc.email, acc.password)}
                      className="w-full text-left bg-[#0F172A] hover:bg-slate-900 border border-slate-700/80 hover:border-emerald-500/50 rounded-xl p-3.5 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{acc.label}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded border ${acc.badge}`}>
                          {acc.email}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{acc.desc}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="bg-[#0F172A] border border-slate-800 rounded-xl p-5 text-xs text-slate-400 space-y-2">
                  <p className="text-slate-200 font-semibold">Production Security Active</p>
                  <p>
                    Privileged one-click demo sign-in is disabled. Authenticate with your assigned
                    credentials.
                  </p>
                </div>
              )}
            </div>

            <div className="bg-[#020617]/70 border border-slate-800 rounded-xl p-4 text-xs text-slate-400">
              <p className="text-slate-200 font-semibold mb-1">Online Payment & Star Schema ERP</p>
              <p>
                GCash & Maya Sandbox • Decoupled Payment & Fulfillment States • FactRevenue ⋈ 4
                Dimensions
              </p>
            </div>
          </div>
        </div>
      </div>

      <footer className="text-center text-xs text-slate-500 pt-4">
        PCForge E-Commerce Revenue ERP v2.1 • Modular Architecture Edition
      </footer>
    </div>
  );
}