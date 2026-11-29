"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  UserCheck,
  Briefcase,
  Building2,
  CheckCircle2,
  AlertCircle,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  Lock,
  Unlock,
  ArrowRight,
} from "lucide-react";

interface HrVacancy {
  id: string;
  publicRef: string;
  jobTitle: string;
  category?: string;
  district: string;
  state: string;
  salaryMinLPA: number;
  salaryMaxLPA: number;
  softwareRequirements?: string[];
  eligibility?: {
    eligible: boolean;
    reason?: string;
  };
  _count?: { applications?: number };
  employer?: {
    organizationName?: string;
    tradeName?: string;
    industry?: string;
    contactPerson?: string;
    contactPhone?: string;
    contactEmail?: string;
  };
  employerContacts?: {
    contactPerson?: string;
    contactPhone?: string;
    contactEmail?: string;
  };
}

interface HrOffer {
  id: string;
  score: number;
  expiresAt: string;
  vacancy?: HrVacancy | null;
}

interface HrApplication {
  id: string;
  vacancyId?: string;
  applicationNumber: string;
  currentStatus: string;
  applicant: {
    fullName: string;
    highestQualification: string;
    totalExperienceYears: number;
    tallyPrimeLevel: string;
    gstKnowledgeLevel: string;
  };
}

