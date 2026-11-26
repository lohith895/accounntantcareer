"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Briefcase,
  CheckCircle2,
  Award,
  AlertCircle,
  CreditCard,
  Building2,
  MapPin,
  BookOpen,
  ArrowRight,
  Sparkles,
} from "lucide-react";

export default function ApplicantDashboard() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"applications" | "passport" | "profile">("applications");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [applications, setApplications] = useState<any[]>([]);
  const [skillRecords, setSkillRecords] = useState<
    Array<{
      id: string;
      category: string;
      score: number;
      maxScore: number;
      percentage: number;
      verifiedStatus: string;
    }>
  >([]);
  const [assessmentTemplates, setAssessmentTemplates] = useState<
    Array<{ id: string; title: string; category: string; description?: string }>
  >([]);
  const [startingTemplateId, setStartingTemplateId] = useState<string | null>(null);
  const [offers, setOffers] = useState<
    Array<{ id: string; offeredCtcLPA: number; offeredSalaryMonthly: number; dateOfJoining: string; status: string }>
  >([]);
  const [placements, setPlacements] = useState<
    Array<{ id: string; status: string; dateOfJoining: string; candidateJoiningConfirmed: boolean }>
  >([]);
  const [interviews, setInterviews] = useState<
    Array<{ id: string; applicationId: string; roundType: string; scheduledAt: string; status: string }>
  >([]);
  const [payingFee, setPayingFee] = useState(false);
  const [, setPaymentSuccess] = useState(false);

  useEffect(() => {
    if (!loading && (!user || user.role !== "APPLICANT")) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const fetchApplications = async () => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = await apiFetch<{ data?: any[] }>("/api/applicants/me/applications");
      setApplications(data.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (user && user.role === "APPLICANT") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      apiFetch<{ data?: any[] }>("/api/applicants/me/applications")
        .then((data) => setApplications(data.data || []))
        .catch((e) => console.error(e));
      apiFetch<{
        records?: Array<{
          id: string;
          category: string;
          score: number;
          maxScore: number;
          percentage: number;
          verifiedStatus: string;
        }>;
      }>("/api/applicants/me/skill-passport")
        .then((res) => setSkillRecords(res.records || []))
        .catch((e) => console.error(e));
      apiFetch<{ data?: Array<{ id: string; title: string; category: string; description?: string }> }>(
        "/api/assessment-templates",
      )
        .then((res) => setAssessmentTemplates(res.data || []))
        .catch((e) => console.error(e));
      apiFetch<{ data?: Array<{ id: string; offeredCtcLPA: number; offeredSalaryMonthly: number; dateOfJoining: string; status: string }> }>("/api/offers/me")
        .then((res) => setOffers(res.data || []))
        .catch((e) => console.error(e));
      apiFetch<{ data?: Array<{ id: string; status: string; dateOfJoining: string; candidateJoiningConfirmed: boolean }> }>("/api/placements")
        .then((res) => setPlacements(res.data || []))
        .catch((e) => console.error(e));
      apiFetch<{ data?: Array<{ id: string; applicationId: string; roundType: string; scheduledAt: string; status: string }> }>("/api/interviews")
        .then((res) => setInterviews(res.data || []))
        .catch((e) => console.error(e));
    }
  }, [user]);

  const handleRespondOffer = async (offerId: string, decision: "accept" | "decline") => {
    try {
      await apiFetch(`/api/offers/${offerId}/${decision}`, { method: "POST" });
      const [oRes, pRes] = await Promise.all([
        apiFetch<{ data?: typeof offers }>("/api/offers/me"),
        apiFetch<{ data?: typeof placements }>("/api/placements"),
      ]);
      setOffers(oRes.data || []);
      setPlacements(pRes.data || []);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Failed to update offer");
    }
  };

  const handleConfirmJoining = async (placementId: string) => {
    try {
      await apiFetch(`/api/placements/${placementId}/confirm-joining`, { method: "POST" });
      const pRes = await apiFetch<{ data?: typeof placements }>("/api/placements");
      setPlacements(pRes.data || []);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Joining can only be confirmed on or after Date of Joining");
    }
  };

  const handleStartAssessment = async (templateId: string) => {
    try {
      setStartingTemplateId(templateId);
      const attempt = await apiFetch<{ id: string }>(`/api/assessments/${templateId}/attempts`, {
        method: "POST",
      });
      router.push(`/assessments/${attempt.id}`);
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Unable to start assessment");
    } finally {
      setStartingTemplateId(null);
    }
  };

  const loadRazorpayScript = (): Promise<boolean> =>
    new Promise((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if ((window as unknown as { Razorpay?: unknown }).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

  const handlePayEntitlementFee = async () => {
    setPayingFee(true);
    try {
      const order = await apiFetch<{
        orderId: string;
        amountPaise: number;
        currency: string;
        keyId: string;
      }>("/api/payments/orders", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({}),
      });

      const loaded = await loadRazorpayScript();
      const RazorpayCtor = (
        window as unknown as {
          Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
        }
      ).Razorpay;

      if (!loaded || !RazorpayCtor) {
        alert("Unable to load Razorpay Checkout. Please check your connection.");
        return;
      }

      const rzp = new RazorpayCtor({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: "AccountantsCareer.com",
        description: "One-time ₹299 Platform Entitlement",
        order_id: order.orderId,
        prefill: {
          name: user?.fullName,
          email: user?.email,
          contact: user?.phone || "",
        },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await apiFetch("/api/payments/verify", {
              method: "POST",
              body: JSON.stringify({
                orderId: resp.razorpay_order_id,
                paymentId: resp.razorpay_payment_id,
                signature: resp.razorpay_signature,
              }),
            });
            setPaymentSuccess(true);
            await refreshUser();
            await fetchApplications();
          } catch (err) {
            alert(err instanceof ApiError ? err.message : "Payment verification failed");
          }
        },
      });
      rzp.open();
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Payment processing error");
    } finally {
      setPayingFee(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-sm font-semibold text-slate-500 animate-pulse">Loading portal...</div>
      </div>
    );
  }

  const isEntitled = user.applicant?.isEntitled ?? false;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Header Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 text-2xl font-bold">
                {user.fullName.charAt(0)}
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-slate-900">{user.fullName}</h1>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                    Accountant
                  </span>
                </div>
                <p className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                  <span>{user.email}</span>
                  {user.phone && <span>• {user.phone}</span>}
                  <span>• {user.applicant?.currentCity || "Andhra Pradesh"}</span>
                </p>
                <div className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-medium">
                    Exp: {user.applicant?.totalExperienceYears ?? 0} yrs
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">
                    AP & Telangana Target
                  </span>
                </div>
              </div>
            </div>

            {/* Entitlement Status Banner */}
            <div className="sm:text-right">
              {isEntitled ? (
                <div className="inline-flex flex-col sm:items-end">
                  <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>₹299 Entitlement Active</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">Unlimited Applications Enabled</p>
                </div>
              ) : (
                <div className="inline-flex flex-col sm:items-end">
                  <button
                    onClick={handlePayEntitlementFee}
                    disabled={payingFee}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-md shadow-blue-600/20 transition-all disabled:opacity-50"
                  >
                    <CreditCard className="w-4 h-4" />
                    {payingFee ? "Processing..." : "Activate Entitlement (₹299)"}
                  </button>
                  <p className="text-[11px] text-amber-600 mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    One-time fee unlocks unlimited job applications
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 mb-6 gap-8">
          <button
            onClick={() => setActiveTab("applications")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "applications"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            My Job Applications ({applications.length})
          </button>

          <button
            onClick={() => setActiveTab("passport")}
            className={`pb-3 text-sm font-semibold transition-all relative flex items-center gap-1.5 ${
              activeTab === "passport"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Award className="w-4 h-4" />
            Skill Passport & Assessments
          </button>

          <button
            onClick={() => setActiveTab("profile")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "profile"
                ? "text-blue-600 border-b-2 border-blue-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Professional Profile & Skills
          </button>
        </div>

        {/* TAB 1: APPLICATIONS */}
        {activeTab === "applications" && (
          <div className="space-y-4">
            {offers.filter((o) => o.status === "RELEASED").map((offer) => (
              <div key={offer.id} className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase text-emerald-800">Formal Job Offer Released</span>
                  <div className="text-sm font-bold text-slate-900 mt-0.5">
                    ₹{offer.offeredSalaryMonthly.toLocaleString("en-IN")}/month ({offer.offeredCtcLPA} LPA) • DOJ: {new Date(offer.dateOfJoining).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRespondOffer(offer.id, "accept")}
                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    Accept Offer
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRespondOffer(offer.id, "decline")}
                    className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}

            {interviews
              .filter((iv) => iv.status === "SCHEDULED")
              .map((iv) => (
                <div key={iv.id} className="bg-purple-50 border border-purple-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-purple-800">
                      Scheduled Video Interview ({iv.roundType})
                    </span>
                    <div className="text-xs text-slate-700 mt-0.5">
                      Scheduled for: {new Date(iv.scheduledAt).toLocaleString()}
                    </div>
                  </div>
                  <Link
                    href={`/interviews/${iv.id}`}
                    className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 shrink-0 text-center"
                  >
                    Join Interview Room
                  </Link>
                </div>
              ))}

            {placements.map((pl) => (
              <div key={pl.id} className="bg-blue-50 border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-bold uppercase text-blue-800">Placement Status: {pl.status}</span>
                  <div className="text-xs text-slate-700 mt-0.5">
                    DOJ: {new Date(pl.dateOfJoining).toLocaleDateString()}
                  </div>
                </div>
                {!pl.candidateJoiningConfirmed && (
                  <button
                    type="button"
                    onClick={() => void handleConfirmJoining(pl.id)}
                    className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    Confirm Joining
                  </button>
                )}
              </div>
            ))}

            {applications.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-base font-semibold text-slate-800">No applications submitted yet</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Explore verified accounting vacancies across Visakhapatnam, Vijayawada, Guntur, Hyderabad and more.
                </p>
                <Link
                  href="/jobs"
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-all"
                >
                  Browse Accounting Vacancies
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            ) : (
              applications.map((app) => (
                <div
                  key={app.id}
                  className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm hover:border-blue-300 transition-all"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-semibold text-slate-400">
                          {app.applicationNumber}
                        </span>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                          {app.currentStatus}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 mt-1">{app.vacancy?.jobTitle ?? "Accounting Role"}</h3>
                      <p className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          {app.vacancy?.employer?.tradeName || app.vacancy?.employer?.industry || "Verified Employer"}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {app.vacancy?.district ?? "AP & TS"}{app.vacancy?.state ? `, ${app.vacancy.state}` : ""}
                        </span>
                        <span>
                          ₹{app.vacancy?.salaryMinLPA ?? 0} - {app.vacancy?.salaryMaxLPA ?? 0} LPA
                        </span>
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-slate-400">
                        Applied: {new Date(app.appliedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Recruiter / Progress notes */}
                  {app.hrNotes && (
                    <div className="mt-4 p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Recruiter Screening Note:</span> {app.hrNotes}
                    </div>
                  )}

                  {/* Status Timeline Indicator */}
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-center gap-2 overflow-x-auto text-[11px] font-medium text-slate-500">
                    <span className="text-blue-600 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Applied
                    </span>
                    <span>→</span>
                    <span className={app.currentStatus !== "APPLIED" ? "text-blue-600 font-semibold" : ""}>
                      HR Screening
                    </span>
                    <span>→</span>
                    <span className={app.currentStatus.includes("INTERVIEW") || app.currentStatus.includes("SHORTLIST") ? "text-blue-600 font-semibold" : ""}>
                      Interview Round
                    </span>
                    <span>→</span>
                    <span className={app.currentStatus === "SELECTED" || app.currentStatus === "JOINED" ? "text-emerald-600 font-semibold" : ""}>
                      Selection & Offer
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 2: SKILL PASSPORT */}
        {activeTab === "passport" && (
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-500" />
                    Verified Accountant Skill Passport
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Permanent verified skill record shared with recruiters and employers
                  </p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full">
                  Status: Verified
                </span>
              </div>

              {/* Skill Scores Grid */}
              {skillRecords.length === 0 ? (
                <div className="p-6 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-500 mb-6">
                  No verified assessments yet. Take an assessment below to build your Skill Passport.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                  {skillRecords.map((rec) => (
                    <div key={rec.id} className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                      <div className="text-xs text-slate-500 mb-1">{rec.category}</div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-2xl font-bold text-slate-900">{Math.round(rec.percentage)}%</span>
                        <span className="text-[10px] font-semibold text-emerald-600">{rec.verifiedStatus}</span>
                      </div>
                      <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2">
                        <div
                          className="bg-emerald-600 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, rec.percentage))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Available Assessments */}
              <div className="mb-8">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Available Skill Assessments</h3>
                {assessmentTemplates.length === 0 ? (
                  <p className="text-xs text-slate-500">No assessment templates published yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {assessmentTemplates.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-semibold text-slate-900">{tpl.title}</div>
                          <div className="text-xs text-slate-500">{tpl.category}</div>
                        </div>
                        <button
                          type="button"
                          disabled={startingTemplateId === tpl.id}
                          onClick={() => void handleStartAssessment(tpl.id)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold shrink-0"
                        >
                          {startingTemplateId === tpl.id ? "Starting..." : "Start"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* STEPWAY TRAININGS (Optional Upskilling Bridge) */}
              <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-950 text-white border border-blue-800">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-600/40 border border-blue-400 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-amber-300" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300 font-mono">
                        Optional Skill Enhancement Bridge
                      </span>
                      <span className="text-[10px] bg-blue-800 text-blue-200 px-2 py-0.5 rounded">
                        Non-Mandatory
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-white mt-1">
                      STEPWAY TRAININGS — Practical GST & TDS Mastery Workshop
                    </h4>
                    <p className="text-xs text-blue-200 mt-1 max-w-2xl">
                      Based on your Skill Passport assessment, boosting your GSTR-2B ITC reconciliation and TDS 194Q compliance scores can increase your shortlist conversion by 45%.
                    </p>
                    <div className="mt-4 flex items-center gap-3">
                      <a
                        href="#stepway"
                        onClick={(e) => {
                          e.preventDefault();
                          alert("Stepway Trainings integration module: Weekend practical accounting batches in AP & Telangana.");
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        Explore Stepway Courses
                      </a>
                      <span className="text-[11px] text-blue-300">
                        *100% voluntary; all job applications remain unrestricted.
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PROFILE */}
        {activeTab === "profile" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-6">Accounting Profile & Qualifications</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <label className="text-xs text-slate-400 uppercase font-semibold">Highest Qualification</label>
                <p className="font-semibold text-slate-800 mt-1">B.Com (Computers) — Acharya Nagarjuna University (2021)</p>
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase font-semibold">Total Accounting Experience</label>
                <p className="font-semibold text-slate-800 mt-1">{user.applicant?.totalExperienceYears ?? 3.5} Years</p>
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase font-semibold">Primary Accounting Software</label>
                <p className="font-semibold text-slate-800 mt-1">Tally Prime (Expert), Advanced MS Excel</p>
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase font-semibold">Preferred Working Locations</label>
                <p className="font-semibold text-slate-800 mt-1">Visakhapatnam, NTR (Vijayawada), Guntur, Hyderabad</p>
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase font-semibold">Employment Type Preference</label>
                <p className="font-semibold text-slate-800 mt-1">Full-Time (Commercial / Manufacturing)</p>
              </div>
              <div>
                <label className="text-xs text-slate-400 uppercase font-semibold">Expected Salary</label>
                <p className="font-semibold text-slate-800 mt-1">₹4.20 Lakhs per Annum (LPA)</p>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

