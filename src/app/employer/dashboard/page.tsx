"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Building2,
  CheckCircle,
  PlusCircle,
  ShieldCheck,
} from "lucide-react";

export default function EmployerDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [vacancies, setVacancies] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [applications, setApplications] = useState<any[]>([]);
  const [placements, setPlacements] = useState<
    Array<{ id: string; applicationId: string; status: string; employerJoiningConfirmed: boolean }>
  >([]);
  const [activeTab, setActiveTab] = useState<"vacancies" | "candidates">("vacancies");
  const [selectingCandidateId, setSelectingCandidateId] = useState<string | null>(null);
  const [schedulingAppId, setSchedulingAppId] = useState<string | null>(null);
  const [interviewRoundType, setInterviewRoundType] = useState("EMPLOYER_ROUND");
  const [interviewScheduledAt, setInterviewScheduledAt] = useState("2026-12-01T10:00");
  const [createdInterviewId, setCreatedInterviewId] = useState<string | null>(null);
  const [offeredSalaryMonthly, setOfferedSalaryMonthly] = useState("35000");
  const [doj, setDoj] = useState("2026-12-01");
  const [actionLoading, setActionLoading] = useState(false);

  const handleScheduleInterview = async (applicationId: string) => {
    try {
      setActionLoading(true);
      const res = await apiFetch<{ id: string }>("/api/interviews", {
        method: "POST",
        body: JSON.stringify({
          applicationId,
          roundType: interviewRoundType,
          scheduledAt: new Date(interviewScheduledAt).toISOString(),
        }),
      });
      setCreatedInterviewId(res.id);
      setSchedulingAppId(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to schedule interview");
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    if (!loading && (!user || (user.role !== "EMPLOYER" && user.role !== "ADMIN"))) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const loadData = async () => {
    try {
      const [dV, dA, dP] = await Promise.all([
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        apiFetch<{ data?: any[] }>("/api/employers/me/vacancies").catch(() => ({ data: [] })),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        apiFetch<{ data?: any[] }>("/api/applications").catch(() => ({ data: [] })),
        apiFetch<{ data?: Array<{ id: string; applicationId: string; status: string; employerJoiningConfirmed: boolean }> }>("/api/placements").catch(() => ({ data: [] })),
      ]);
      setVacancies(dV.data || []);
      setApplications(dA.data || []);
      setPlacements(dP.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (!user || (user.role !== "EMPLOYER" && user.role !== "ADMIN")) return;
    let active = true;
    Promise.all([
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      apiFetch<{ data?: any[] }>("/api/employers/me/vacancies?limit=50").catch(() => ({ data: [] })),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      apiFetch<{ data?: any[] }>("/api/applications?limit=100").catch(() => ({ data: [] })),
      apiFetch<{ data?: Array<{ id: string; applicationId: string; status: string; employerJoiningConfirmed: boolean }> }>("/api/placements").catch(() => ({ data: [] })),
    ]).then(([dV, dA, dP]) => {
      if (!active) return;
      setVacancies(dV.data || []);
      setApplications(dA.data || []);
      setPlacements(dP.data || []);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const handleSubmitDraft = async (vacancyId: string) => {
    setActionLoading(true);
    try {
      await apiFetch(`/api/vacancies/${vacancyId}/submit`, {
        method: "POST",
        body: JSON.stringify({
          comment: "Published from Employer Dashboard",
          autoPublish: true,
        }),
      });
      await loadData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to submit vacancy");
    } finally {
      setActionLoading(false);
    }
  };

  const handleSelectCandidate = async (applicationId: string) => {
    setActionLoading(true);
    try {
      const monthly = parseFloat(offeredSalaryMonthly) || 35000;
      const ctcLPA = parseFloat(((monthly * 12) / 100000).toFixed(2));
      const app = applications.find((a) => a.id === applicationId);
      if (app && app.currentStatus !== "SELECTED") {
        await apiFetch(`/api/applications/${applicationId}/transition`, {
          method: "POST",
          body: JSON.stringify({
            to: "SELECTED",
            comment: `Employer confirmed selection: ₹${monthly.toLocaleString("en-IN")}/- Per Month (₹${ctcLPA} LPA).`,
          }),
        });
      }
      await apiFetch(`/api/applications/${applicationId}/offer`, {
        method: "POST",
        body: JSON.stringify({
          offeredCtcLPA: ctcLPA,
          offeredSalaryMonthly: monthly,
          dateOfJoining: new Date(doj).toISOString(),
        }),
      });
      setSelectingCandidateId(null);
      await loadData();
    } catch {
      alert("Error releasing job offer");
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmJoining = async (applicationId: string) => {
    try {
      const placement = placements.find((p) => p.applicationId === applicationId);
      if (!placement) {
        alert("No accepted placement found for this application yet.");
        return;
      }
      await apiFetch(`/api/placements/${placement.id}/confirm-joining`, {
        method: "POST",
      });
      await loadData();
    } catch {
      alert("Error confirming joining (cannot confirm before Date of Joining)");
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-semibold text-slate-500 animate-pulse">Loading employer ATS...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Organization Banner */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 flex items-center justify-center text-white shadow-md shadow-emerald-500/20 text-2xl font-bold">
                <Building2 className="w-8 h-8" />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-slate-900">
                    {user.employer?.organizationName || user.fullName}
                  </h1>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Verified Business
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1">
                  Employer Recruitment Model: 100% Free Vacancy Publishing • Managed by Freelance Recruiters
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                    Zero Employer Charges
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">
                    AP & Telangana Coverage
                  </span>
                </div>
              </div>
            </div>

            <Link
              href="/post-job"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-600/20 transition-all shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              Post Vacancy (Free)
            </Link>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 mb-6 gap-8">
          <button
            onClick={() => setActiveTab("vacancies")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "vacancies"
                ? "text-emerald-600 border-b-2 border-emerald-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            My Vacancies ({vacancies.length})
          </button>

          <button
            onClick={() => setActiveTab("candidates")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "candidates"
                ? "text-emerald-600 border-b-2 border-emerald-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Candidate Shortlists & Joinees ({applications.length})
          </button>
        </div>

        {/* TAB 1: VACANCIES */}
        {activeTab === "vacancies" && (
          <div className="space-y-4">
            {vacancies.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                No vacancies posted yet. Post your first vacancy for free.
              </div>
            ) : (
              vacancies.map((vac) => {
                const statusBadgeMap: Record<string, { label: string; cls: string }> = {
                  DRAFT: { label: "Draft", cls: "bg-slate-100 text-slate-700" },
                  SUBMITTED: { label: "Submitted • Pending Approval", cls: "bg-amber-100 text-amber-800" },
                  UNDER_REVIEW: { label: "Under Admin Review", cls: "bg-amber-100 text-amber-800" },
                  APPROVED: { label: "Approved • Publishing", cls: "bg-blue-100 text-blue-800" },
                  PUBLISHED: { label: "Live on Jobs Board", cls: "bg-emerald-100 text-emerald-800" },
                  ASSIGNED: { label: "HR Recruiter Assigned", cls: "bg-purple-100 text-purple-800" },
                  REJECTED: { label: "Rejected", cls: "bg-rose-100 text-rose-800" },
                  CLOSED: { label: "Closed", cls: "bg-slate-200 text-slate-700" },
                };
                const badge = statusBadgeMap[vac.status] || { label: vac.status, cls: "bg-slate-100 text-slate-700" };
                const step =
                  vac.status === "ASSIGNED"
                    ? 3
                    : vac.status === "PUBLISHED"
                      ? 2
                      : vac.status === "SUBMITTED" || vac.status === "UNDER_REVIEW" || vac.status === "APPROVED"
                        ? 1
                        : 0;
                const appCount =
                  vac.applicationCount ??
                  applications.filter((a) => String(a.vacancyId) === String(vac.id)).length;

                return (
                <div
                  key={vac.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:border-emerald-300 transition-all space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-semibold text-slate-400">{vac.publicRef}</span>
                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${badge.cls}`}>
                          {badge.label}
                        </span>
                        {vac.enhancedAiDescription && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                            AI-Enhanced JD
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1.5">{vac.jobTitle}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {vac.category ? `${vac.category} • ` : ""}{vac.district}, {vac.state} • ₹{vac.salaryMinLPA} - {vac.salaryMaxLPA} LPA • {vac.vacanciesCount ?? 1} Opening{(vac.vacanciesCount ?? 1) > 1 ? "s" : ""}
                      </p>
                      {Array.isArray(vac.softwareRequirements) && vac.softwareRequirements.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {vac.softwareRequirements.slice(0, 5).map((sw: string) => (
                            <span key={sw} className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                              {sw}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="sm:text-right flex flex-col sm:items-end gap-1.5 shrink-0">
                      <span className="text-xs text-slate-500 block">
                        Applicants: <strong>{appCount}</strong>
                      </span>
                      <div className="flex items-center gap-2">
                        {vac.status === "DRAFT" && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => handleSubmitDraft(vac.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-all disabled:opacity-50"
                          >
                            Publish Job
                          </button>
                        )}
                        <Link
                          href={`/jobs/${vac.id}`}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 hover:border-emerald-300 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-all"
                        >
                          Preview Job
                        </Link>
                      </div>
                    </div>
                  </div>

                  {vac.status !== "REJECTED" && vac.status !== "CLOSED" && (
                    <div className="pt-3 border-t border-slate-100 grid grid-cols-3 gap-2 text-[11px]">
                      <div className={`px-2.5 py-1.5 rounded-lg font-medium text-center ${step >= 1 ? "bg-emerald-50 text-emerald-800" : "bg-slate-50 text-slate-400"}`}>
                        1. Submitted
                      </div>
                      <div className={`px-2.5 py-1.5 rounded-lg font-medium text-center ${step >= 2 ? "bg-emerald-50 text-emerald-800" : "bg-slate-50 text-slate-400"}`}>
                        2. Live on Jobs Board
                      </div>
                      <div className={`px-2.5 py-1.5 rounded-lg font-medium text-center ${step >= 3 ? "bg-purple-50 text-purple-800" : "bg-slate-50 text-slate-400"}`}>
                        3. HR Recruiter Assigned
                      </div>
                    </div>
                  )}
                </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 2: CANDIDATES */}
        {activeTab === "candidates" && (
          <div className="space-y-4">
            {applications.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                No candidate applications received yet.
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
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          {app.currentStatus}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{app.applicant?.fullName || "Candidate"}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                        <span>{app.applicant?.highestQualification || "—"}</span>
                        <span>•</span>
                        <span>{app.applicant?.totalExperienceYears ?? 0} yrs experience</span>
                        <span>•</span>
                        <span>Tally: {app.applicant?.tallyPrimeLevel || "—"}</span>
                        <span>•</span>
                        <span>GST: {app.applicant?.gstKnowledgeLevel || "—"}</span>
                      </p>
                      {app.placement && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-200">
                            Offer: ₹{(app.placement.offeredSalaryMonthly || (app.placement.offeredCtcLPA * 100000 / 12)).toLocaleString("en-IN")}/- Per Month
                          </span>
                          <span className="text-[11px] text-slate-500">
                            (DOJ: {new Date(app.placement.dateOfJoining).toLocaleDateString()})
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Employer Selection Actions */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSchedulingAppId(schedulingAppId === app.id ? null : app.id)}
                        className="px-3 py-2 rounded-xl border border-blue-200 hover:bg-blue-50 text-blue-700 text-xs font-semibold transition-all"
                      >
                        Schedule Interview
                      </button>

                      {app.currentStatus !== "SELECTED" && app.currentStatus !== "JOINED" && (
                        <button
                          onClick={() => setSelectingCandidateId(app.id)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-all"
                        >
                          Select & Release Offer
                        </button>
                      )}

                      {app.currentStatus === "SELECTED" && (
                        <button
                          onClick={() => handleConfirmJoining(app.id)}
                          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          Confirm Candidate Joining
                        </button>
                      )}

                      {app.currentStatus === "JOINED" && (
                        <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" /> Joining Confirmed (7-Day Cooling)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Interview Scheduler inline form */}
                  {schedulingAppId === app.id && (
                    <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl flex flex-wrap items-end gap-3">
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">Round</label>
                        <select
                          value={interviewRoundType}
                          onChange={(e) => setInterviewRoundType(e.target.value)}
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        >
                          <option value="HR_SCREENING">HR Screening</option>
                          <option value="PRACTICAL_TEST">Practical Test</option>
                          <option value="EMPLOYER_ROUND">Employer Round</option>
                          <option value="FINAL">Final</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">Date & Time</label>
                        <input
                          type="datetime-local"
                          value={interviewScheduledAt}
                          onChange={(e) => setInterviewScheduledAt(e.target.value)}
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => void handleScheduleInterview(app.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        Confirm Interview
                      </button>
                    </div>
                  )}
                  {createdInterviewId && (
                    <div className="mt-2 text-xs text-blue-700">
                      Interview scheduled:{" "}
                      <Link href={`/interviews/${createdInterviewId}`} className="underline font-semibold">
                        Open Room
                      </Link>
                    </div>
                  )}

                  {/* Offer release modal / inline form */}
                  {selectingCandidateId === app.id && (
                    <div className="mt-4 p-5 bg-emerald-50/90 border border-emerald-300 rounded-2xl shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <div className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                          <CheckCircle className="w-4 h-4 text-emerald-600" />
                          <span>Enter Formal Job Offer & Date of Joining</span>
                        </div>
                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-200/80 px-2 py-0.5 rounded-full">
                          Monthly Salary Mode
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-3">
                        <div>
                          <label className="text-xs font-semibold text-slate-800 block mb-1">
                            Offered Salary (Per Month)
                          </label>
                          <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-semibold text-xs">
                              ₹
                            </span>
                            <input
                              type="number"
                              step="500"
                              value={offeredSalaryMonthly}
                              onChange={(e) => setOfferedSalaryMonthly(e.target.value)}
                              placeholder="35000"
                              className="w-full bg-white border border-emerald-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 rounded-xl pl-7 pr-24 py-2.5 text-sm font-bold text-slate-900 shadow-sm"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-emerald-700 font-semibold text-xs bg-emerald-50 px-1.5 py-0.5 rounded">
                              / month
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-600 mt-1.5 font-medium">
                            <span className="text-emerald-700 font-semibold">
                              ₹{parseInt(offeredSalaryMonthly || "0").toLocaleString("en-IN")}/- Per Month
                            </span>
                            <span className="text-slate-400">
                              (Annualized: ₹{((parseFloat(offeredSalaryMonthly || "0") * 12) / 100000).toFixed(2)} LPA)
                            </span>
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-semibold text-slate-800 block mb-1">
                            Date of Joining (DOJ)
                          </label>
                          <input
                            type="date"
                            value={doj}
                            onChange={(e) => setDoj(e.target.value)}
                            className="w-full bg-white border border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 rounded-xl p-2.5 text-sm text-slate-800 shadow-sm"
                          />
                          <p className="text-[11px] text-slate-500 mt-1.5">
                            Activates candidate joining verification & 7-day retention window
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-emerald-200/60">
                        <button
                          onClick={() => handleSelectCandidate(app.id)}
                          disabled={actionLoading}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm shadow-emerald-600/20 transition-all flex items-center gap-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          {actionLoading ? "Submitting Offer..." : `Confirm Offer of ₹${parseInt(offeredSalaryMonthly || "0").toLocaleString("en-IN")}/- Per Month`}
                        </button>
                        <button
                          onClick={() => setSelectingCandidateId(null)}
                          className="px-3.5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-medium text-xs transition-colors"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
