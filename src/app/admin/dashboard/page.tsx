"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  ShieldCheck,
  Users,
  Building2,
  Briefcase,
  DollarSign,
  UserCheck,
  CheckCircle,
  XCircle,
  Settings,
  TrendingUp,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";

export default function AdminDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "approvals" | "finance" | "config">("overview");
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!loading && (!user || user.role !== "ADMIN")) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const loadAdminData = async () => {
    try {
      const res = await fetch("/api/admin/overview");
      if (res.ok) {
        const d = await res.json();
        setData(d);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (user && user.role === "ADMIN") {
      loadAdminData();
    }
  }, [user]);

  const handleHRApproval = async (hrId: string, status: "APPROVED" | "REJECTED") => {
    setActionLoading(true);
    try {
      const res = await fetch("/api/admin/hr-approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hrId, status }),
      });
      if (res.ok) {
        await loadAdminData();
      } else {
        alert("Failed to update HR recruiter status");
      }
    } catch {
      alert("Error updating status");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-semibold text-slate-500 animate-pulse">Loading admin control centre...</div>
      </div>
    );
  }

  const metrics = data?.metrics;
  const financials = metrics?.financials;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Admin Header */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 text-white shadow-xl mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-700 flex items-center justify-center text-white shadow-lg shadow-amber-500/20">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold tracking-tight">Platform Control Centre</h1>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Super Admin
                  </span>
                </div>
                <p className="text-sm text-slate-400 mt-1">
                  AccountantsCareer.com Ecosystem Oversight & Financial Ledgers
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Accountants</span>
              <Users className="w-4 h-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{metrics?.totalApplicants ?? 0}</div>
            <div className="text-[11px] text-slate-500 mt-1">₹299 Subscription Pool</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Employers</span>
              <Building2 className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{metrics?.totalEmployers ?? 0}</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-1">100% Free Job Posting</div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">HR Recruiters</span>
              <UserCheck className="w-4 h-4 text-purple-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{metrics?.totalHRs ?? 0}</div>
            <div className="text-[11px] text-purple-600 font-semibold mt-1">
              {data?.pendingHRs?.length ?? 0} Pending Verification
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Placements</span>
              <Briefcase className="w-4 h-4 text-teal-500" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2">{metrics?.totalPlacements ?? 0}</div>
            <div className="text-[11px] text-teal-600 font-semibold mt-1">Verified Placements</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 mb-6 gap-8">
          <button
            onClick={() => setActiveTab("overview")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "overview"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Ecosystem Overview
          </button>

          <button
            onClick={() => setActiveTab("approvals")}
            className={`pb-3 text-sm font-semibold transition-all relative flex items-center gap-1.5 ${
              activeTab === "approvals"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <UserCheck className="w-4 h-4" />
            HR Recruiter Approvals ({data?.pendingHRs?.length ?? 0})
          </button>

          <button
            onClick={() => setActiveTab("finance")}
            className={`pb-3 text-sm font-semibold transition-all relative flex items-center gap-1.5 ${
              activeTab === "finance"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <DollarSign className="w-4 h-4" />
            Financial & Commission Ledgers
          </button>

          <button
            onClick={() => setActiveTab("config")}
            className={`pb-3 text-sm font-semibold transition-all relative flex items-center gap-1.5 ${
              activeTab === "config"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Settings className="w-4 h-4" />
            System Configuration
          </button>
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h3 className="text-base font-bold text-slate-900 mb-4">Platform Health & Business Alignment</h3>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900 leading-relaxed mb-6">
                <strong>Commercial Model Status:</strong> Employers post vacancies 100% free. Accountants contribute a one-time ₹299 maintenance fee for unlimited applications. Freelance HR Recruiters receive ₹500 per verified placement, funded via the configurable platform ledger.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs text-slate-400">Total Published Vacancies</div>
                  <div className="text-xl font-bold text-slate-900 mt-1">{metrics?.totalVacancies ?? 0}</div>
                  <div className="text-[11px] text-slate-500 mt-1">Andhra Pradesh & Telangana</div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs text-slate-400">Applications Handled</div>
                  <div className="text-xl font-bold text-slate-900 mt-1">{metrics?.totalApplications ?? 0}</div>
                  <div className="text-[11px] text-slate-500 mt-1">Screened through HR desk</div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="text-xs text-slate-400">Verified Joinees</div>
                  <div className="text-xl font-bold text-emerald-600 mt-1">{metrics?.totalPlacements ?? 0}</div>
                  <div className="text-[11px] text-emerald-700 mt-1">Subject to 7-day cooling</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: HR APPROVALS */}
        {activeTab === "approvals" && (
          <div className="space-y-4">
            {(!data?.pendingHRs || data.pendingHRs.length === 0) ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                No pending HR recruiter applications requiring verification.
              </div>
            ) : (
              data.pendingHRs.map((hr: any) => (
                <div
                  key={hr.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      Pending Verification
                    </span>
                    <h4 className="text-base font-bold text-slate-900 mt-1">{hr.fullName}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      {hr.email} • {hr.mobileNumber} • {hr.totalRecruitmentExpYears} yrs exp ({hr.accountingHiringExpYears} yrs in accounting)
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Availability: {hr.workingHoursAvailability} • Languages: {hr.languagesSpoken}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleHRApproval(hr.id, "APPROVED")}
                      disabled={actionLoading}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      Approve Recruiter
                    </button>
                    <button
                      onClick={() => handleHRApproval(hr.id, "REJECTED")}
                      disabled={actionLoading}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: FINANCIAL LEDGER */}
        {activeTab === "finance" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-6">Commission & Revenue Ledger</h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-xs text-slate-400 block">Applicant Maintenance Fee Pool</span>
                <span className="text-2xl font-bold text-blue-600 block mt-1">
                  ₹{financials?.applicantRevenue ?? 0}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">From ₹299 one-time subscriptions</span>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-xs text-slate-400 block">Total HR Commission Liabilities</span>
                <span className="text-2xl font-bold text-purple-600 block mt-1">
                  ₹{financials?.totalCommissionLiability ?? 0}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">At ₹500 per placement</span>
              </div>

              <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                <span className="text-xs text-slate-400 block">Commissions Disbursed</span>
                <span className="text-2xl font-bold text-emerald-600 block mt-1">
                  ₹{financials?.paidCommissions ?? 0}
                </span>
                <span className="text-[11px] text-emerald-700 mt-1 block">After 7-day retention clearance</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
              💡 <strong>Deficit Safeguard Architecture:</strong> The platform maintains an auditable ledger that separates candidate subscriptions from commission liabilities. Funding is configured to automatically draw from <em>PLATFORM_SUBSIDY</em> without disrupting payouts.
            </div>
          </div>
        )}

        {/* TAB 4: CONFIGURATION */}
        {activeTab === "config" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-6">System Parameters & Rules</h3>
            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">APPLICANT_FEE_INR</div>
                  <div className="text-slate-500 text-[11px]">One-time fee for unlimited applications</div>
                </div>
                <div className="font-mono font-bold text-blue-600">₹299</div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">HR_COMMISSION_DEFAULT_INR</div>
                  <div className="text-slate-500 text-[11px]">Commission payable per verified hire</div>
                </div>
                <div className="font-mono font-bold text-purple-600">₹500</div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">COOLING_PERIOD_DAYS</div>
                  <div className="text-slate-500 text-[11px]">Retention period before commission payout</div>
                </div>
                <div className="font-mono font-bold text-slate-900">7 Days</div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">HR_ROLLING_COOLDOWN_HOURS</div>
                  <div className="text-slate-500 text-[11px]">Minimum delay between vacancy claims</div>
                </div>
                <div className="font-mono font-bold text-slate-900">24 Hours</div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">HR_MAX_ACTIVE_VACANCIES</div>
                  <div className="text-slate-500 text-[11px]">Maximum concurrent vacancies per HR</div>
                </div>
                <div className="font-mono font-bold text-slate-900">5 Vacancies</div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

