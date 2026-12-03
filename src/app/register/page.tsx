"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Briefcase, Lock, Mail, Phone, User, Building2, UserCheck, ArrowRight } from "lucide-react";

function RegisterFormContent() {
  const [role, setRole] = useState<"APPLICANT" | "EMPLOYER" | "HR_RECRUITER">("APPLICANT");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const { register, user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirect");
  const redirectTarget =
    rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
      ? rawRedirect
      : null;

  // If already logged in, redirect
  React.useEffect(() => {
    if (user) {
      if (redirectTarget) {
        router.push(redirectTarget);
        return;
      }
      if (user.role === "ADMIN") router.push("/admin/dashboard");
      else if (user.role === "EMPLOYER") router.push("/employer/dashboard");
      else if (user.role === "HR_RECRUITER") router.push("/hr/dashboard");
      else router.push("/applicant/dashboard");
    }
  }, [user, router, redirectTarget]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await register({
      fullName,
      email,
      phone,
      password,
      role,
    });

    setSubmitting(false);

    if (!res.success) {
      setError(res.error || "Registration failed");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-xl text-center">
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
          Create your platform account
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Select your role to access specialized accountant recruitment workflows
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-xl px-4">
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-8 shadow-2xl backdrop-blur-xl">
          {/* Role Selection Tabs */}
          <div className="grid grid-cols-3 gap-2 mb-8 bg-slate-900/80 p-1.5 rounded-xl border border-slate-700">
            <button
              type="button"
              onClick={() => setRole("APPLICANT")}
              className={`flex flex-col items-center justify-center py-3 px-2 rounded-lg text-xs font-semibold transition-all ${
                role === "APPLICANT"
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <User className="w-4 h-4 mb-1" />
              <span>Accountant</span>
              <span className="text-[10px] opacity-75 font-normal">Job Seeker</span>
            </button>

            <button
              type="button"
              onClick={() => setRole("EMPLOYER")}
              className={`flex flex-col items-center justify-center py-3 px-2 rounded-lg text-xs font-semibold transition-all ${
                role === "EMPLOYER"
                  ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Building2 className="w-4 h-4 mb-1" />
              <span>Employer</span>
              <span className="text-[10px] opacity-75 font-normal">Post FREE</span>
            </button>

            <button
              type="button"
              onClick={() => setRole("HR_RECRUITER")}
              className={`flex flex-col items-center justify-center py-3 px-2 rounded-lg text-xs font-semibold transition-all ${
                role === "HR_RECRUITER"
                  ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <UserCheck className="w-4 h-4 mb-1" />
              <span>HR Recruiter</span>
              <span className="text-[10px] opacity-75 font-normal">₹500 / Placement</span>
            </button>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-sm flex items-center gap-2">
              <span className="font-semibold">Error:</span> {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                {role === "EMPLOYER" ? "Company / Contact Person Name" : "Full Legal Name"}
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={role === "EMPLOYER" ? "Sri Krishna Agro Products" : "Anil Varma"}
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                  10-Digit Mobile Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="tel"
                    required
                    pattern="[6-9][0-9]{9}"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9848012345"
                    className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                Create Secure Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-11 pr-4 py-3 text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            {/* Informational Callouts based on selected role */}
            <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-700/60 text-xs text-slate-300 space-y-1">
              {role === "APPLICANT" && (
                <p>
                  🎓 <strong>Accountant Profile:</strong> Free profile setup & skill assessments. One-time ₹299 platform maintenance fee unlocks unlimited job applications across AP & Telangana.
                </p>
              )}
              {role === "EMPLOYER" && (
                <p>
                  🏢 <strong>Employer Benefits:</strong> 100% Free vacancy publishing. Anonymous public listings protect privacy until authorized recruiter screening.
                </p>
              )}
              {role === "HR_RECRUITER" && (
                <p>
                  💼 <strong>Recruiter Commission:</strong> Earn ₹500 verified placement commission. Mandatory admin document verification prior to vacancy claims.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full mt-4 py-3.5 px-4 rounded-xl text-white font-semibold text-sm shadow-lg flex items-center justify-center gap-2 transition-all disabled:opacity-50 ${
                role === "APPLICANT"
                  ? "bg-blue-600 hover:bg-blue-500 shadow-blue-600/30"
                  : role === "EMPLOYER"
                  ? "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/30"
                  : "bg-purple-600 hover:bg-purple-500 shadow-purple-600/30"
              }`}
            >
              {submitting ? "Creating Account..." : `Register as ${role === "APPLICANT" ? "Accountant" : role === "EMPLOYER" ? "Employer" : "HR Recruiter"}`}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-400">
            Already registered?{" "}
            <Link
              href={redirectTarget ? `/login?redirect=${encodeURIComponent(redirectTarget)}` : "/login"}
              className="text-blue-400 hover:text-blue-300 font-semibold underline"
            >
              Sign in to your portal
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
          Loading registration...
        </div>
      }
    >
      <RegisterFormContent />
    </Suspense>
  );
}

