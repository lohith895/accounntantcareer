"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  UserCheck,
  Briefcase,
  Building2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  Users,
  Calendar,
  Lock,
  Unlock,
  ArrowRight,
  TrendingUp,
} from "lucide-react";

export default function HRDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"available" | "active" | "candidates" | "commissions">("active");
  const [availableVacancies, setAvailableVacancies] = useState<any[]>([]);
  const [activeVacancies, setActiveVacancies] = useState<any[]>([]);
  const [applications, setApplications] = useState<any[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || (user.role !== "HR_RECRUITER" && user.role !== "ADMIN"))) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const loadData = async () => {
    try {
      // 1. Fetch available vacancies (not yet allocated)
      const resV = await fetch("/api/vacancies");
      if (resV.ok) {
        const data = await resV.json();
        const all = data.vacancies || [];
        setAvailableVacancies(all.filter((v: any) => !v.allocation || v.allocation.status !== "ACTIVE"));
        setActiveVacancies(all.filter((v: any) => v.allocation && v.allocation.status === "ACTIVE"));
      }

      // 2. Fetch applications for assigned vacancies
      const resA = await fetch("/api/applications");
      if (resA.ok) {
        const dataA = await resA.json();
        setApplications(dataA.applications || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (user && (user.role === "HR_RECRUITER" || user.role === "ADMIN")) {
      loadData();
    }
  }, [user]);

  const handleAcceptVacancy = async (vacancyId: string) => {
    setActionLoading(true);
    setMessage(null);
    try {
      const res = await fetch("/api/vacancies/allocate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vacancyId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessage("Vacancy claimed successfully! Employer contact details unlocked.");
        await loadData();
        setActiveTab("active");
      } else {
        alert(data.error || "Failed to claim vacancy");
      }
    } catch {
      alert("Error claiming vacancy");
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateStatus = async (applicationId: string, toStatus: string) => {
    try {
      const res = await fetch("/api/applications/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, toStatus }),
      });
      if (res.ok) {
        await loadData();
      } else {
        const d = await res.json();
        alert(d.error || "Failed to update status");
      }
    } catch {
      alert("Status update error");
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-semibold text-slate-500 animate-pulse">Loading recruiter desk...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Recruiter Overview Banner */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-purple-500/20 text-2xl font-bold">
                {user.fullName.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-slate-900">{user.fullName}</h1>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Freelance HR Recruiter
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    Approved
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  Commission Model: ₹500 per verified accountant placement • 7-day retention verification
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">Rating: 4.9 ★</span>
                  <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-medium">
                    24h Rolling Cooldown: Ready
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-xl font-bold text-slate-900">{activeVacancies.length} / 5</div>
                <div className="text-[11px] text-slate-500 font-medium">Active Vacancies</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-xl font-bold text-purple-700">{applications.length}</div>
                <div className="text-[11px] text-slate-500 font-medium">Candidates Screened</div>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div className="text-xl font-bold text-emerald-600">₹1,500</div>
                <div className="text-[11px] text-slate-500 font-medium">Earned Placements</div>
              </div>
            </div>
          </div>
        </div>

        {message && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {message}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 mb-6 gap-8">
          <button
            onClick={() => setActiveTab("active")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "active"
                ? "text-purple-600 border-b-2 border-purple-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            My Active Vacancies ({activeVacancies.length})
          </button>

          <button
            onClick={() => setActiveTab("available")}
            className={`pb-3 text-sm font-semibold transition-all relative flex items-center gap-1.5 ${
              activeTab === "available"
                ? "text-purple-600 border-b-2 border-purple-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Available to Claim ({availableVacancies.length})
          </button>

          <button
            onClick={() => setActiveTab("candidates")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "candidates"
                ? "text-purple-600 border-b-2 border-purple-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Candidate Screening & Pipeline ({applications.length})
          </button>

          <button
            onClick={() => setActiveTab("commissions")}
            className={`pb-3 text-sm font-semibold transition-all relative flex items-center gap-1.5 ${
              activeTab === "commissions"
                ? "text-purple-600 border-b-2 border-purple-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <DollarSign className="w-4 h-4" />
            Commission Ledger (₹500 / Placement)
          </button>
        </div>

        {/* TAB 1: MY ACTIVE VACANCIES */}
        {activeTab === "active" && (
          <div className="space-y-4">
            {activeVacancies.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-slate-800">No active vacancies claimed</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Browse available vacancies across AP and Telangana to claim recruitment ownership.
                </p>
                <button
                  onClick={() => setActiveTab("available")}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
                >
                  View Available Vacancies
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              activeVacancies.map((vac) => (
                <div
                  key={vac.id}
                  className="bg-white border border-purple-200 rounded-2xl p-6 shadow-sm hover:border-purple-300 transition-all"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-slate-400">
                          {vac.publicRef}
                        </span>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800">
                          Active Recruitment
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{vac.jobTitle}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <Building2 className="w-3.5 h-3.5 text-purple-600" />
                          {vac.employer.organizationName || vac.employer.tradeName}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {vac.district}, {vac.state}
                        </span>
                        <span>•</span>
                        <span>₹{vac.salaryMinLPA} - {vac.salaryMaxLPA} LPA</span>
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <span className="text-xs text-slate-500 block">
                        Candidates: <strong>{vac._count?.applications || 0} applied</strong>
                      </span>
                      <span className="text-[11px] text-emerald-600 font-semibold block mt-1">
                        SLA Target: Progress within 48 hrs
                      </span>
                    </div>
                  </div>

                  {/* UNLOCKED CONFIDENTIAL EMPLOYER DETAILS */}
                  <div className="mt-4 p-4 bg-purple-50/70 border border-purple-100 rounded-xl">
                    <div className="text-xs font-bold uppercase tracking-wider text-purple-900 flex items-center gap-1.5 mb-2">
                      <Unlock className="w-3.5 h-3.5 text-purple-600" />
                      Authorized Employer Contact (Confidential)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-700">
                      <div>
                        <span className="text-slate-400 block text-[10px]">Contact Person:</span>
                        <span className="font-semibold text-slate-900">{vac.employer.contactPerson || "Srinivasa Rao"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Direct Phone:</span>
                        <span className="font-semibold text-slate-900 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-purple-600" /> {vac.employer.contactPhone || "9848022222"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Email:</span>
                        <span className="font-semibold text-slate-900 flex items-center gap-1">
                          <Mail className="w-3 h-3 text-purple-600" /> {vac.employer.contactEmail || "hr@srikrishnamfg.com"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: AVAILABLE VACANCIES */}
        {activeTab === "available" && (
          <div className="space-y-4">
            {availableVacancies.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                No unclaimed vacancies at this moment. You will receive notifications as new employers post.
              </div>
            ) : (
              availableVacancies.map((vac) => (
                <div
                  key={vac.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <span className="text-xs font-mono font-semibold text-slate-400">{vac.publicRef}</span>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">{vac.jobTitle}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {vac.employer.industry} • {vac.district}, {vac.state} • ₹{vac.salaryMinLPA} - {vac.salaryMaxLPA} LPA
                    </p>
                    <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-slate-400" />
                      Employer contact details shielded until accepted
                    </div>
                  </div>

                  <button
                    onClick={() => handleAcceptVacancy(vac.id)}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md shadow-purple-600/20 transition-all disabled:opacity-50 shrink-0"
                  >
                    <UserCheck className="w-4 h-4" />
                    Accept & Claim Vacancy
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: CANDIDATES */}
        {activeTab === "candidates" && (
          <div className="space-y-4">
            {applications.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                No candidate applications received for your active vacancies yet.
              </div>
            ) : (
              applications.map((app) => (
                <div
                  key={app.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono text-slate-400">{app.applicationNumber}</span>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700">
                          {app.currentStatus}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{app.applicant.fullName}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                        <span>{app.applicant.highestQualification}</span>
                        <span>•</span>
                        <span>{app.applicant.totalExperienceYears} yrs exp</span>
                        <span>•</span>
                        <span>Tally: {app.applicant.tallyPrimeLevel}</span>
                        <span>•</span>
                        <span>GST: {app.applicant.gstKnowledgeLevel}</span>
                      </p>
                    </div>

                    {/* Stage Advancer */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleUpdateStatus(app.id, "INTERVIEW_SCHEDULED")}
                        className="px-3 py-1.5 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-700 text-xs font-semibold transition-colors"
                      >
                        Schedule Interview
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(app.id, "EMPLOYER_SHORTLISTED")}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors"
                      >
                        Submit to Employer
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: COMMISSION LEDGER */}
        {activeTab === "commissions" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Placement Commission Ledger</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Commission earned per verified hire (subject to 7-day retention verification)
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 block">Total Earned</span>
                <span className="text-2xl font-bold text-emerald-600">₹1,500</span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">Senior Accountant Placement</div>
                  <div className="text-slate-500 text-[11px]">Sri Krishna Agro • Joined Nov 2026</div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-emerald-600 block">₹500.00</span>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold">
                    Approved & Paid
                  </span>
                </div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">GST Specialist Placement</div>
                  <div className="text-slate-500 text-[11px]">Deccan Logistics • Joined Nov 2026</div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-emerald-600 block">₹500.00</span>
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold">
                    Approved & Paid
                  </span>
                </div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">Junior Billing Executive</div>
                  <div className="text-slate-500 text-[11px]">Coastal Logistics • In 7-Day Cooling Window</div>
                </div>
                <div className="text-right">
                  <span className="font-bold text-amber-600 block">₹500.00</span>
                  <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-semibold">
                    Pending Cooling (4 days left)
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

