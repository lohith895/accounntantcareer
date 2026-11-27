"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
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

interface PendingHrItem {
  id: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  totalRecruitmentExpYears: number;
  accountingHiringExpYears: number;
  workingHoursAvailability: string;
  languagesSpoken: string;
}

interface PendingVacancyItem {
  id: string;
  publicRef: string;
  jobTitle: string;
  category: string;
  district: string;
  state: string;
  salaryMinLPA: number;
  salaryMaxLPA: number;
  status: string;
}

interface AdminOverviewData {
  metrics?: {
    totalApplicants?: number;
    totalEmployers?: number;
    totalHRs?: number;
    totalPlacements?: number;
    totalVacancies?: number;
    totalApplications?: number;
    financials?: {
      applicantRevenue?: number;
      totalCommissionLiability?: number;
      paidCommissions?: number;
    };
  };
  pendingHRs?: PendingHrItem[];
  pendingVacancies?: PendingVacancyItem[];
}

export default function AdminDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "approvals" | "finance" | "config" | "audit" | "reports">("overview");
  const [actionLoading, setActionLoading] = useState(false);
  const [commissionsList, setCommissionsList] = useState<Array<{ id: string; amountPaise: number; status: string; fundingStatus: string }>>([]);
  const [payoutBatches, setPayoutBatches] = useState<Array<{ id: string; netAmountPaise: number; status: string; paymentReference?: string }>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; entityType: string; role?: string; createdAt: string }>>([]);
  const [reportType, setReportType] = useState("recruitment");
  const [reportRows, setReportRows] = useState<Array<Record<string, unknown>>>([]);
  const [settingKey, setSettingKey] = useState("COMMISSIONS_LIVE");
  const [settingValue, setSettingValue] = useState("true");

  useEffect(() => {
    if (!loading && (!user || user.role !== "ADMIN")) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const loadAdminData = async () => {
    try {
      const [d, c, a] = await Promise.all([
        apiFetch<AdminOverviewData>("/api/admin/overview"),
        apiFetch<{ data?: Array<{ id: string; amountPaise: number; status: string; fundingStatus: string }>; batches?: Array<{ id: string; netAmountPaise: number; status: string; paymentReference?: string }> }>("/api/admin/commissions").catch(() => ({ data: [], batches: [] })),
        apiFetch<{ data?: Array<{ id: string; action: string; entityType: string; role?: string; createdAt: string }> }>("/api/admin/audit-logs").catch(() => ({ data: [] })),
      ]);
      setData(d);
      setCommissionsList(c.data || []);
      setPayoutBatches(c.batches || []);
      setAuditLogs(a.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCommissionApprove = async (id: string) => {
    try {
      await apiFetch(`/api/admin/commissions/${id}/approve`, { method: "POST" });
      await loadAdminData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to approve commission");
    }
  };

  const handleCreatePayoutBatch = async () => {
    const approvedIds = commissionsList.filter((c) => c.status === "APPROVED").map((c) => c.id);
    if (approvedIds.length === 0) return alert("No APPROVED commissions to batch.");
    await apiFetch("/api/admin/payouts", {
      method: "POST",
      headers: { "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ commissionIds: approvedIds }),
    });
    await loadAdminData();
  };

  const handleAuthoriseBatch = async (batchId: string) => {
    try {
      await apiFetch(`/api/admin/payouts/${batchId}/authorise`, { method: "POST" });
      await loadAdminData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "A different admin must authorise this batch");
    }
  };

  const handleMarkBatchPaid = async (batchId: string) => {
    const ref = prompt("Enter UTR / Bank Payment Reference:");
    if (!ref) return;
    await apiFetch(`/api/admin/payouts/${batchId}/mark-paid`, {
      method: "POST",
      body: JSON.stringify({ reference: ref }),
    });
    await loadAdminData();
  };

  const handleUpdateSetting = async () => {
    await apiFetch(`/api/admin/settings/${settingKey}`, {
      method: "PUT",
      body: JSON.stringify({ value: settingValue }),
    });
    await loadAdminData();
    alert(`Updated ${settingKey}`);
  };

  const handleLoadReport = async (type: string) => {
    setReportType(type);
    const res = await apiFetch<{ data?: Array<Record<string, unknown>> }>(`/api/admin/reports/${type}`);
    setReportRows(res.data || []);
  };

  useEffect(() => {
    if (!user || user.role !== "ADMIN") return;
    let active = true;
    Promise.all([
      apiFetch<AdminOverviewData>("/api/admin/overview"),
      apiFetch<{ data?: Array<{ id: string; amountPaise: number; status: string; fundingStatus: string }>; batches?: Array<{ id: string; netAmountPaise: number; status: string; paymentReference?: string }> }>("/api/admin/commissions").catch(() => ({ data: [], batches: [] })),
      apiFetch<{ data?: Array<{ id: string; action: string; entityType: string; role?: string; createdAt: string }> }>("/api/admin/audit-logs").catch(() => ({ data: [] })),
    ])
      .then(([d, c, a]) => {
        if (!active) return;
        setData(d);
        setCommissionsList(c.data || []);
        setPayoutBatches(c.batches || []);
        setAuditLogs(a.data || []);
      })
      .catch((e) => console.error(e));
    return () => {
      active = false;
    };
  }, [user]);

  const handleHRApproval = async (hrId: string, status: "APPROVED" | "REJECTED") => {
    setActionLoading(true);
    try {
      const action = status === "APPROVED" ? "approve" : "reject";
      await apiFetch(`/api/admin/hr/${hrId}/${action}`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      await loadAdminData();
    } catch {
      alert("Failed to update HR recruiter status");
    } finally {
      setActionLoading(false);
    }
  };

  const handleVacancyAction = async (
    vacancyId: string,
    currentStatus: string,
    action: "publish" | "reject",
  ) => {
    setActionLoading(true);
    try {
      if (action === "reject") {
        await apiFetch(`/api/vacancies/${vacancyId}/reject`, {
          method: "POST",
          body: JSON.stringify({ comment: "Rejected by Admin" }),
        });
      } else {
        if (currentStatus === "SUBMITTED") {
          await apiFetch(`/api/vacancies/${vacancyId}/review`, {
            method: "POST",
            body: JSON.stringify({ comment: "Reviewed by Admin" }),
          });
        }
        if (currentStatus === "SUBMITTED" || currentStatus === "UNDER_REVIEW") {
          await apiFetch(`/api/vacancies/${vacancyId}/approve`, {
            method: "POST",
            body: JSON.stringify({ comment: "Approved by Admin" }),
          });
        }
        await apiFetch(`/api/vacancies/${vacancyId}/publish`, {
          method: "POST",
          body: JSON.stringify({ comment: "Published by Admin" }),
        });
      }
      await loadAdminData();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update vacancy status");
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
            Approvals ({(data?.pendingHRs?.length ?? 0) + (data?.pendingVacancies?.length ?? 0)})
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
            Financial &amp; Commission Ledgers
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

          <button
            onClick={() => setActiveTab("audit")}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "audit" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Audit Logs ({auditLogs.length})
          </button>

          <button
            onClick={() => {
              setActiveTab("reports");
              void handleLoadReport(reportType);
            }}
            className={`pb-3 text-sm font-semibold transition-all relative ${
              activeTab === "reports" ? "text-blue-600 border-b-2 border-blue-600" : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Reports & CSV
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
          <div className="space-y-6">
            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                Pending Job Vacancies ({data?.pendingVacancies?.length ?? 0})
              </h3>
              {(!data?.pendingVacancies || data.pendingVacancies.length === 0) ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500 text-sm">
                  No pending employer vacancies awaiting approval.
                </div>
              ) : (
                data.pendingVacancies.map((vac) => (
                  <div
                    key={vac.id}
                    className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {vac.status} • {vac.publicRef}
                      </span>
                      <h4 className="text-base font-bold text-slate-900 mt-1">{vac.jobTitle}</h4>
                      <p className="text-xs text-slate-500 mt-1">
                        {vac.category} • {vac.district}, {vac.state} • ₹{vac.salaryMinLPA} - {vac.salaryMaxLPA} LPA
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleVacancyAction(vac.id, vac.status, "publish")}
                        disabled={actionLoading}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        Approve & Publish
                      </button>
                      <button
                        onClick={() => handleVacancyAction(vac.id, vac.status, "reject")}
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

            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-600">
                Pending HR Recruiters ({data?.pendingHRs?.length ?? 0})
              </h3>
              {(!data?.pendingHRs || data.pendingHRs.length === 0) ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 text-sm">
                  No pending HR recruiter applications requiring verification.
                </div>
              ) : (
                data.pendingHRs.map((hr) => (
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

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed mb-6">
              💡 <strong>Deficit Safeguard Architecture:</strong> The platform maintains an auditable ledger that separates candidate subscriptions from commission liabilities. Funding is configured to automatically draw from <em>PLATFORM_SUBSIDY</em> without disrupting payouts.
            </div>

            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-bold text-slate-900">HR Commissions & Payout Batches</h4>
              <button
                type="button"
                onClick={() => void handleCreatePayoutBatch()}
                className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700"
              >
                Batch Approved Commissions
              </button>
            </div>
            <div className="divide-y divide-slate-100 text-xs mb-6">
              {commissionsList.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold">₹{(c.amountPaise / 100).toFixed(2)}</span>
                    <span className="ml-2 text-slate-500">{c.status} ({c.fundingStatus})</span>
                  </div>
                  {c.status === "PENDING_VERIFICATION" && (
                    <button
                      type="button"
                      onClick={() => void handleCommissionApprove(c.id)}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                    >
                      Approve
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {payoutBatches.map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold">Batch Net ₹{(b.netAmountPaise / 100).toFixed(2)}</span>
                    <span className="ml-2 text-slate-500">{b.status}</span>
                  </div>
                  <div className="flex gap-2">
                    {b.status === "CREATED" && (
                      <button type="button" onClick={() => void handleAuthoriseBatch(b.id)} className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold">
                        Authorise
                      </button>
                    )}
                    {b.status === "AUTHORISED" && (
                      <button type="button" onClick={() => void handleMarkBatchPaid(b.id)} className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold">
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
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

            <div className="mt-6 pt-6 border-t border-slate-200 flex flex-wrap items-end gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Setting Key</label>
                <input
                  type="text"
                  value={settingKey}
                  onChange={(e) => setSettingKey(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">New Value</label>
                <input
                  type="text"
                  value={settingValue}
                  onChange={(e) => setSettingValue(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleUpdateSetting()}
                className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
              >
                Save Setting
              </button>
            </div>
          </div>
        )}

        {activeTab === "audit" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-base font-bold text-slate-900 mb-4">Audit Logs</h3>
            <div className="divide-y divide-slate-100 text-xs">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-semibold text-slate-900">{log.action}</span>
                    <span className="ml-2 text-slate-500">{log.entityType} ({log.role ?? "SYSTEM"})</span>
                  </div>
                  <span className="text-slate-400">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "reports" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={reportType}
                onChange={(e) => void handleLoadReport(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                <option value="recruitment">Recruitment</option>
                <option value="hr-productivity">HR Productivity</option>
                <option value="closure-time">Closure Time</option>
                <option value="applicant-activity">Applicant Activity</option>
                <option value="employer-activity">Employer Activity</option>
                <option value="assessment-results">Assessment Results</option>
                <option value="collections">Collections</option>
                <option value="refunds">Refunds</option>
                <option value="commission-liability">Commission Liability</option>
                <option value="payouts">Payouts</option>
              </select>
              <a
                href={`/api/admin/reports/${reportType}?format=csv`}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold"
              >
                Export CSV
              </a>
            </div>
            <pre className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs overflow-x-auto">
              {JSON.stringify(reportRows, null, 2)}
            </pre>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

