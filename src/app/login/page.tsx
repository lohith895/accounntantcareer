"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Briefcase, Lock, Mail, ArrowRight, ShieldCheck, UserCheck, Building2, User } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { login, user } = useAuth();
  const router = useRouter();

  // If already logged in, redirect
  React.useEffect(() => {
    if (user) {
      if (user.role === "ADMIN") router.push("/admin/dashboard");
      else if (user.role === "EMPLOYER") router.push("/employer/dashboard");
      else if (user.role === "HR_RECRUITER") router.push("/hr/dashboard");
      else router.push("/applicant/dashboard");
    }
  }, [user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await login(email, password);
    setSubmitting(false);

    if (!res.success) {
      setError(res.error || "Login failed");
    }
  };

  const fillQuickLogin = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Password@123");
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link href="/" className="inline-flex items-center gap-2 mb-4 group">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <Briefcase className="w-6 h-6" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-white">
            Accountants<span className="text-blue-400">Career</span>
            <span className="text-xs text-slate-400 font-mono ml-1">.com</span>
          </span>
        </Link>
        <h2 className="text-2xl font-bold tracking-tight text-white">
          Sign in to your portal
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Specialised Recruitment Ecosystem for Accountants & Recruiters
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-8 shadow-2xl backdrop-blur-xl">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm flex items-center gap-2">
              <span className="font-semibold">Error:</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Work Email / Registered Mobile
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
            >
              {submitting ? "Signing in..." : "Access Portal"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Switcher */}
          <div className="mt-8 pt-6 border-t border-slate-700/80">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 text-center mb-3">
              ⚡ Quick Demo 1-Click Access
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => fillQuickLogin("admin@accountantscareer.com")}
                className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-700 hover:border-blue-500 text-slate-300 hover:text-white flex items-center gap-2 transition-all text-left"
              >
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">Admin</div>
                  <div className="text-[10px] text-slate-400 truncate">Platform Control</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => fillQuickLogin("srinivas.employer@example.com")}
                className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-700 hover:border-blue-500 text-slate-300 hover:text-white flex items-center gap-2 transition-all text-left"
              >
                <Building2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">Employer</div>
                  <div className="text-[10px] text-slate-400 truncate">Post & Hire Free</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => fillQuickLogin("ramesh.hr@example.com")}
                className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-700 hover:border-blue-500 text-slate-300 hover:text-white flex items-center gap-2 transition-all text-left"
              >
                <UserCheck className="w-4 h-4 text-purple-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">HR Recruiter</div>
                  <div className="text-[10px] text-slate-400 truncate">₹500 / Placement</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => fillQuickLogin("anil.applicant@example.com")}
                className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-700 hover:border-blue-500 text-slate-300 hover:text-white flex items-center gap-2 transition-all text-left"
              >
                <User className="w-4 h-4 text-blue-400 shrink-0" />
                <div>
                  <div className="font-semibold text-white">Accountant</div>
                  <div className="text-[10px] text-slate-400 truncate">Paid Entitled</div>
                </div>
              </button>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-slate-400">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-blue-400 hover:text-blue-300 font-semibold underline">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