export default function HRDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"available" | "active" | "candidates" | "commissions">("active");
  const [availableVacancies, setAvailableVacancies] = useState<HrVacancy[]>([]);
  const [eligibilitySummary, setEligibilitySummary] = useState<{
    eligible: boolean;
    reason?: string;
    cooldownEndsAt?: string;
  } | null>(null);
  const [exclusiveOffers, setExclusiveOffers] = useState<HrOffer[]>([]);
  const [activeVacancies, setActiveVacancies] = useState<HrVacancy[]>([]);
  const [applications, setApplications] = useState<HrApplication[]>([]);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [progressVacancyId, setProgressVacancyId] = useState<string | null>(null);
  const [progressType, setProgressType] = useState("EMPLOYER_CONTACTED");
  const [progressNote, setProgressNote] = useState("");
  const [schedulingAppId, setSchedulingAppId] = useState<string | null>(null);
  const [interviewRoundType, setInterviewRoundType] = useState("HR_SCREENING");
  const [interviewScheduledAt, setInterviewScheduledAt] = useState("2026-12-01T10:00");
  const [scheduledInterviewId, setScheduledInterviewId] = useState<string | null>(null);
  const [reviewAppId, setReviewAppId] = useState<string | null>(null);
  const [gradeAttemptId, setGradeAttemptId] = useState("");
  const [gradeQuestionId, setGradeQuestionId] = useState("");
  const [gradeScore, setGradeScore] = useState("");
  const [aiEvalId, setAiEvalId] = useState("");
  const [commissionData, setCommissionData] = useState<{
    data: Array<{ id: string; amountPaise: number; status: string; fundingSource: string; createdAt: string }>;
    bankDetails: { bankAccountMasked: string | null; bankIfsc: string | null };
    summary: { totalEarnedPaise: number; pendingPaise: number; paidPaise: number };
  } | null>(null);
  const [interviews, setInterviews] = useState<
    Array<{
      id: string;
      applicationId: string;
      roundType: string;
      scheduledAt: string;
      status: string;
      proctoringEvents?: Array<{ type: string; detail?: string; at: string }>;
      aiInterviewReport?: {
        authenticityVerdict: "OWN_WORDS" | "MIXED" | "LIKELY_AI_ASSISTED";
        aiProbabilityPercent: number;
        communicationScore: number;
        technicalDepthScore: number;
        strengths: string[];
        concerns: string[];
        detailedSummary: string;
        questionBreakdown: Array<{ topic: string; assessment: string; originalityNote: string }>;
        proctoringTabSwitches?: number;
        generatedAt: string;
      } | null;
    }>
  >([]);
  const [generatingReportId, setGeneratingReportId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || (user.role !== "HR_RECRUITER" && user.role !== "ADMIN")) return;
    apiFetch<{
      data: Array<{ id: string; amountPaise: number; status: string; fundingSource: string; createdAt: string }>;
      bankDetails: { bankAccountMasked: string | null; bankIfsc: string | null };
      summary: { totalEarnedPaise: number; pendingPaise: number; paidPaise: number };
    }>("/api/hr/me/commissions")
      .then((res) => setCommissionData(res))
      .catch(() => undefined);
    apiFetch<{ data?: typeof interviews }>("/api/interviews")
      .then((res) => setInterviews(res.data || []))
      .catch(() => undefined);
  }, [user]);

  const handleGenerateAiInterviewReport = async (interviewId: string) => {
    try {
      setGeneratingReportId(interviewId);
      setErrorBanner(null);
      await apiFetch(`/api/interviews/${interviewId}/ai-report`, { method: "POST" });
      const res = await apiFetch<{ data?: typeof interviews }>("/api/interviews");
      setInterviews(res.data || []);
      setMessage("Detailed AI interview report generated.");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to generate AI interview report");
    } finally {
      setGeneratingReportId(null);
    }
  };

  const handleScheduleInterview = async (applicationId: string) => {
    try {
      setErrorBanner(null);
      const res = await apiFetch<{ id: string }>("/api/interviews", {
        method: "POST",
        body: JSON.stringify({
          applicationId,
          roundType: interviewRoundType,
          scheduledAt: new Date(interviewScheduledAt).toISOString(),
        }),
      });
      setScheduledInterviewId(res.id);
      setMessage("Interview room scheduled.");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to schedule interview");
    }
  };

  const handleManualGrade = async () => {
    if (!gradeAttemptId || !gradeQuestionId || gradeScore === "") return;
    try {
      setErrorBanner(null);
      await apiFetch(`/api/attempts/${gradeAttemptId}/manual-grade`, {
        method: "POST",
        body: JSON.stringify({
          grades: [{ questionId: gradeQuestionId, score: Number(gradeScore) }],
        }),
      });
      setMessage("Manual grade saved.");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to save grade");
    }
  };

  const handleTriggerAiEval = async () => {
    if (!gradeAttemptId) return;
    try {
      setErrorBanner(null);
      await apiFetch(`/api/attempts/${gradeAttemptId}/ai-evaluation`, {
        method: "POST",
      });
      setMessage("AI evaluation queued.");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to queue AI evaluation");
    }
  };

  const handleReviewAiEval = async (approve: boolean) => {
    if (!aiEvalId) return;
    try {
      setErrorBanner(null);
      await apiFetch(`/api/ai-evaluations/${aiEvalId}/review`, {
        method: "POST",
        body: JSON.stringify({ approve }),
      });
      setMessage(approve ? "AI evaluation approved." : "AI evaluation rejected.");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to review AI evaluation");
    }
  };

  useEffect(() => {
    if (!loading && (!user || (user.role !== "HR_RECRUITER" && user.role !== "ADMIN"))) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const loadData = async () => {
    try {
      const [offersData, myVacanciesData, appsData] = await Promise.all([
        apiFetch<{
          eligibleVacancies?: HrVacancy[];
          publishedVacancies?: HrVacancy[];
          exclusiveOffers?: HrOffer[];
          eligibilitySummary?: { eligible: boolean; reason?: string; cooldownEndsAt?: string };
        }>("/api/hr/me/offers").catch(() => ({
          eligibleVacancies: [],
          publishedVacancies: [],
          exclusiveOffers: [],
          eligibilitySummary: undefined,
        })),
        apiFetch<{ data?: HrVacancy[] }>("/api/hr/me/vacancies").catch(() => ({ data: [] })),
        apiFetch<{ data?: HrApplication[] }>("/api/applications").catch(() => ({ data: [] })),
      ]);

      setAvailableVacancies(offersData.publishedVacancies || offersData.eligibleVacancies || []);
      setEligibilitySummary(offersData.eligibilitySummary || null);
      setExclusiveOffers(offersData.exclusiveOffers || []);
      setActiveVacancies(myVacanciesData.data || []);
      setApplications(appsData.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (!user || (user.role !== "HR_RECRUITER" && user.role !== "ADMIN")) return;
    let active = true;
    Promise.all([
      apiFetch<{
        eligibleVacancies?: HrVacancy[];
        publishedVacancies?: HrVacancy[];
        exclusiveOffers?: HrOffer[];
        eligibilitySummary?: { eligible: boolean; reason?: string; cooldownEndsAt?: string };
      }>("/api/hr/me/offers").catch(() => ({
        eligibleVacancies: [],
        publishedVacancies: [],
        exclusiveOffers: [],
        eligibilitySummary: undefined,
      })),
      apiFetch<{ data?: HrVacancy[] }>("/api/hr/me/vacancies").catch(() => ({ data: [] })),
      apiFetch<{ data?: HrApplication[] }>("/api/applications").catch(() => ({ data: [] })),
    ]).then(([offersData, myVacanciesData, appsData]) => {
      if (!active) return;
      setAvailableVacancies(offersData.publishedVacancies || offersData.eligibleVacancies || []);
      setEligibilitySummary(offersData.eligibilitySummary || null);
      setExclusiveOffers(offersData.exclusiveOffers || []);
      setActiveVacancies(myVacanciesData.data || []);
      setApplications(appsData.data || []);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const handleAcceptVacancy = async (vacancyId: string) => {
    setActionLoading(true);
    setMessage(null);
    setErrorBanner(null);
    try {
      const idempotencyKey = crypto.randomUUID();

      const data = await apiFetch<{ message?: string }>(`/api/vacancies/${vacancyId}/accept`, {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({}),
      });
      setMessage(data.message || "Vacancy claimed successfully! Employer contact details unlocked.");
      await loadData();
      setActiveTab("active");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to claim vacancy";
      setErrorBanner(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReleaseVacancy = async (vacancyId: string) => {
    setActionLoading(true);
    setMessage(null);
    setErrorBanner(null);
    try {
      await apiFetch(`/api/vacancies/${vacancyId}/release`, {
        method: "POST",
        body: JSON.stringify({ reason: "Released from HR desk" }),
      });
      setMessage("Vacancy released back to the pool.");
      await loadData();
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to release vacancy");
    } finally {
      setActionLoading(false);
    }
  };

  const handleLogProgress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!progressVacancyId) return;
    setActionLoading(true);
    setErrorBanner(null);
    setMessage(null);
    try {
      await apiFetch(`/api/vacancies/${progressVacancyId}/progress`, {
        method: "POST",
        body: JSON.stringify({ type: progressType, note: progressNote }),
      });
      setProgressVacancyId(null);
      setProgressNote("");
      setMessage("Recruitment progress logged and SLA timer updated.");
      await loadData();
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Failed to log progress");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRespondOffer = async (offerId: string, action: "accept" | "decline") => {
    setActionLoading(true);
    setErrorBanner(null);
    setMessage(null);
    try {
      await apiFetch(`/api/allocation-offers/${offerId}/${action}`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      setMessage(
        action === "accept"
          ? "Fair-queue offer accepted! Employer contact details unlocked."
          : "Offer declined.",
      );
      await loadData();
      if (action === "accept") setActiveTab("active");
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : `Failed to ${action} offer`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateStatus = async (applicationId: string, toStatus: string) => {
    setErrorBanner(null);
    try {
      if (toStatus === "EMPLOYER_SHORTLISTED") {
        await apiFetch(`/api/applications/${applicationId}/screening`, {
          method: "POST",
          body: JSON.stringify({
            outcome: "PASS",
            notes: "Screened by HR recruiter and verified practical accounting skills.",
            skillsVerified: ["Tally Prime", "GST"],
          }),
        });
        await apiFetch(`/api/applications/${applicationId}/transition`, {
          method: "POST",
          body: JSON.stringify({ to: "INTERVIEW_COMPLETED", comment: "Screening passed" }),
        }).catch(() => undefined);
        await apiFetch(`/api/applications/${applicationId}/transition`, {
          method: "POST",
          body: JSON.stringify({ to: "EMPLOYER_SHORTLISTED", comment: "Submitted to employer" }),
        });
        await apiFetch(`/api/applications/${applicationId}/share`, {
          method: "POST",
          body: JSON.stringify({}),
        });
      } else {
        await apiFetch(`/api/applications/${applicationId}/transition`, {
          method: "POST",
          body: JSON.stringify({ to: toStatus, comment: `Transitioned to ${toStatus}` }),
        });
      }
      await loadData();
    } catch (err) {
      setErrorBanner(err instanceof ApiError ? err.message : "Status update error");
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

        {errorBanner && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            {errorBanner}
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
            Available to Claim ({availableVacancies.length + exclusiveOffers.length})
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
              activeVacancies.map((vac) => {
                const vacApps = applications.filter(
                  (a) => String(a.vacancyId ?? '') === String(vac.id),
                );
                return (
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
                          {vac.employer?.organizationName || vac.employer?.tradeName || "Verified Employer"}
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
                        <span className="font-semibold text-slate-900">
                          {vac.employerContacts?.contactPerson || vac.employer?.contactPerson || "Protected"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Direct Phone:</span>
                        <span className="font-semibold text-slate-900 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-purple-600" />{" "}
                          {vac.employerContacts?.contactPhone || vac.employer?.contactPhone || "Protected"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Email:</span>
                        <span className="font-semibold text-slate-900 flex items-center gap-1">
                          <Mail className="w-3 h-3 text-purple-600" />{" "}
                          {vac.employerContacts?.contactEmail || vac.employer?.contactEmail || "Protected"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-purple-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setProgressVacancyId(vac.id);
                          setProgressType("EMPLOYER_CONTACTED");
                          setProgressNote("");
                        }}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
                      >
                        Log Progress
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleReleaseVacancy(vac.id)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                      >
                        Release
                      </button>
                    </div>
                  </div>

                  {/* APPLICANTS FOR THIS VACANCY */}
                  <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Applicants for This Vacancy ({vacApps.length})
                      </span>
                      {vacApps.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab("candidates")}
                          className="text-xs font-semibold text-purple-600 hover:text-purple-700 underline underline-offset-2"
                        >
                          Manage in Candidates Tab
                        </button>
                      )}
                    </div>
                    {vacApps.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No applicants have applied to this vacancy yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-200">
                        {vacApps.map((app) => (
                          <div key={app.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-semibold text-slate-900">{app.applicant?.fullName || "Applicant"}</span>
                              <span className="text-slate-400 font-mono ml-2">{app.applicationNumber}</span>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {app.applicant?.highestQualification || "—"} • {app.applicant?.totalExperienceYears ?? 0} yrs exp • Tally: {app.applicant?.tallyPrimeLevel || "—"} • GST: {app.applicant?.gstKnowledgeLevel || "—"}
                              </div>
                            </div>
                            <span className="self-start sm:self-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                              {app.currentStatus}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                );
              })
            )}

            {progressVacancyId && (
              <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
                <form
                  onSubmit={handleLogProgress}
                  className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl"
                >
                  <h4 className="text-base font-bold text-slate-900">Log Recruitment Progress</h4>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Progress Milestone
                    </label>
                    <select
                      value={progressType}
                      onChange={(e) => setProgressType(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    >
                      <option value="EMPLOYER_CONTACTED">Employer Contacted</option>
                      <option value="REQUIREMENTS_CONFIRMED">Requirements Confirmed (Activate Claim)</option>
                      <option value="CANDIDATE_CONTACTED">Candidate Contacted</option>
                      <option value="CANDIDATE_SCREENED">Candidate Screened</option>
                      <option value="INTERVIEW_SCHEDULED">Interview Scheduled</option>
                      <option value="EMPLOYER_FEEDBACK_RECORDED">Employer Feedback Recorded</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Notes (min 20 chars for contact/confirmation events)
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={progressNote}
                      onChange={(e) => setProgressNote(e.target.value)}
                      placeholder="Summarize call outcome, confirmed salary/software requirements..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setProgressVacancyId(null)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={actionLoading}
                      className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {actionLoading ? "Saving..." : "Save Progress"}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: AVAILABLE VACANCIES */}
        {activeTab === "available" && (
          <div className="space-y-4">
            {exclusiveOffers.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-purple-700">
                  Exclusive Fair-Queue Offers (6-Hour Window)
                </h3>
                {exclusiveOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="bg-purple-50 border border-purple-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <span className="text-xs font-mono font-semibold text-purple-700">
                        {offer.vacancy?.publicRef || "FAIR-QUEUE"}
                      </span>
                      <h4 className="text-base font-bold text-slate-900 mt-0.5">
                        {offer.vacancy?.jobTitle || "Assigned Accountant Vacancy"}
                      </h4>
                      <p className="text-xs text-slate-600 mt-1">
                        {offer.vacancy?.district}, {offer.vacancy?.state} • Score: {offer.score}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleRespondOffer(offer.id, "accept")}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold"
                      >
                        Accept Offer
                      </button>
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleRespondOffer(offer.id, "decline")}
                        className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {eligibilitySummary && !eligibilitySummary.eligible && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {eligibilitySummary.reason === "HR_COOLDOWN_ACTIVE"
                    ? `24h self-claim cooldown is active${eligibilitySummary.cooldownEndsAt ? ` until ${new Date(eligibilitySummary.cooldownEndsAt).toLocaleString()}` : ""}. Published vacancies are visible below and unlock automatically when cooldown ends.`
                    : eligibilitySummary.reason === "HR_NOT_APPROVED"
                      ? "Your HR recruiter profile is pending Admin approval. Published vacancies will be claimable once approved."
                      : eligibilitySummary.reason === "HR_MAX_ACTIVE_REACHED"
                        ? "You have reached the maximum active vacancies limit. Close or complete an active vacancy before claiming another."
                        : `Vacancy claiming is currently restricted (${eligibilitySummary.reason || "ineligible"}).`}
                </span>
              </div>
            )}

            {availableVacancies.length === 0 && exclusiveOffers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                No unclaimed vacancies at this moment. You will receive notifications as new employers post.
              </div>
            ) : (
              availableVacancies.map((vac) => {
                const canClaim = vac.eligibility?.eligible !== false;
                return (
                <div
                  key={vac.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono font-semibold text-slate-400">{vac.publicRef}</span>
                      {vac.category && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {vac.category}
                        </span>
                      )}
                      {!canClaim && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {vac.eligibility?.reason === "HR_COOLDOWN_ACTIVE"
                            ? "Cooldown Active"
                            : vac.eligibility?.reason === "HR_NOT_APPROVED"
                              ? "Approval Pending"
                              : "Limit Reached"}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1">{vac.jobTitle}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {vac.employer?.industry || "Accounting"} • {vac.district}, {vac.state} • ₹{vac.salaryMinLPA} - {vac.salaryMaxLPA} LPA
                    </p>
                    {vac.softwareRequirements && vac.softwareRequirements.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {vac.softwareRequirements.slice(0, 4).map((sw) => (
                          <span key={sw} className="text-[11px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                            {sw}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-slate-400" />
                      Employer contact details shielded until accepted
                    </div>
                  </div>

                  <button
                    onClick={() => handleAcceptVacancy(vac.id)}
                    disabled={actionLoading || !canClaim}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-md shadow-purple-600/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  >
                    <UserCheck className="w-4 h-4" />
                    {canClaim ? "Accept & Claim Vacancy" : "Claim Locked"}
                  </button>
                </div>
                );
              })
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
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSchedulingAppId(schedulingAppId === app.id ? null : app.id)}
                        className="px-3 py-1.5 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-700 text-xs font-semibold transition-colors"
                      >
                        Schedule Interview
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewAppId(reviewAppId === app.id ? null : app.id)}
                        className="px-3 py-1.5 rounded-lg border border-blue-200 hover:bg-blue-50 text-blue-700 text-xs font-semibold transition-colors"
                      >
                        Grade & AI Review
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(app.id, "EMPLOYER_SHORTLISTED")}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold transition-colors"
                      >
                        Submit to Employer
                      </button>
                    </div>
                  </div>

                  {schedulingAppId === app.id && (
                    <div className="mt-4 p-4 bg-purple-50 border border-purple-200 rounded-xl flex flex-wrap items-end gap-3">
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
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">Scheduled At</label>
                        <input
                          type="datetime-local"
                          value={interviewScheduledAt}
                          onChange={(e) => setInterviewScheduledAt(e.target.value)}
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleScheduleInterview(app.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700"
                      >
                        Create Room
                      </button>
                      {scheduledInterviewId && (
                        <a
                          href={`/interviews/${scheduledInterviewId}`}
                          className="text-xs font-semibold text-purple-800 underline"
                        >
                          Join / Share Room
                        </a>
                      )}
                    </div>
                  )}

                  {reviewAppId === app.id && (
                    <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-xl space-y-3">
                      <div className="text-xs font-bold text-blue-950">Manual Grading & AI Evaluation Review</div>
                      <div className="flex flex-wrap items-end gap-2">
                        <input
                          type="text"
                          value={gradeAttemptId}
                          onChange={(e) => setGradeAttemptId(e.target.value)}
                          placeholder="Attempt ID"
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={gradeQuestionId}
                          onChange={(e) => setGradeQuestionId(e.target.value)}
                          placeholder="Question ID"
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          value={gradeScore}
                          onChange={(e) => setGradeScore(e.target.value)}
                          placeholder="Score"
                          className="w-20 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleManualGrade()}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold"
                        >
                          Save Grade
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTriggerAiEval()}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold"
                        >
                          Run AI Eval
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={aiEvalId}
                          onChange={(e) => setAiEvalId(e.target.value)}
                          placeholder="AI Evaluation ID"
                          className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleReviewAiEval(true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Approve AI Draft
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleReviewAiEval(false)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold"
                        >
                          Reject AI Draft
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Detailed AI Interview Authenticity & Performance Report */}
                  {interviews
                    .filter((iv) => iv.applicationId === app.id)
                    .map((iv) => {
                      const rep = iv.aiInterviewReport;
                      const switches = iv.proctoringEvents?.length ?? rep?.proctoringTabSwitches ?? 0;
                      const verdictBadge =
                        rep?.authenticityVerdict === "OWN_WORDS"
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                          : rep?.authenticityVerdict === "LIKELY_AI_ASSISTED"
                            ? "bg-rose-100 text-rose-800 border-rose-200"
                            : "bg-amber-100 text-amber-800 border-amber-200";
                      return (
                        <div key={iv.id} className="mt-4 p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                              <span>Interview Report ({iv.roundType})</span>
                              <span className="text-[11px] font-normal text-slate-500">
                                {new Date(iv.scheduledAt).toLocaleString()}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                  switches > 0
                                    ? "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                                }`}
                              >
                                {switches === 0 ? "0 Tab Switches" : `${switches} Tab Switch Alert(s)`}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <a
                                href={`/interviews/${iv.id}`}
                                className="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100"
                              >
                                Open Room
                              </a>
                              <button
                                type="button"
                                disabled={generatingReportId === iv.id}
                                onClick={() => void handleGenerateAiInterviewReport(iv.id)}
                                className="px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-semibold"
                              >
                                {generatingReportId === iv.id
                                  ? "Analyzing..."
                                  : rep
                                    ? "Refresh AI Report"
                                    : "Generate AI Report"}
                              </button>
                            </div>
                          </div>

                          {rep && (
                            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 text-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className={`px-2.5 py-0.5 rounded-full font-bold border ${verdictBadge}`}>
                                    {rep.authenticityVerdict === "OWN_WORDS"
                                      ? "Spoke in Own Words"
                                      : rep.authenticityVerdict === "LIKELY_AI_ASSISTED"
                                        ? "Likely AI-Assisted"
                                        : "Mixed / Uncertain"}
                                  </span>
                                  <span className="text-slate-600 font-semibold">
                                    AI Likelihood: {rep.aiProbabilityPercent}%
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 font-semibold text-slate-700">
                                  <span>Communication: {rep.communicationScore}/10</span>
                                  <span>Technical Depth: {rep.technicalDepthScore}/10</span>
                                </div>
                              </div>

                              <p className="text-slate-700 leading-relaxed">{rep.detailedSummary}</p>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-100">
                                  <div className="font-bold text-emerald-900 mb-1">Strengths</div>
                                  <ul className="list-disc pl-4 space-y-0.5 text-emerald-800">
                                    {rep.strengths.map((s, i) => (
                                      <li key={i}>{s}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="p-3 rounded-lg bg-rose-50/70 border border-rose-100">
                                  <div className="font-bold text-rose-900 mb-1">Concerns & Proctoring</div>
                                  {rep.concerns.length === 0 ? (
                                    <p className="text-rose-700">No concerns flagged.</p>
                                  ) : (
                                    <ul className="list-disc pl-4 space-y-0.5 text-rose-800">
                                      {rep.concerns.map((c, i) => (
                                        <li key={i}>{c}</li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </div>

                              {rep.questionBreakdown.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="font-bold text-slate-800">How Candidate Answered (Breakdown)</div>
                                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
                                    {rep.questionBreakdown.map((qb, idx) => (
                                      <div key={idx} className="p-2.5">
                                        <div className="font-semibold text-slate-900">{qb.topic}</div>
                                        <div className="text-slate-600">{qb.assessment}</div>
                                        <div className="text-[11px] text-purple-700 mt-0.5">
                                          Originality: {qb.originalityNote}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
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
                  Bank: {commissionData?.bankDetails.bankAccountMasked ?? "Not set"} • IFSC: {commissionData?.bankDetails.bankIfsc ?? "—"}
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400 block">Total Earned</span>
                <span className="text-2xl font-bold text-emerald-600">
                  ₹{Math.round((commissionData?.summary.totalEarnedPaise ?? 0) / 100)}
                </span>
              </div>
            </div>

            {!commissionData || commissionData.data.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No commissions recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {commissionData.data.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-slate-900">Verified Placement Commission</div>
                      <div className="text-slate-500 text-[11px]">
                        {c.fundingSource} • {new Date(c.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-emerald-600 block">
                        ₹{(c.amountPaise / 100).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full font-semibold">
                        {c.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

